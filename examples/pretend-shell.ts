/**
 * A stand-in for a machine: it knows one program, `acme login`, and runs in the page. A real host
 * starts the command in the agent's own environment and hands its output over.
 */
import type { TerminalEvents, TerminalHost, TerminalRun } from "@prismshadow/agent-canvas/react";

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Runs `command` and resolves with its exit code. `line` waits for a line he types. */
type Line = (hidden?: boolean) => Promise<string>;
async function run(
  command: string,
  print: (text: string) => void,
  line: Line,
  columns: number,
): Promise<number> {
  const program = command.trim();
  if (!program.startsWith("acme login")) {
    print(`sh: ${program.split(/\s/)[0]}: not found\r\n`);
    return 127;
  }
  print("\x1b[1mAcme command line\x1b[0m 2.4.1\r\n\r\n");
  await wait(300);
  print("? Who is signing in? ");
  const name = (await line()) || "sam";
  print("\r\nOpen this address and take the code from there:\r\n");
  print("\x1b[36mhttps://acme.example/device?user=" + encodeURIComponent(name) + "\x1b[0m\r\n\r\n");
  print("? Code (it is not shown): ");
  const code = await line(true);
  print("\r\n");
  for (const width of [0.25, 0.6, 1]) {
    await wait(250);
    const cells = Math.round(Math.min(40, columns - 12) * width);
    print(`\r\x1b[2K\x1b[32m${"━".repeat(cells)}\x1b[0m ${Math.round(width * 100)}%`);
  }
  print("\r\n");
  if (code === "") {
    print("\x1b[31m✗\x1b[0m The code is empty.\r\n");
    return 1;
  }
  print(`\x1b[32m✓\x1b[0m Signed in as \x1b[1m${name}\x1b[0m. Saved to ~/.acme/session\r\n`);
  return 0;
}

export function pretendShell(place = "~/site on build-box", note = ""): TerminalHost {
  /** What goes on, so that a card that comes back finds it. */
  const going = new Map<string, { command: string; printed: string; on: TerminalEvents }>();
  const typing = new Map<string, (data: string) => void>();
  const ended = new Map<string, (stopped: boolean) => void>();

  const handle = (block: string, command: string): TerminalRun => ({
    command,
    write: (data) => (data === "\x03" ? ended.get(block)?.(true) : typing.get(block)?.(data)),
    resize: () => {},
    stop: () => ended.get(block)?.(true),
    leave: () => {},
  });

  return {
    place,
    note,
    async start(command, { block, columns }, on) {
      if (going.has(block)) throw new Error("This command is running already.");
      const mine = { command, printed: "", on };
      going.set(block, mine);
      let over = false;
      const print = (text: string) => {
        if (over) return;
        mine.printed += text;
        mine.on.output(text);
      };
      const end = (reason: "exit" | "stopped", code: number | null) => {
        if (over) return;
        if (reason === "stopped") print("^C\r\n");
        over = true;
        going.delete(block);
        mine.on.end({ reason, code });
      };
      ended.set(block, () => end("stopped", null));
      const line: Line = (hidden = false) =>
        new Promise((resolve) => {
          let typed = "";
          typing.set(block, (data) => {
            for (const char of data) {
              if (char === "\r") return resolve(typed);
              if (char === "\x7f") {
                if (typed !== "" && !hidden) print("\b \b");
                typed = typed.slice(0, -1);
              } else if (char >= " ") {
                typed += char;
                if (!hidden) print(char);
              }
            }
          });
        });
      await wait(150);
      void run(command, print, line, columns).then((code) => end("exit", code));
      return handle(block, command);
    },
    async find(block, on) {
      const mine = going.get(block);
      if (mine === undefined) return null;
      mine.on = on;
      on.output(mine.printed);
      return handle(block, mine.command);
    },
  };
}
