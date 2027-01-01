/** The keys a telephone has not, in a row under the screen. */
import type { ReactElement } from "react";
import { useHost } from "./host.js";

/** The character as it arrives with Ctrl held down. One that has no such form stays as it is. */
export function withControl(char: string): string {
  if (char === "?") return "\x7f";
  return /^[a-z@[\\\]^_ ]$/i.test(char) ? String.fromCharCode(char.charCodeAt(0) & 31) : char;
}

const KEYS: readonly (readonly [name: string, sign: string, sent: string])[] = [
  ["Esc", "Esc", "\x1b"],
  ["Tab", "Tab", "\t"],
  ["Ctrl", "Ctrl", ""],
  ["Left", "←", "ArrowLeft"],
  ["Up", "↑", "ArrowUp"],
  ["Down", "↓", "ArrowDown"],
  ["Right", "→", "ArrowRight"],
  ["Ctrl+C", "^C", "\x03"],
];

export function TerminalKeys({
  press,
  control,
  onControl,
}: {
  press: (key: string) => void;
  control: boolean;
  onControl: (on: boolean) => void;
}): ReactElement {
  const { words } = useHost();
  return (
    <div className="ac-keys" role="toolbar" aria-label={words.keys}>
      {KEYS.map(([name, sign, sent]) => (
        <button
          key={name}
          type="button"
          aria-label={name}
          aria-pressed={name === "Ctrl" ? control : undefined}
          // The screen keeps the focus, and with it the keyboard stays open.
          onPointerDown={(event) => event.preventDefault()}
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => (name === "Ctrl" ? onControl(!control) : press(sent))}
        >
          {sign}
        </button>
      ))}
    </div>
  );
}
