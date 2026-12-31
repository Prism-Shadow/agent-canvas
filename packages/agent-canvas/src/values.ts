/** Reads the attributes of one block as what the block needs, and says what is wrong with them. */
import { isTrue, toNumber, toText, type Evaluator } from "./evaluate.js";
import { parseExpression } from "./expression.js";
import { isFormat } from "./figure.js";
import { ATTRIBUTES, closest } from "./language.js";
import type { Block, Text } from "./parse.js";
import type { Figure, Issue, Value } from "./types.js";

/** Takes what is wrong with a block, or with a text in one. */
export type Report = (at: Block | Text, message: string, level?: Issue["level"]) => void;

export class AttributeValues {
  private readonly read = new Map<string, Value | undefined>();

  constructor(
    private readonly block: Block,
    private readonly evaluator: Evaluator,
    private readonly report: Report,
  ) {}

  say(message: string, level?: Issue["level"]): void {
    this.report(this.block, message, level);
  }

  value(name: string): Value | undefined {
    if (this.read.has(name)) return this.read.get(name);
    const expression = this.block.attributes.get(name);
    let value: Value | undefined;
    if (expression !== undefined) {
      const result = this.evaluator.run(expression);
      value = result.value;
      if (result.problem !== undefined) this.say(`in \`${name}\`, ${result.problem}`);
    }
    this.read.set(name, value);
    return value;
  }

  /** `{ [name]: text }`, or nothing when it is not there or empty. */
  text<Name extends string>(name: Name): { [K in Name]?: string } {
    const text = toText(this.value(name)).trim();
    return text === "" ? {} : ({ [name]: text } as { [K in Name]?: string });
  }

  number(name: string): number | null {
    const value = this.value(name);
    if (value === undefined || value === null) return null;
    const number = toNumber(value);
    if (number === null) this.say(`\`${name}\` takes a number, as in ${name}={3}`);
    return number;
  }

  flag(name: string): boolean {
    const value = this.value(name) ?? false;
    return value !== "false" && isTrue(value);
  }

  /** One of the words in `words`, which may name what is meant in more than one way. */
  oneOf<T extends string>(name: string, words: Readonly<Record<string, T>>): T | undefined {
    const value = this.value(name);
    if (value === undefined || value === null) return undefined;
    const word = toText(value).toLowerCase();
    if (Object.hasOwn(words, word)) return words[word];
    const known = [...new Set(Object.values(words))].join(", ");
    this.say(`\`${name}\` is one of ${known}`, "warning");
    return undefined;
  }

  /** A list; also one written as text, `"[1, 2]"` or `"Mon, Tue"`. */
  list(name: string): readonly Value[] | null {
    const value = this.value(name);
    if (Array.isArray(value)) return value as readonly Value[];
    if (typeof value !== "string" || value.trim() === "") return null;
    const read = parseExpression(value);
    if ("value" in read && read.value.op === "value" && Array.isArray(read.value.value)) {
      return read.value.value as readonly Value[];
    }
    return value.split(/[,，、]/).map((item) => item.trim());
  }

  /** `format` and `unit`. `values` are the figures it is for. */
  figure(values: readonly (number | null)[]): Figure {
    const figure: Figure = this.text("unit");
    const written = toText(this.value("format")).trim().toLowerCase();
    const format = written === "%" ? "percent" : written;
    if (format === "") return figure;
    if (!isFormat(format)) {
      const known = "number, compact, percent (12 is 12%), ratio (0.12 is 12%) or a currency";
      this.say(`\`format\` is ${known} such as usd; anything else goes in \`unit\``, "warning");
      return figure;
    }
    const known = values.filter((value) => value !== null);
    if (format === "percent" && known.some((n) => n !== 0) && known.every((n) => Math.abs(n) < 1)) {
      this.say('`percent` shows 0.12 as 0.12%; for 12% write format="ratio"', "warning");
    }
    return { ...figure, format };
  }

  /** Names what has no effect, so that its author can fix it. */
  reportUnknown(): void {
    const known: readonly string[] = ATTRIBUTES[this.block.name];
    if (this.block.name === "State") return;
    for (const name of this.block.attributes.keys()) {
      if (name === "show" || name === "key" || known.includes(name)) continue;
      const near = closest(name, known);
      const instead =
        near === undefined ? `it takes ${[...known, "show"].join(", ")}` : `use \`${near}\``;
      this.say(`\`${name}\` has no effect; ${instead}`, "warning");
    }
  }
}
