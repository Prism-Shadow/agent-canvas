/**
 * The screen of a running command. It brings the terminal emulator, so it is a file of its own that
 * is loaded with the first run.
 */
import { FitAddon } from "@xterm/addon-fit";
import { WebLinksAddon } from "@xterm/addon-web-links";
import { Terminal } from "@xterm/xterm";
import type { ITheme } from "@xterm/xterm";

export interface Screen {
  readonly columns: number;
  readonly rows: number;
  write(data: string | Uint8Array): void;
  /** As if it was typed. */
  press(key: string): void;
  focus(): void;
  /** What was printed: the last lines, or all that is still there. */
  text(lines?: number): string;
  /** Takes no more keys. */
  close(): void;
  dispose(): void;
}

export interface ScreenOptions {
  label: string;
  rows: number;
  onInput(data: string): void;
  onResize(columns: number, rows: number): void;
  /** Something new stands on it. */
  onChange(): void;
  onLink(href: string): void;
}

/** One set for both themes: programs choose colours by name and expect a dark screen. */
const COLOURS: ITheme = {
  black: "#3a3a40",
  red: "#f07178",
  green: "#7fd88f",
  yellow: "#e6c06a",
  blue: "#7cb0ff",
  magenta: "#d79bf0",
  cyan: "#6fd3dc",
  white: "#d8d8de",
  brightBlack: "#8b8b96",
  brightRed: "#ff9aa0",
  brightGreen: "#a3ecb0",
  brightYellow: "#f5d98b",
  brightBlue: "#a5caff",
  brightMagenta: "#e8bdfa",
  brightCyan: "#9be8ef",
  brightWhite: "#ffffff",
};

const FONT_SIZE = 13;
/** How long its size has to hold still before the program is told. */
const SETTLE = 100;

export async function openScreen(element: HTMLElement, options: ScreenOptions): Promise<Screen> {
  const style = getComputedStyle(element);
  const ink = style.color;
  const ground = style.backgroundColor;
  // It measures its letters once, so they have to be there.
  await document.fonts.load(`${FONT_SIZE}px ${style.fontFamily}`).catch(() => {});
  const openLink = (href: string): void => {
    if (/^https?:\/\//i.test(href)) options.onLink(href);
  };
  const terminal = new Terminal({
    cursorBlink: true,
    fontFamily: style.fontFamily,
    fontSize: FONT_SIZE,
    lineHeight: 1.15,
    rows: options.rows,
    scrollback: 5000,
    // Keeps a colour a program chose readable, whatever ground the host gave the screen.
    minimumContrastRatio: 4.5,
    theme: {
      ...COLOURS,
      background: ground,
      foreground: ink,
      cursor: ink,
      cursorAccent: ground,
      selectionBackground: "rgb(128 160 220 / 40%)",
    },
    linkHandler: { activate: (_event, href) => openLink(href) },
  });
  const fit = new FitAddon();
  terminal.loadAddon(fit);
  terminal.loadAddon(new WebLinksAddon((_event, href) => openLink(href)));
  terminal.open(element);
  terminal.textarea?.setAttribute("aria-label", options.label);
  const fitWidth = (): void => {
    const columns = fit.proposeDimensions()?.cols;
    if (columns !== undefined && columns !== terminal.cols) {
      terminal.resize(columns, options.rows);
    }
  };
  fitWidth();

  let closed = false;
  terminal.attachCustomKeyEventHandler((event) => {
    // Tab belongs to the program, so there has to be another way out.
    if (closed || (event.key === "Tab" && event.shiftKey)) return false;
    const copies = event.key.toLowerCase() === "c" && terminal.hasSelection();
    const pastes = event.key.toLowerCase() === "v";
    // The browser does both, and the screen takes part in it.
    return !((event.ctrlKey || event.metaKey) && !event.altKey && (copies || pastes));
  });
  terminal.onData((data) => {
    if (!closed) options.onInput(data);
  });
  terminal.onResize(({ cols, rows }) => options.onResize(cols, rows));

  let timer: ReturnType<typeof setTimeout> | undefined;
  const observer = new ResizeObserver(() => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      if (element.clientWidth > 0) fitWidth();
    }, SETTLE);
  });
  observer.observe(element);

  return {
    get columns() {
      return terminal.cols;
    },
    get rows() {
      return terminal.rows;
    },
    write: (data) => terminal.write(data, options.onChange),
    press: (key) => {
      const arrow = ARROWS.get(key);
      const prefix = terminal.modes.applicationCursorKeysMode ? "\x1bO" : "\x1b[";
      terminal.input(arrow === undefined ? key : prefix + arrow);
    },
    focus: () => terminal.focus(),
    text: (lines) => textOf(terminal, lines),
    close: () => {
      closed = true;
      terminal.options.disableStdin = true;
      terminal.write("\x1b[?25l");
      terminal.blur();
    },
    dispose: () => {
      clearTimeout(timer);
      observer.disconnect();
      terminal.dispose();
    },
  };
}

const ARROWS: ReadonlyMap<string, string> = new Map([
  ["ArrowUp", "A"],
  ["ArrowDown", "B"],
  ["ArrowRight", "C"],
  ["ArrowLeft", "D"],
]);

/** A line that only the screen's width broke is one line again. */
function textOf(terminal: Terminal, last = Infinity): string {
  const { normal } = terminal.buffer;
  const lines: string[] = [];
  for (let i = Math.max(0, normal.length - last); i < normal.length; i++) {
    const line = normal.getLine(i);
    const goesOn = normal.getLine(i + 1)?.isWrapped === true;
    const text = line?.translateToString(!goesOn) ?? "";
    if (line?.isWrapped === true && lines.length > 0) lines[lines.length - 1] += text;
    else lines.push(text);
  }
  return lines.join("\n").trimEnd();
}
