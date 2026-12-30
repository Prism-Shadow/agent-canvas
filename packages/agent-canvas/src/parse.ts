/**
 * Reads a reply into a tree of text and blocks. A mistake never costs more than its own place: a
 * missing quote ends with its line, a missing brace with its tag, a missing closing tag with its
 * parent.
 *
 * The whole text is read each time. While a reply streams, what may still turn into a tag or an
 * expression is held back, so that neither is ever shown.
 */
import { clip, readTag, type Attributes } from "./attributes.js";
import { braceEnd, parseExpression, type Expression } from "./expression.js";
import { BLOCK_NAMES, closest, holdsNothing, isBlockName, type BlockName } from "./language.js";
import type { Doc, Issue } from "./types.js";

export interface Text {
  type: "text";
  id: string;
  open: boolean;
  line: number;
  parts: readonly (string | Expression)[];
}

export interface Block {
  type: "block";
  id: string;
  open: boolean;
  line: number;
  name: BlockName;
  attributes: Attributes;
  children: Item[];
}

/** The tag of a block that is still arriving. */
export interface Pending {
  type: "pending";
  id: string;
  name: BlockName;
  /** Those that are there already. */
  attributes: Attributes;
}

export type Item = Text | Block | Pending;

export interface Tree extends Doc {
  readonly nodes: readonly Item[];
  /** More may come: a name that is not declared yet may still be. */
  readonly streaming: boolean;
}

const MAX_SOURCE = 200_000;
const MAX_LEVELS = 32;
/** An expression in text is short; a brace that goes on for longer was only a brace. */
const MAX_BRACE = 500;

const FENCE = /(`{3,}|~{3,})([^\n]*)/y;
const TAG = /<(\/?)([A-Z][A-Za-z0-9]*)(?![\w-])/y;
/** What may still become the name of a tag. */
const TAG_START = /<\/?((?:[A-Z][A-Za-z0-9]*)?)$/y;
const PLAIN = /[^\n<{`]+/y;
const SPACES = /[ \t]*/y;
const KNOWN = `(?:${BLOCK_NAMES.join("|")})(?![\\w-])`;
const ANY_TAG = new RegExp(`</?${KNOWN}[^>]{0,2000}>`, "g");
const INSIDE_LINE = new RegExp(`<(${KNOWN})[\\s/>]`);

export function parse(source: string, options: { streaming?: boolean } = {}): Doc {
  return new Reader(source.slice(0, MAX_SOURCE), options.streaming !== true).read(
    source.slice(MAX_SOURCE),
  );
}

interface Frame {
  name: BlockName;
  block: Block;
}

class Reader {
  private at = 0;
  private readonly root: Item[] = [];
  private readonly stack: Frame[] = [];
  private readonly issues: Issue[] = [];
  /** The text being read, and the indentation its first line had, which is taken off each line. */
  private text: { line: number; indent: number; parts: (string | Expression)[] } | null = null;
  private fence: string | null = null;
  /** Only space, or a block, since the line began. */
  private atStart = true;
  /** Unknown tags that were left out: their closing tags are left out too. */
  private readonly strangers = new Set<string>();
  private newlines: readonly number[] | undefined;

  constructor(
    private readonly source: string,
    private readonly complete: boolean,
  ) {}

  read(rest: string): Tree {
    while (this.at < this.source.length) {
      const goesOn = this.atStart ? this.lineStart() : this.inLine();
      if (!goesOn) break;
    }
    if (this.complete || rest !== "") {
      while (this.stack.length > 0) this.close(true);
      if (rest !== "") {
        this.issue("error", `the reply is longer than ${MAX_SOURCE} characters; the rest is text`);
        this.write(rest.replace(ANY_TAG, ""));
      }
      this.endText(false);
    } else this.leaveOpen();
    return { nodes: this.root, issues: this.issues, streaming: !this.complete };
  }

  /** The reply goes on: what it ends inside of is open. */
  private leaveOpen(): void {
    this.endText(true);
    for (const { block } of this.stack) block.open = true;
  }

  private match(pattern: RegExp, at = this.at): RegExpExecArray | null {
    pattern.lastIndex = at;
    return pattern.exec(this.source);
  }

  private issue(level: Issue["level"], message: string, block?: string, at = this.at): void {
    const line = this.lineOf(at);
    this.issues.push({ level, line, ...(block === undefined ? {} : { block }), message });
  }

  private lineOf(at: number): number {
    this.newlines ??= [...this.source.matchAll(/\n/g)].map((found) => found.index);
    let [low, high] = [0, this.newlines.length];
    while (low < high) {
      const middle = (low + high) >> 1;
      if (this.newlines[middle]! < at) low = middle + 1;
      else high = middle;
    }
    return low + 1;
  }

  // ---------------------------------------------------------------- the tree

  private get siblings(): Item[] {
    return this.stack.at(-1)?.block.children ?? this.root;
  }

  private nextId(): string {
    const parent = this.stack.at(-1)?.block;
    return parent === undefined ? `${this.root.length}` : `${parent.id}.${parent.children.length}`;
  }

  private open(name: BlockName, line: number, attributes: Attributes): void {
    if (this.stack.length >= MAX_LEVELS) {
      // Too deep: what is inside stands in the deepest block there is.
      this.issue("error", `blocks are nested more than ${MAX_LEVELS} levels deep`, name);
      if (!holdsNothing(name)) this.stack.push({ name, block: this.stack.at(-1)!.block });
      return;
    }
    const id = this.nextId();
    const block: Block = { type: "block", id, open: false, line, name, attributes, children: [] };
    this.siblings.push(block);
    if (!holdsNothing(name)) this.stack.push({ name, block });
  }

  private close(missing = false): void {
    this.endText(false);
    const { name, block } = this.stack.pop()!;
    if (!missing) return;
    const message = `it is never closed; write </${name}> where it ends`;
    this.issues.push({ level: "error", line: block.line, block: name, message });
  }

  // ---------------------------------------------------------------- text

  private write(part: string | Expression): void {
    this.text ??= { line: this.lineOf(this.at), indent: 0, parts: [] };
    const { parts } = this.text;
    const last = parts.at(-1);
    if (typeof part === "string" && typeof last === "string") parts[parts.length - 1] = last + part;
    else parts.push(part);
  }

  private endText(open: boolean): void {
    const { text } = this;
    this.text = null;
    if (text === null) return;
    const { parts, line } = text;
    if (typeof parts[0] === "string") parts[0] = parts[0].replace(/^(?:[ \t]*\n)+/, "");
    const last = parts.at(-1);
    if (typeof last === "string") parts[parts.length - 1] = last.trimEnd();
    const written = parts.filter((part) => part !== "");
    if (written.length === 0) return;
    this.siblings.push({ type: "text", id: this.nextId(), open, line, parts: written });
  }

  /** Takes the source up to `end` as it stands. */
  private take(end: number): true {
    if (end > this.at) this.write(this.source.slice(this.at, end));
    this.at = end;
    return true;
  }

  // ---------------------------------------------------------------- lines

  /** Reads what a line starts with. False: the rest has to wait. */
  private lineStart(): boolean {
    const { source } = this;
    const from = this.at;
    const spaces = this.match(SPACES)![0].length;
    const at = from + spaces;
    if (source[at] === "\n") {
      this.at = at;
      this.write("\n");
      this.at++;
      return true;
    }
    if (at >= source.length) {
      this.at = at;
      return true;
    }
    const fence = this.match(FENCE, at);
    const isFence =
      fence !== null &&
      (this.fence === null
        ? fence[1]![0] === "~" || !fence[2]!.includes("`")
        : fence[1]!.startsWith(this.fence) && fence[2]!.trim() === "");
    if (this.fence === null && source[at] === "<") {
      const read = this.tag(at);
      if (read !== null) return read;
    }
    this.indent(from, spaces);
    this.at = at;
    this.atStart = false;
    if (isFence) {
      this.fence = this.fence === null ? fence[1]! : null;
      this.take(at + fence[0].length);
    }
    return true;
  }

  /** On the page a line keeps its indentation; in a block it loses the block's. */
  private indent(from: number, spaces: number): void {
    const fromMargin = from === 0 || this.source[from - 1] === "\n";
    if (this.stack.length === 0) {
      if (fromMargin || this.text !== null) this.write(" ".repeat(spaces));
      return;
    }
    if (
      this.text === null ||
      this.text.parts.every((part) => typeof part === "string" && part.trim() === "")
    ) {
      this.at = from + spaces;
      this.text = { line: this.lineOf(this.at), indent: fromMargin ? spaces : 0, parts: [] };
    } else this.write(" ".repeat(Math.max(0, spaces - this.text.indent)));
  }

  private inLine(): boolean {
    const { source } = this;
    const char = source[this.at];
    if (char === "\n") {
      this.atStart = true;
      return this.take(this.at + 1);
    }
    if (this.fence !== null || this.stack.length === 0) {
      const newline = source.indexOf("\n", this.at);
      const end = newline < 0 ? source.length : newline;
      if (this.fence === null) this.findTagInside(this.at, end);
      return this.take(end);
    }
    if (char === "`") return this.code();
    if (char === "{") return this.brace();
    if (char === "<") return this.tag(this.at) ?? this.take(this.at + 1);
    const plain = this.match(PLAIN)![0];
    return this.take(this.at + plain.length);
  }

  /** On the page a block opens only where a line starts; elsewhere its tag would be seen as text. */
  private findTagInside(from: number, to: number): void {
    const line = this.source.slice(from, to).replace(/`[^`]*`/g, "");
    const name = INSIDE_LINE.exec(line)?.[1];
    if (name !== undefined) {
      this.issue("error", "a block starts on a line of its own; here it is shown as text", name);
    }
  }

  /** A code span stays as it is. While its end is not there, the rest of the line is part of it. */
  private code(): boolean {
    const { source } = this;
    let run = this.at;
    while (source[run] === "`") run++;
    const ticks = source.slice(this.at, run);
    const newline = source.indexOf("\n", run);
    const end = newline < 0 ? source.length : newline;
    for (let i = source.indexOf(ticks, run); i >= 0 && i < end;) {
      let stop = i;
      while (source[stop] === "`") stop++;
      if (stop - i === ticks.length) return this.take(stop);
      i = source.indexOf(ticks, stop);
    }
    return this.take(newline < 0 && !this.complete ? end : run);
  }

  private brace(): boolean {
    const { source, at } = this;
    const limit = Math.min(source.length, at + MAX_BRACE);
    const end = braceEnd(source, at, limit);
    if (end === null || end.broken) {
      const undecided = !this.complete && end === null && limit === source.length;
      return undecided ? false : this.take(at + 1);
    }
    const inner = source.slice(at + 1, end.at);
    if (this.isMath() || inner.trim() === "") return this.take(end.at + 1);
    this.at = end.at + 1;
    if (/^\s*\/\*[\s\S]*\*\/\s*$/.test(inner)) return true;
    const read = parseExpression(inner);
    if ("value" in read) this.write(read.value);
    else {
      this.write(source.slice(at, end.at + 1));
      const message = `\`{${clip(inner)}}\` is shown as text: ${read.error}`;
      this.issue("warning", message, this.stack.at(-1)!.name, at);
    }
    return true;
  }

  /** The brace belongs to LaTeX: `x_{1}`, `\frac{a}{b}`. */
  private isMath(): boolean {
    const before = this.source.slice(Math.max(0, this.at - 200), this.at);
    return /(?:[_^]|\\[A-Za-z]+(?:\{[^{}]*\}|\[[^[\]]*\])*)$/.test(before);
  }

  // ---------------------------------------------------------------- tags

  /** Reads the tag at `at`. False: it is still arriving. Null: there is none. */
  private tag(at: number): boolean | null {
    const { source } = this;
    const start = this.match(TAG_START, at);
    if (start !== null && (!this.complete || BLOCK_NAMES.some((n) => n.startsWith(start[1]!)))) {
      this.at = at;
      return this.complete ? this.leaveOut(source.length) : false;
    }
    const found = this.match(TAG, at);
    if (found === null) return null;
    const [whole, slash, name] = found as unknown as [string, string, string];
    const after = at + whole.length;
    if (slash !== "") return this.closingTag(at, after, name);
    if (!isBlockName(name)) return this.unknownTag(at, after, name);
    if (!/[\s/>]/.test(source[after] ?? " ")) return null;

    const tag = readTag(source, after, this.complete);
    if (tag.cut && !this.complete) {
      this.endText(false);
      this.siblings.push({ type: "pending", id: this.nextId(), name, attributes: tag.attributes });
      this.at = source.length;
      return false;
    }
    this.endText(false);
    this.at = at;
    for (const problem of tag.problems) {
      this.issue(problem.level, problem.message, name, problem.at);
    }
    if (/\n[ \t]*\n/.test(source.slice(at, tag.end))) {
      this.issue("warning", "a blank line inside the tag; plain Markdown would show it", name);
    }
    if (tag.cut) return this.leaveOut(tag.end);
    this.open(name, this.lineOf(at), tag.attributes);
    this.at = tag.end;
    this.atStart = true;
    if (tag.closed && !holdsNothing(name)) this.close();
    return true;
  }

  private closingTag(at: number, after: number, name: string): boolean | null {
    const { source } = this;
    while (/\s/.test(source[after] ?? "")) after++;
    if (after >= source.length && !this.complete) {
      this.at = at;
      return false;
    }
    if (source[after] !== ">") return null;
    if (!isBlockName(name)) {
      if (!this.strangers.has(name)) return null;
      return this.leaveOut(after + 1);
    }
    const depth = this.stack.map((frame) => frame.name).lastIndexOf(name);
    this.at = at;
    if (depth >= 0) {
      while (this.stack.length > depth + 1) this.close(true);
      this.close();
    } else {
      this.endText(false);
      // `<Stat … ></Stat>` ended with its tag already.
      if (!holdsNothing(name)) this.issue("warning", "it closes nothing", name, at);
    }
    this.at = after + 1;
    this.atStart = true;
    return true;
  }

  /**
   * A tag nobody knows is left out and what is in it stays. On the page `<Name>` may just as well be
   * a placeholder in prose, so there it has to look like a tag: with attributes, or closed at once.
   */
  private unknownTag(at: number, after: number, name: string): boolean | null {
    const { source } = this;
    const rest = source.slice(after, after + 80);
    const isTag =
      /^\s+[A-Za-z_][\w-]*\s*=/.test(rest) ||
      /^\s*\/>/.test(rest) ||
      (/^\s*>/.test(rest) && this.stack.length > 0);
    if (!isTag) {
      if (this.complete || !/^\s+(?:[A-Za-z_][\w-]*\s*)?$/.test(rest)) return null;
      this.at = at;
      return false;
    }
    const tag = readTag(source, after, this.complete);
    this.at = at;
    if (tag.cut && !this.complete) return false;
    const near = closest(name, BLOCK_NAMES);
    const instead = near === undefined ? `there are ${BLOCK_NAMES.join(", ")}` : `use <${near}>`;
    this.issue("error", `there is no block <${name}>; ${instead}`, undefined, at);
    this.strangers.add(name);
    return this.leaveOut(tag.end);
  }

  private leaveOut(end: number): true {
    this.at = end;
    this.atStart = true;
    return true;
  }
}
