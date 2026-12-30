/**
 * What may stand between braces: values, names, arithmetic, comparisons, `&& || !`, `a ? b : c` and
 * a fixed list of functions. A precedence parser written by hand; nothing in this package uses
 * `eval` or `Function`.
 */
import type { Value } from "./types.js";

export type Binary =
  "||" | "&&" | "==" | "!=" | "<" | "<=" | ">" | ">=" | "+" | "-" | "*" | "/" | "%";

export type Expression =
  | { op: "value"; value: Value }
  | { op: "name"; name: string }
  | { op: "list"; items: readonly Expression[] }
  | { op: "object"; entries: readonly (readonly [string, Expression])[] }
  | { op: "unary"; sign: "-" | "+" | "!"; of: Expression }
  | { op: "binary"; sign: Binary; left: Expression; right: Expression }
  | { op: "if"; test: Expression; yes: Expression; no: Expression }
  | { op: "call"; name: string; args: readonly Expression[] }
  /** `"about {days} days"`: quoted text with expressions in it. */
  | { op: "text"; parts: readonly (string | { written: string; value: Expression })[] }
  /** `map(list, (item, index) => body)` */
  | { op: "map"; list: Expression; params: readonly string[]; body: Expression };

/** The functions, and how many arguments each takes. `map` is read on its own. */
export const ARGUMENTS: ReadonlyMap<string, readonly [number, number]> = new Map([
  ["round", [1, 2]],
  ["min", [1, 64]],
  ["max", [1, 64]],
  ["abs", [1, 1]],
  ["pow", [2, 2]],
  ["range", [1, 3]],
]);
const FUNCTIONS = "round, min, max, abs, pow, range and map";

const MAX_DEPTH = 32;

/** Straight quotes and the curly ones a model writes in their place, each with what ends it. */
const QUOTES: ReadonlyMap<string, string> = new Map([
  ['"', '"'],
  ["'", "'"],
  ["“", "”"],
  ["‘", "’"],
  ["`", "`"],
]);

/** What closes the quote that `char` opens, or undefined when it opens none. */
export const closingQuote = (char: string | undefined): string | undefined =>
  char === undefined ? undefined : QUOTES.get(char);

const POWER: ReadonlyMap<string, readonly [number, Binary]> = new Map([
  ["||", [1, "||"]],
  ["&&", [2, "&&"]],
  ["==", [3, "=="]],
  ["===", [3, "=="]],
  ["!=", [3, "!="]],
  ["!==", [3, "!="]],
  ["<", [4, "<"]],
  ["<=", [4, "<="]],
  [">", [4, ">"]],
  [">=", [4, ">="]],
  ["+", [5, "+"]],
  ["-", [5, "-"]],
  ["*", [6, "*"]],
  ["/", [6, "/"]],
  ["%", [6, "%"]],
]);

const SPACE = /(?:\s+|\/\*[\s\S]*?\*\/)+/y;
const NUMBER = /(?:\d[\d_]*\.?\d*|\.\d+)(?:[eE][+-]?\d+)?/y;
const NAME = /[\p{L}_$][\p{L}\p{N}_$]*/uy;
const OPERATOR = /===|!==|\*\*|=>|\?\?|\?\.|&&|\|\||==|!=|<=|>=|[^\s]/uy;
const PARAMETERS =
  /(?:([\p{L}_$][\p{L}\p{N}_$]*)|\(\s*([\p{L}_$][\p{L}\p{N}_$]*)\s*(?:,\s*([\p{L}_$][\p{L}\p{N}_$]*)\s*)?\))\s*=>/uy;

type Token =
  | { type: "value"; value: string | number; at: number }
  | { type: "template"; value: Expression; at: number }
  | { type: "name"; value: string; at: number }
  | { type: "sign"; value: string; at: number }
  | { type: "end"; at: number };

class Unreadable extends Error {}

/** The expression in the text between two braces, or why it is none. */
export function parseExpression(text: string): { value: Expression } | { error: string } {
  try {
    return { value: new Parser(text).all() };
  } catch (error) {
    if (error instanceof Unreadable) return { error: error.message };
    throw error;
  }
}

/** A quoted text; what stands in braces in it is worked out, as it is in the text of a block. */
export function quotedText(text: string): Expression {
  const parts: (string | { written: string; value: Expression })[] = [];
  let from = 0;
  for (let open = text.indexOf("{"); open >= 0; open = text.indexOf("{", open + 1)) {
    const end = braceEnd(text, open);
    if (end === null || end.broken) break;
    const read = parseExpression(text.slice(open + 1, end.at));
    if (!("value" in read) || read.value.op === "value") continue;
    const written = text.slice(open, end.at + 1);
    parts.push(text.slice(from, open), { written, value: read.value });
    from = end.at + 1;
    open = end.at;
  }
  if (parts.length === 0) return { op: "value", value: text };
  return { op: "text", parts: [...parts, text.slice(from)] };
}

class Parser {
  private at = 0;
  private depth = 0;
  private token: Token;

  constructor(private readonly text: string) {
    this.token = this.read();
  }

  all(): Expression {
    const isOver = (): boolean => this.token.type === "end";
    if (isOver()) throw new Unreadable("the braces are empty");
    const expression = this.expression();
    if (!isOver()) throw this.unexpected();
    return expression;
  }

  // ---------------------------------------------------------------- tokens

  private match(pattern: RegExp): RegExpExecArray | null {
    pattern.lastIndex = this.at;
    const found = pattern.exec(this.text);
    if (found !== null) this.at = pattern.lastIndex;
    return found;
  }

  private read(): Token {
    this.match(SPACE);
    const { at } = this;
    const char = this.text[at];
    if (char === undefined) return { type: "end", at };
    if (char === "`") {
      return { type: "template", value: quotedText(this.quoted().replaceAll("${", "{")), at };
    }
    if (closingQuote(char) !== undefined) return { type: "value", value: this.quoted(), at };
    const number = this.match(NUMBER);
    if (number !== null) {
      return { type: "value", value: Number(number[0].replaceAll("_", "")), at };
    }
    const name = this.match(NAME);
    if (name !== null) return { type: "name", value: name[0], at };
    return { type: "sign", value: this.match(OPERATOR)![0], at };
  }

  private next(): void {
    this.token = this.read();
  }

  private quoted(): string {
    const { text } = this;
    const quote = closingQuote(text[this.at])!;
    let out = "";
    for (let i = this.at + 1; i < text.length; i++) {
      const char = text[i]!;
      if (char === quote) {
        this.at = i + 1;
        return out;
      }
      if (char !== "\\") out += char;
      else {
        const hex = /^u([0-9a-fA-F]{4})/.exec(text.slice(i + 1, i + 6))?.[1];
        const escaped = text[++i] ?? "";
        if (hex !== undefined) {
          out += String.fromCharCode(Number.parseInt(hex, 16));
          i += 4;
        } else out += escaped === "n" ? "\n" : escaped === "t" ? "\t" : escaped;
      }
    }
    throw new Unreadable(`a text has no closing ${quote}`);
  }

  private is(sign: string): boolean {
    return this.token.type === "sign" && this.token.value === sign;
  }

  private take(sign: string): boolean {
    const found = this.is(sign);
    if (found) this.next();
    return found;
  }

  private expect(sign: string): void {
    if (!this.take(sign)) throw this.unexpected(`expected \`${sign}\``);
  }

  private unexpected(why?: string): Unreadable {
    const { token } = this;
    if (token.type === "end") return new Unreadable(why ?? "it ends too early");
    const hint = token.type === "sign" ? HINTS.get(token.value) : undefined;
    if (hint !== undefined) return new Unreadable(hint);
    const text = this.text.slice(token.at, token.at + 12).split("\n")[0]!;
    return new Unreadable(`unexpected \`${text}\`${why === undefined ? "" : `, ${why}`}`);
  }

  // ---------------------------------------------------------------- grammar

  private deeper<T>(read: () => T): T {
    if (++this.depth > MAX_DEPTH) throw new Unreadable("it is nested too deeply");
    const result = read();
    this.depth--;
    return result;
  }

  private expression(): Expression {
    return this.deeper(() => {
      const test = this.binary(0);
      if (!this.take("?")) return test;
      const yes = this.expression();
      this.expect(":");
      return { op: "if", test, yes, no: this.expression() };
    });
  }

  private binary(above: number): Expression {
    let left = this.unary();
    for (;;) {
      const known = this.token.type === "sign" ? POWER.get(this.token.value) : undefined;
      if (known === undefined || known[0] <= above) return left;
      this.next();
      left = { op: "binary", sign: known[1], left, right: this.binary(known[0]) };
    }
  }

  private unary(): Expression {
    for (const sign of ["-", "+", "!"] as const) {
      if (!this.take(sign)) continue;
      const of = this.deeper(() => this.unary());
      return sign === "-" && of.op === "value" && typeof of.value === "number"
        ? { op: "value", value: -of.value }
        : { op: "unary", sign, of };
    }
    const operand = this.operand();
    // `x.y`, `x[0]`, `x?.y`: said here, where it is clear what was meant.
    if (this.is(".") || this.is("[") || this.is("?.")) throw this.unexpected();
    return operand;
  }

  private operand(): Expression {
    const { token } = this;
    if (token.type === "end") throw this.unexpected();
    if (token.type === "value") {
      this.next();
      return { op: "value", value: token.value };
    }
    if (token.type === "template") {
      this.next();
      return token.value;
    }
    if (token.type === "name") return this.name(token.value);
    if (this.take("(")) {
      const inner = this.expression();
      this.expect(")");
      return inner;
    }
    if (this.take("[")) return this.list();
    if (this.take("{")) return this.object();
    throw this.unexpected();
  }

  private name(name: string): Expression {
    this.next();
    if (name === "true" || name === "false") return { op: "value", value: name === "true" };
    if (name === "null" || name === "undefined") return { op: "value", value: null };
    if (name === "Math" && this.take(".")) {
      const { token } = this;
      if (token.type !== "name") throw this.unexpected();
      this.next();
      if (!this.is("(")) throw new Unreadable(`\`Math.${token.value}\` is not known`);
      return this.call(token.value);
    }
    return this.is("(") ? this.call(name) : { op: "name", name };
  }

  private list(): Expression {
    const items: Expression[] = [];
    while (!this.take("]")) {
      items.push(this.expression());
      if (!this.is("]")) this.expect(",");
    }
    // A list of plain values is one value.
    return items.every((item) => item.op === "value")
      ? { op: "value", value: items.map((item) => item.value) }
      : { op: "list", items };
  }

  private object(): Expression {
    const entries: [string, Expression][] = [];
    while (!this.take("}")) {
      const { token } = this;
      if (token.type !== "name" && token.type !== "value") throw this.unexpected("expected a name");
      const key = String(token.value);
      this.next();
      if (token.type === "name" && (this.is(",") || this.is("}"))) {
        entries.push([key, { op: "name", name: key }]);
      } else if (this.take("=")) {
        // `{ values={list} }`: written as an attribute is.
        this.expect("{");
        entries.push([key, this.expression()]);
        this.expect("}");
      } else {
        this.expect(":");
        entries.push([key, this.expression()]);
      }
      if (!this.is("}")) this.expect(",");
    }
    const values: [string, Value][] = [];
    for (const [key, item] of entries) if (item.op === "value") values.push([key, item.value]);
    // `fromEntries` defines its keys, so one called `__proto__` is a key like any other.
    return values.length === entries.length
      ? { op: "value", value: Object.fromEntries(values) }
      : { op: "object", entries };
  }

  private call(name: string): Expression {
    this.expect("(");
    if (name === "map") return this.map();
    const args: Expression[] = [];
    while (!this.take(")")) {
      args.push(this.expression());
      if (!this.is(")")) this.expect(",");
    }
    const count = ARGUMENTS.get(name);
    if (count === undefined) {
      throw new Unreadable(`there is no function \`${name}\`; there are ${FUNCTIONS}`);
    }
    const [least, most] = count;
    if (args.length < least || args.length > most) {
      throw new Unreadable(
        `\`${name}\` takes ${least === most ? least : `${least} to ${most}`} argument${most === 1 ? "" : "s"}`,
      );
    }
    return { op: "call", name, args };
  }

  private map(): Expression {
    const list = this.expression();
    this.expect(",");
    this.at = this.token.at;
    const params = this.match(PARAMETERS);
    this.next();
    if (params === null) throw new Unreadable("write map as `map(list, x => x * 2)`");
    const body = this.expression();
    this.expect(")");
    return {
      op: "map",
      list,
      params: [params[1] ?? params[2]!, ...(params[3] === undefined ? [] : [params[3]])],
      body,
    };
  }
}

const MEMBER = "a part of a value cannot be read; give each value a name of its own with <State>";

const HINTS: ReadonlyMap<string, string> = new Map([
  ["=", "nothing can be assigned; compare with `==`"],
  ["=>", "a function can only be written in `map(list, x => …)`"],
  ["**", "write pow(a, b)"],
  ["??", "write `a == null ? b : a`"],
  [".", MEMBER],
  ["?.", MEMBER],
  ["[", MEMBER],
  ["<", "a block cannot stand in braces; write it out and give it show={condition}"],
]);

/**
 * Where the brace at `open` ends. `broken`: its own `}` is missing, and it ends before the tag does
 * (`/>` is in no expression). Null: neither is there yet.
 */
export function braceEnd(
  text: string,
  open: number,
  limit = text.length,
): { at: number; broken: boolean } | null {
  let depth = 0;
  for (let i = open; i < limit; i++) {
    const char = text[i]!;
    const quote = closingQuote(char);
    if (quote !== undefined) i = quotedEnd(text, i, quote);
    else if (char === "{") {
      if (++depth > MAX_DEPTH) return { at: i, broken: true };
    } else if (char === "}" && --depth === 0) return { at: i, broken: false };
    else if (char === "/" && text[i + 1] === ">") return { at: i, broken: true };
    else if (char === "/" && text[i + 1] === "*") {
      const end = text.indexOf("*/", i + 2);
      if (end < 0) return null;
      i = end + 1;
    }
  }
  return null;
}

/** The index of the closing quote. A text without one ends with its line. */
function quotedEnd(text: string, at: number, quote: string): number {
  for (let i = at + 1; i < text.length; i++) {
    if (text[i] === "\\") i++;
    else if (text[i] === quote || text[i] === "\n") return i;
  }
  return text.length;
}

const CLOSERS: ReadonlyMap<string, string> = new Map([
  ["[", "]"],
  ["{", "}"],
  ["(", ")"],
]);

/** The text with every bracket closed: a missing one added, one that closes nothing left out. */
export function balance(text: string): string {
  const open: string[] = [];
  let out = "";
  for (let i = 0; i < text.length; i++) {
    const char = text[i]!;
    const quote = closingQuote(char);
    if (quote !== undefined) {
      const end = quotedEnd(text, i, quote);
      out += text.slice(i, end + 1);
      i = end;
      continue;
    }
    const closer = CLOSERS.get(char);
    if (closer !== undefined && open.push(closer) > MAX_DEPTH) return text;
    if (char === "]" || char === "}" || char === ")") {
      if (!open.includes(char)) continue;
      while (open.at(-1) !== char) out += open.pop();
      open.pop();
    }
    out += char;
  }
  return out + open.reverse().join("");
}
