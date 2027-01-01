/**
 * The run of one Terminal: what the reader started from it, from his click to its end, and after a
 * reload. Nothing here starts a command but `start`, and only a click or a key calls it.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import type { RefObject } from "react";
import type { TerminalNode, Value } from "../types.js";
import { useHost } from "./host.js";
import type { Screen } from "./screen.js";
import type { TerminalEnd, TerminalEvents, TerminalRun } from "./terminal-host.js";

export type Phase = "looking" | "idle" | "running" | "starting" | "ended";

export interface RunState {
  phase: Phase;
  /** What was run, as far as it is known. */
  command?: string;
  end?: TerminalEnd;
  /** Another command than the one in the reply. */
  changed?: boolean;
  /** Something stands on the screen. */
  printed?: boolean;
  /** The last address on the screen. */
  link?: string;
  problem?: string;
}

export interface Run extends RunState {
  start(command: string): void;
  stop(): void;
  press(key: string): void;
  /** What was printed. */
  text(): string;
}

/** One run as long as this card shows it. */
interface Session {
  run?: TerminalRun;
  screen?: Screen;
  loading?: boolean;
  /** Printed before the screen was there. */
  waiting: (string | Uint8Array)[];
  /** The reader has just started it, and will type into it. */
  his?: boolean;
  over: boolean;
  left: boolean;
}

export const ROWS = 14;
/** About the width of a character, until the screen has measured it. */
const CELL = 7.8;
const LINK = /https?:\/\/[^\s"'<>`]*[^\s"'<>`.,;:!?)\]]/g;
/** An address just printed is near the end. */
const NEAR_END = 60;

const problemOf = (error: unknown): string =>
  error instanceof Error && error.message !== "" ? error.message : String(error);

/** What the host's store kept of it. It may hold anything. */
function keptRun(kept: Value | undefined): RunState {
  if (typeof kept !== "object" || kept === null) return { phase: "idle" };
  const { reason, code, changed } = kept as Record<string, Value>;
  const known = reason === "exit" || reason === "stopped";
  return {
    phase: "ended",
    end: { reason: known ? reason : "lost", code: known && typeof code === "number" ? code : null },
    changed: changed === true,
  };
}

export function useRun(
  node: TerminalNode,
  ready: boolean,
  /** Where the screen goes: on the page, and shown while there is a run. */
  element: RefObject<HTMLDivElement | null>,
  /** What a key on the keyboard sends. */
  typed: (data: string) => string,
): Run {
  const { terminal: host, words, open, change, changed: entered } = useHost();
  const session = useRef<Session | null>(null);
  const [state, setState] = useState<RunState>({ phase: "looking" });
  const key = `#${node.id}`;
  const now = { entered, words, open, typed, proposed: node.command };
  const latest = useRef(now);
  useEffect(() => {
    latest.current = now;
  });

  const leave = useCallback(() => {
    const { current } = session;
    session.current = null;
    if (current === null) return;
    current.left = true;
    current.run?.leave();
    current.screen?.dispose();
  }, []);

  const enter = useCallback((): [Session, TerminalEvents] => {
    leave();
    const mine: Session = { waiting: [], over: false, left: false };
    session.current = mine;
    return [
      mine,
      {
        output: (data) => {
          if (mine.left || mine.over || data.length === 0) return;
          if (mine.screen !== undefined) mine.screen.write(data);
          else mine.waiting.push(data);
          setState((was) => (was.printed === true ? was : { ...was, printed: true }));
        },
        end: (end) => {
          if (mine.left || mine.over) return;
          mine.over = true;
          mine.screen?.close();
          setState((was) => ({ ...was, phase: "ended", end }));
        },
      },
    ];
  }, [leave]);

  /** What a run was is known from the host, or from his own click. */
  const begun = useCallback((run: TerminalRun, mine: Session) => {
    if (mine.left) return run.leave();
    mine.run = run;
    if (mine.screen !== undefined) run.resize(mine.screen.columns, mine.screen.rows);
    setState((was) => ({
      ...was,
      phase: was.phase === "ended" ? "ended" : "running",
      command: run.command,
      changed: run.command !== latest.current.proposed,
    }));
  }, []);

  useEffect(() => {
    if (!ready) return;
    const remembered = () => setState(keptRun(latest.current.entered[key]));
    if (host?.find === undefined) return remembered();
    const [mine, events] = enter();
    host.find(node.id, events).then(
      (run) => {
        if (run !== null) begun(run, mine);
        else if (!mine.left) remembered();
      },
      () => !mine.left && remembered(),
    );
    return () => {
      mine.left = true;
    };
  }, [host, node.id, key, ready, enter, begun]);

  useEffect(() => leave, [leave]);

  // For when the host knows it no more. Neither what was typed nor what was printed is kept, and a
  // command of his own may hold a secret, so of that only that it was one.
  const { phase, end, changed } = state;
  const reason = end?.reason ?? null;
  const code = end?.code ?? null;
  useEffect(() => {
    if (phase !== "running" && phase !== "ended") return;
    const before = latest.current.entered[key];
    const after = { reason, code, changed: changed === true };
    if (JSON.stringify(before) !== JSON.stringify(after)) change(key, after);
  }, [phase, reason, code, changed, key, change]);

  const shown = phase === "running" || (phase === "ended" && state.printed === true);
  useEffect(() => {
    const mine = session.current;
    if (!shown || mine === null || mine.loading === true) return;
    mine.loading = true;
    const load = import("./screen.js").then(async ({ openScreen }) => {
      if (mine.left || element.current === null) return;
      let looks: ReturnType<typeof setTimeout> | undefined;
      const findLink = () => {
        looks = undefined;
        if (mine.left || mine.screen === undefined) return;
        const link = mine.screen.text(NEAR_END).match(LINK)?.at(-1);
        if (link !== undefined) {
          setState((was) => (was.link === link ? was : { ...was, link }));
        }
      };
      const screen = await openScreen(element.current, {
        rows: ROWS,
        label: latest.current.words.terminal,
        onInput: (data) => {
          if (!mine.over) mine.run?.write(latest.current.typed(data));
        },
        onResize: (columns, rows) => {
          if (!mine.over) mine.run?.resize(columns, rows);
        },
        onChange: () => (looks ??= setTimeout(findLink, 150)),
        onLink: (href) => latest.current.open(href),
      });
      if (mine.left) return screen.dispose();
      mine.screen = screen;
      for (const data of mine.waiting.splice(0)) screen.write(data);
      if (mine.over) return screen.close();
      mine.run?.resize(screen.columns, screen.rows);
      if (mine.his !== true) return;
      // The card grew below what he pressed: all of it if it fits, else the screen and its keys.
      const box = element.current?.parentElement;
      box?.closest("section")?.scrollIntoView({ block: "nearest" });
      box?.scrollIntoView({ block: "nearest" });
      screen.focus();
    });
    load.catch(() => {
      // A command that nobody sees does not go on.
      if (mine.left) return;
      mine.run?.stop();
      leave();
      setState({ phase: "idle", problem: latest.current.words.noScreen });
    });
  }, [shown, element, leave]);

  const start = (command: string) => {
    if (host === undefined) return;
    // The screen has no size yet; it will be as wide as the field.
    const field = element.current?.closest("section")?.querySelector(".ac-command");
    const columns = Math.max(20, Math.floor(((field?.clientWidth ?? 0) - 31) / CELL));
    const [mine, events] = enter();
    mine.his = true;
    setState({ phase: "starting", command });
    // At once, while the click still counts as his.
    const started = new Promise<TerminalRun>((resolve) => {
      resolve(host.start(command, { block: node.id, columns, rows: ROWS }, events));
    });
    started.then(
      (run) => begun(run, mine),
      (error: unknown) => {
        if (mine.left) return;
        leave();
        setState({ phase: "idle", command, problem: problemOf(error) });
      },
    );
  };

  return {
    ...state,
    start,
    stop: () => session.current?.run?.stop(),
    press: (pressed) => session.current?.screen?.press(pressed),
    text: () => session.current?.screen?.text() ?? "",
  };
}
