/** Reads the attributes of one tag, whole ones only, and says what had to be repaired. */
import {
  balance,
  braceEnd,
  closingQuote,
  parseExpression,
  quotedText,
  type Expression,
} from "./expression.js";
import { isVerbatim } from "./language.js";

export type Attributes = ReadonlyMap<string, Expression>;

export interface Tag {
  attributes: Attributes;
  /** It ended with `/>`. */
  closed: boolean;
  /** The text ends inside it. It holds the attributes that are whole. */
  cut: boolean;
  /** The index after it. */
  end: number;
  problems: { at: number; level: "error" | "warning"; message: string }[];
}

const NAME = /[A-Za-z_][\w:.-]*/y;
const BARE = /[^\s>]*/y;
const NEXT_ATTRIBUTE = /\s[A-Za-z_][\w-]*=(?!=)/;
/** A blank line, or a line that starts with a tag: no quoted text goes on past either. */
const PAST_QUOTE = /\n[ \t]*(?:\n|<\/?[A-Z])/;

/** Reads from `at`, the index after the tag's name. `complete`: no more text will come. */
export function readTag(text: string, at: number, complete: boolean): Tag {
  const attributes = new Map<string, Expression>();
  const problems: Tag["problems"] = [];
  const say = (where: number, message: string, level: "error" | "warning" = "error"): void => {
    problems.push({ at: where, level, message });
  };
  const done = (end: number, closed: boolean, cut = false): Tag => {
    return { attributes, problems, closed, cut, end };
  };
  const lineEnd = (): number => {
    const end = text.indexOf("\n", at);
    return end < 0 ? text.length : end;
  };
  const skipSpace = (): void => {
    while (/\s/.test(text[at] ?? "")) at++;
  };

  for (;;) {
    skipSpace();
    const char = text[at];
    if (char === undefined || char === "<") {
      if (char === undefined && !complete) return done(text.length, false, true);
      say(at, "the tag has no `>`");
      return done(at, false, char === undefined);
    }
    if (char === ">") return done(at + 1, false);
    if (char === "/" && text[at + 1] === ">") return done(at + 2, true);
    if (char === "{") {
      const end = braceEnd(text, at);
      if (end === null && !complete) return done(text.length, false, true);
      if (text.slice(at, at + 3) !== "{/*") say(at, "write each attribute as name={value}");
      at = end === null ? lineEnd() : end.at + (end.broken ? 0 : 1);
      continue;
    }
    NAME.lastIndex = at;
    const name = NAME.exec(text)?.[0];
    if (name === undefined) {
      // A slash, a comma or another stray sign.
      at++;
      continue;
    }
    at += name.length;
    const afterName = at;
    skipSpace();
    if (text[at] !== "=") {
      if (at >= text.length && !complete) return done(text.length, false, true);
      at = afterName;
      attributes.set(name, { op: "value", value: true });
      continue;
    }
    at++;
    skipSpace();
    const quote = closingQuote(text[at]);
    if (quote !== undefined) {
      const end = quoteEnd(text, at, quote);
      if (end === null && !complete) return done(text.length, false, true);
      let raw = text.slice(at + 1, end?.at ?? text.length);
      if (end === null || end.broken) {
        // The end of the tag was read as text too: `<Card title="Budget>`.
        raw = raw.split("\n")[0]!.replace(/\s*\/?>\s*$/, "");
        say(at, `the text of \`${name}\` has no closing quote`);
        at += 1 + raw.length;
      } else at = end.at + 1;
      const value: Expression = isVerbatim(name)
        ? { op: "value", value: verbatim(raw, quote) }
        : quotedText(unescape(raw));
      attributes.set(name, value);
    } else if (text[at] === "{") {
      const end = braceEnd(text, at);
      if (end === null && !complete) return done(text.length, false, true);
      const last = end?.at ?? lineEnd();
      let inner = text.slice(at + 1, last);
      let next = end?.broken === false ? last + 1 : last;
      // `value={400 format="usd" />`: the next attribute was read as part of the value.
      const swallowed = end?.broken === false ? null : NEXT_ATTRIBUTE.exec(inner);
      if (swallowed !== null) {
        inner = inner.slice(0, swallowed.index);
        next = at + 1 + swallowed.index;
      }
      const read = parseExpression(inner);
      const repaired = "value" in read ? read : parseExpression(balance(inner));
      if ("value" in repaired) attributes.set(name, repaired.value);
      if (!("value" in read) && !("value" in repaired)) {
        say(at, `\`${name}={${clip(inner)}}\` cannot be read: ${read.error}`);
      } else if (repaired !== read || end === null || end.broken) {
        say(at, `the value of \`${name}\` has a bracket that is not closed`, "warning");
      }
      at = next;
    } else {
      // `min=1`: the braces were left out.
      BARE.lastIndex = at;
      const bare = BARE.exec(text)![0].replace(/\/$/, "");
      at += bare.length;
      if (at >= text.length && !complete) return done(text.length, false, true);
      const read = parseExpression(bare);
      const literal = "value" in read && read.value.op === "value";
      attributes.set(name, literal ? read.value : { op: "value", value: bare });
    }
  }
}

function quoteEnd(
  text: string,
  open: number,
  quote: string,
): { at: number; broken: boolean } | null {
  let close = open + 1;
  while (close < text.length && text[close] !== quote) close += text[close] === "\\" ? 2 : 1;
  const past = PAST_QUOTE.exec(text.slice(open, close));
  if (past !== null) return { at: open + past.index, broken: true };
  return close < text.length ? { at: close, broken: false } : null;
}

const ENTITIES: ReadonlyMap<string, string> = new Map([
  ["quot", '"'],
  ["apos", "'"],
  ["#39", "'"],
  ["amp", "&"],
  ["lt", "<"],
  ["gt", ">"],
  ["nbsp", " "],
]);

const ENTITY = /&([a-z]+|#39);/g;

/** The few escapes a model writes in a quoted text, read as it meant them. */
const unescape = (raw: string): string =>
  raw
    .replace(/\\(n|["'\\])/g, (_, char: string) => (char === "n" ? "\n" : char))
    .replace(ENTITY, (whole, name: string) => ENTITIES.get(name) ?? whole);

/** Only what had to be written otherwise to stand between these quotes. */
const verbatim = (raw: string, quote: string): string =>
  raw
    .replaceAll(`\\${quote}`, quote)
    .replace(ENTITY, (whole, name: string) => ENTITIES.get(name) ?? whole)
    .replace(/\r\n?/g, "\n");

export function clip(text: string): string {
  const line = text.trim().replace(/\s+/g, " ");
  return line.length > 40 ? `${line.slice(0, 40)}…` : line;
}
