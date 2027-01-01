/**
 * @vitest-environment jsdom
 *
 * A command the reader runs himself.
 * - Nothing runs but by his click or his Enter: not when a reply arrives, is shown again, or was run
 *   before. While the reply arrives he cannot run it either.
 * - What runs is exactly what the field shows, his own changes included. With characters that nobody
 *   sees it does not run until they are taken out.
 * - Without a host, and with one, he can copy the command; a start that fails says why.
 * - What the host wants him to know stands there before he runs it and after it failed, not while it
 *   runs or once it is done.
 * - The screen he opened comes into view; one that is there again after a reload moves nothing.
 * - He sees the output and types into the command; Stop ends it; a run goes on when the card leaves.
 * - After a reload a running command is there again, and an ended one says how it ended, also when
 *   the host has forgotten it.
 * - What he typed or what was printed is never stored, nor is a command of his own.
 * - The agent is told only by his click: how it ended, and the output only after he has seen it.
 */
import { act, StrictMode } from "react";
import { createRoot } from "react-dom/client";
import type { Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AgentCanvas } from "../../src/react/index.js";
import type {
  AgentCanvasProps,
  TerminalEvents,
  TerminalHost,
  TerminalRun,
} from "../../src/react/index.js";
import type { ScreenOptions } from "../../src/react/screen.js";
import type { Values } from "../../src/index.js";

/** The emulator draws on a real page only; here the screen keeps what it was given. */
const screens: { text: string; options: ScreenOptions }[] = [];
vi.mock("../../src/react/screen.js", () => ({
  openScreen: (_: HTMLElement, options: ScreenOptions) => {
    const screen = { text: "", options };
    screens.push(screen);
    return {
      columns: 90,
      rows: 14,
      write: (data: string) => {
        screen.text += data;
        options.onChange();
      },
      press: (key: string) => options.onInput(key),
      focus: () => {},
      text: () => screen.text,
      close: () => {},
      dispose: () => {},
    };
  },
}));

/** A machine with one running command at a time. */
function machine() {
  const started: string[] = [];
  const typed: string[] = [];
  const runs: { on: TerminalEvents; stop: () => void; left: boolean }[] = [];
  const runOf = (command: string, on: TerminalEvents): TerminalRun => {
    const run = { on, stop: vi.fn(), left: false };
    runs.push(run);
    return {
      command,
      write: (data) => typed.push(data),
      resize: () => {},
      stop: run.stop,
      leave: () => (run.left = true),
    };
  };
  const host: TerminalHost = {
    place: "~/site",
    start: (command, _at, on) => {
      started.push(command);
      return Promise.resolve(runOf(command, on));
    },
  };
  return { started, typed, runs, runOf, host };
}

/** jsdom has no layout to scroll. */
const scrolled = vi.fn();
let root: Root;
let page: HTMLElement;
beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  screens.length = 0;
  page = document.createElement("div");
  document.body.append(page);
  root = createRoot(page);
  Element.prototype.scrollIntoView = scrolled;
  scrolled.mockClear();
});
afterEach(() => {
  act(() => root.unmount());
  page.remove();
});

const REPLY = '<Terminal title="Sign in to GitHub" command="gh auth login" />';
const draw = (props: Partial<AgentCanvasProps>) =>
  act(async () =>
    root.render(
      <StrictMode>
        <AgentCanvas text={REPLY} {...props} />
      </StrictMode>,
    ),
  );
const field = () => page.querySelector<HTMLTextAreaElement>(".ac-command textarea")!;
const button = (name: string) =>
  [...page.querySelectorAll("button")].find((each) => each.textContent === name);
const click = (name: string) => act(async () => button(name)!.click());
const enter = (input: HTMLTextAreaElement, value: string) =>
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")!.set!.call(
      input,
      value,
    );
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
const status = () => page.querySelector("[role=status]")!.textContent;
const memory = (start?: Values) => {
  let kept = start;
  return { load: () => kept, save: (values: Values) => void (kept = values), read: () => kept };
};

describe("starting", () => {
  it("is his alone: nothing runs when a reply arrives or is shown again", async () => {
    const { host, started } = machine();
    await draw({ terminal: host, streaming: true });
    expect(button("Run")!.disabled).toBe(true);
    await draw({ terminal: host });
    await draw({ terminal: { ...host }, text: `${REPLY}\n\nDone.` });
    expect(started).toEqual([]);
    await click("Run");
    expect(started).toEqual(["gh auth login"]);
  });

  it("runs what the field shows, by Enter too", async () => {
    const { host, started } = machine();
    await draw({ terminal: host });
    enter(field(), "gh auth login --web");
    await act(async () => {
      field().dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
    });
    expect(started).toEqual(["gh auth login --web"]);
    expect(field().value).toBe("gh auth login --web");
    expect(field().readOnly).toBe(true);
  });

  it("waits until characters that nobody sees are taken out", async () => {
    const { host, started } = machine();
    await draw({ terminal: host, text: '<Terminal command="ls \u202E\u200Ba" />' });
    expect(button("Run")!.disabled).toBe(true);
    expect(button("Copy")!.disabled).toBe(true);
    expect(page.textContent).toContain("U+202E, U+200B");
    await click("Remove them");
    await click("Run");
    expect(started).toEqual(["ls a"]);
  });

  it("says why it failed, and can be tried again", async () => {
    const { host } = machine();
    const start = vi.fn(() => Promise.reject(new Error("The machine is not reached.")));
    await draw({ terminal: { ...host, start } });
    await click("Run");
    expect(page.textContent).toContain("The machine is not reached.");
    expect(button("Run")!.disabled).toBe(false);
  });

  it("is not offered without a host; the command can be copied", async () => {
    const writeText = vi.fn(() => Promise.resolve());
    vi.stubGlobal("navigator", { ...navigator, clipboard: { writeText } });
    await draw({});
    expect(button("Run")).toBeUndefined();
    await click("Copy");
    expect(writeText).toHaveBeenCalledWith("gh auth login");
    vi.unstubAllGlobals();
  });
});

describe("the host's note", () => {
  const note = "A sign-in saved in the home folder will not last.";

  it.each([
    ["is there again when it failed", 1, true],
    ["is gone when it is done", 0, false],
  ])("is there before he runs it, and %s", async (_, code, after) => {
    const { host, runs } = machine();
    await draw({ terminal: { ...host, note } });
    expect(page.textContent).toContain(note);
    await click("Run");
    expect(page.textContent).not.toContain(note);
    act(() => runs[0]!.on.end({ reason: "exit", code }));
    expect(page.textContent!.includes(note)).toBe(after);
  });
});

describe("a running command", () => {
  it("shows its output, takes his keys and is stopped by him", async () => {
    const { host, runs, typed } = machine();
    await draw({ terminal: host });
    await click("Run");
    act(() => runs[0]!.on.output("Password: "));
    expect(screens.at(-1)!.text).toBe("Password: ");
    act(() => screens.at(-1)!.options.onInput("s3cret\r"));
    expect(typed).toEqual(["s3cret\r"]);
    await click("Ctrl");
    act(() => screens.at(-1)!.options.onInput("d"));
    expect(typed.at(-1)).toBe("\x04");
    await click("Stop");
    expect(runs[0]!.stop).toHaveBeenCalledOnce();
  });

  it("offers the last address it printed as a link", async () => {
    vi.useFakeTimers();
    const { host, runs } = machine();
    await draw({ terminal: host });
    await click("Run");
    act(() => {
      runs[0]!.on.output("See https://a.example. Open https://b.example/device?x=1.\n");
      vi.runAllTimers();
    });
    expect(page.querySelector(".ac-opens a")!.getAttribute("href")).toBe(
      "https://b.example/device?x=1",
    );
    vi.useRealTimers();
  });

  it("goes on when the card leaves, and is there again after a reload", async () => {
    const { host, runs, runOf, started } = machine();
    const store = memory();
    await draw({ terminal: host, store });
    await click("Run");
    expect(scrolled).toHaveBeenCalled();
    scrolled.mockClear();
    act(() => root.unmount());
    expect(runs[0]!.left).toBe(true);
    expect(runs[0]!.stop).not.toHaveBeenCalled();

    root = createRoot(page);
    const find: TerminalHost["find"] = (_, on) => {
      on.output("Still waiting");
      return Promise.resolve(runOf("gh auth login", on));
    };
    await draw({ terminal: { ...host, find }, store });
    expect(screens.at(-1)!.text).toBe("Still waiting");
    expect(button("Stop")).toBeDefined();
    expect(started).toHaveLength(1);
    expect(scrolled).not.toHaveBeenCalled();
  });
});

describe("its end", () => {
  const ended = async (props: Partial<AgentCanvasProps> = {}, command?: string) => {
    const { host, runs } = machine();
    await draw({ terminal: host, ...props });
    if (command !== undefined) enter(field(), command);
    await click("Run");
    await act(async () => {
      runs[0]!.on.output("token: abc\nSigned in\n");
      runs[0]!.on.end({ reason: "exit", code: 0 });
    });
    return host;
  };

  it("is told after a reload without a host that remembers, and runs nothing", async () => {
    const store = memory();
    const host = await ended({ store });
    expect(status()).toBe("Done");
    act(() => root.unmount());
    root = createRoot(page);
    const start = vi.fn(host.start);
    await draw({ terminal: { ...host, start, find: () => Promise.resolve(null) }, store });
    expect(status()).toBe("Done");
    expect(start).not.toHaveBeenCalled();
  });

  it("is not known when the host lost a command that ran", async () => {
    const store = memory();
    const { host } = machine();
    await draw({ terminal: host, store });
    await click("Run");
    act(() => root.unmount());
    root = createRoot(page);
    await draw({ terminal: { ...host, find: () => Promise.resolve(null) }, store });
    expect(status()).toBe("Ended. Its result is not known.");
  });

  it("stores neither output nor input nor a command of his own", async () => {
    const store = memory();
    await ended({ store }, "login --token s3cret");
    expect(JSON.stringify(store.read())).not.toMatch(/s3cret|abc|Signed/);
  });

  it("goes to the agent by his click, without the output", async () => {
    const onSay = vi.fn();
    await ended({ onSay });
    expect(onSay).not.toHaveBeenCalled();
    await click("Continue");
    expect(onSay).toHaveBeenCalledWith("I ran `gh auth login`. It ended with code 0.");
  });

  it("does not give away a command of his own", async () => {
    const onSay = vi.fn();
    await ended({ onSay }, "login --token s3cret");
    await click("Continue");
    expect(onSay).toHaveBeenCalledWith(
      "I ran a command of my own in the terminal. It ended with code 0.",
    );
  });

  it("takes the output along once he has seen and changed it", async () => {
    const onSay = vi.fn();
    await ended({ onSay });
    await click("Continue with the output");
    const output = page.querySelector<HTMLTextAreaElement>(".ac-output textarea")!;
    expect(output.value).toContain("token: abc");
    enter(output, "Signed in\n```\n");
    await click("Send");
    expect(onSay).toHaveBeenCalledWith(
      "I ran `gh auth login`. It ended with code 0.\n\nIt printed:\n\n````\nSigned in\n```\n````",
    );
  });
});
