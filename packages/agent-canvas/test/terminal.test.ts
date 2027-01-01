/**
 * A command in a reply, before anything draws it.
 * - Its text is taken as it stands: what a shell means by braces, dollars and backslashes stays.
 * - It keeps all its lines, and is told to be missing when there is none.
 * - Characters that nobody sees, or that turn the order around, are found, written out in the text
 *   form, and can be taken out.
 * - As text it is a code block that the command itself cannot end.
 */
import { describe, expect, it } from "vitest";
import { hiddenIn, withoutHidden } from "../src/hidden.js";
import { check, parse, resolve, toText } from "../src/index.js";

const commandOf = (tag: string) => {
  const [node] = resolve(parse(tag)).nodes;
  return node?.type === "terminal" ? node.command : undefined;
};

describe("the command", () => {
  it.each([
    ["echo ${HOME} {1,2} {nights * 2}"],
    ["printf 'a\\nb' | awk '{print $1}'"],
    ["grep -E '\\d+' a && echo <b>"],
  ])("is taken as it stands: %s", (command) => {
    expect(commandOf(`<Terminal command="${command}" />`)).toBe(command);
  });

  it("may hold the quotes around it", () => {
    expect(commandOf('<Terminal command="git commit -m \\"a b\\"" />')).toBe('git commit -m "a b"');
    expect(commandOf('<Terminal command="echo &quot;a&quot; &amp;&amp; ls" />')).toBe(
      'echo "a" && ls',
    );
    expect(commandOf(`<Terminal command='echo "a"' />`)).toBe('echo "a"');
  });

  it("keeps its lines", () => {
    expect(commandOf('<Terminal command="cd site\ngh auth login" />')).toBe(
      "cd site\ngh auth login",
    );
  });

  it("is named by check when it is missing", () => {
    expect(check('<Terminal title="Sign in" />')).toMatchObject([
      { level: "error", block: "Terminal" },
    ]);
    expect(check('<Terminal title="Sign in" command="gh auth login" />')).toEqual([]);
  });
});

describe("characters that nobody sees", () => {
  it.each([
    ["turns the order", "a\u202Eb", "U+202E"],
    ["has no width", "a\u200Bb", "U+200B"],
    ["is a control character", "a\x1Bb", "U+001B"],
    ["goes back to the line's start", "a\rb", "U+000D"],
    ["is a space of another kind", "a\u00A0b", "U+00A0"],
    ["is a letter drawn as nothing", "a\u3164b", "U+3164"],
    ["is a hidden tag", "a\u{E0041}b", "U+E0041"],
  ])("are found: one that %s", (_, command, name) => {
    expect(hiddenIn(command)).toEqual([name]);
    expect(hiddenIn(withoutHidden(command))).toEqual([]);
  });

  it("are none in what people write", () => {
    expect(hiddenIn("echo 'né 你好，世界 🎉' \\\n\t| tee a.txt")).toEqual([]);
  });
});

describe("as text", () => {
  it("is its title and the command to copy", () => {
    const tag = '<Terminal title="Sign in to GitHub" command="gh auth login" />';
    expect(toText(tag)).toBe("**Sign in to GitHub**\n\n```sh\ngh auth login\n```");
  });

  it("shows what is hidden, and cannot be ended from inside", () => {
    expect(toText('<Terminal command="ls \u202Etxt" />')).toContain("ls <U+202E>txt");
    expect(toText('<Terminal command="a\n```\nb" />')).toBe("````sh\na\n```\nb\n````");
  });
});
