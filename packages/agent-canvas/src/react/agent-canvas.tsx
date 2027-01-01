/** One reply, prose and blocks, drawn from the text that has arrived so far. */
import { useCallback, useMemo, useRef, useState } from "react";
import type { ComponentType, MouseEvent, ReactElement } from "react";
import { parse, resolve } from "../index.js";
import { langOf } from "../script.js";
import type { Value, Values } from "../types.js";
import { Blocks } from "./blocks.js";
import { HostContext } from "./host.js";
import type { Host, MarkdownProps } from "./host.js";
import { Markdown } from "./markdown.js";
import type { TerminalHost } from "./terminal-host.js";
import { wordsOf } from "./words.js";

export interface AgentCanvasProps {
  /** The reply so far. */
  text: string;
  streaming?: boolean;
  /**
   * The reader can still answer this reply. Off, questions show what was picked; calculators keep
   * working. Default true.
   */
  active?: boolean;
  /**
   * What the reader answers. The host puts it in its message box or sends it. Without it,
   * questions cannot be answered.
   */
  onSay?: (text: string) => void;
  /** Opens a link. Default: a new tab. */
  onLink?: (href: string) => void;
  /**
   * BCP 47, for figures and the few words of our own, which exist in English and Chinese. Default:
   * the language the reply is written in.
   */
  lang?: string;
  /** Default "auto": the `color-scheme` of the page around it. */
  theme?: "light" | "dark" | "auto";
  /** Keeps what the reader entered, e.g. over a reload. One store for one reply. */
  store?: { load(): Values | undefined; save(values: Values): void };
  /**
   * Runs a command of the reader where the agent runs its own. One for one reply, like `store`.
   * Without it a Terminal shows its command to copy.
   */
  terminal?: TerminalHost;
  /** Draws Markdown, around and inside blocks. Default: a small one of our own on `marked`. */
  markdown?: ComponentType<MarkdownProps>;
}

const NOTHING: Values = {};

export function AgentCanvas({
  text,
  streaming = false,
  active = true,
  onSay,
  onLink,
  lang: given,
  theme = "auto",
  store,
  terminal,
  markdown = Markdown,
}: AgentCanvasProps): ReactElement {
  const [changed, setChanged] = useState<Values>(() => store?.load() ?? NOTHING);
  const doc = useMemo(() => parse(text, { streaming }), [text, streaming]);
  const { nodes } = useMemo(() => resolve(doc, changed), [doc, changed]);

  const told = useMemo(() => langOf(nodes), [nodes]);
  const lang = given ?? told;

  const latest = useRef(changed);
  const change = useCallback(
    (name: string, value: Value) => {
      latest.current = { ...latest.current, [name]: value };
      setChanged(latest.current);
      store?.save(latest.current);
    },
    [store],
  );

  const say = active && !streaming ? onSay : undefined;
  const open = useCallback(
    (href: string) => {
      if (onLink !== undefined) onLink(href);
      else window.open(href, "_blank", "noopener,noreferrer");
    },
    [onLink],
  );
  const host = useMemo<Host>(
    () => ({
      lang,
      words: wordsOf(lang),
      streaming,
      say,
      change,
      changed,
      terminal,
      open,
      Markdown: markdown,
    }),
    [lang, streaming, say, change, changed, terminal, open, markdown],
  );

  const openLink = (event: MouseEvent) => {
    const link = (event.target as Element).closest?.("a[href]");
    if (!link || onLink === undefined || event.defaultPrevented) return;
    event.preventDefault();
    onLink(link.getAttribute("href")!);
  };

  return (
    <HostContext.Provider value={host}>
      {/* The links inside are focusable themselves: a key on one of them arrives as a click. */}
      <div
        className="agent-canvas"
        data-theme={theme === "auto" ? undefined : theme}
        // One that is neither English nor Chinese is told as English: then nothing is claimed.
        lang={given ?? (told === "zh" ? told : undefined)}
        aria-busy={streaming || undefined}
        onClick={openLink}
      >
        <Blocks nodes={nodes} />
      </div>
    </HostContext.Provider>
  );
}
