/**
 * Works out an expression. It returns a value for every input, does a bounded amount of work, and
 * reaches nothing but the values it is given.
 */
import type { Binary, Expression } from "./expression.js";
import type { Value } from "./types.js";

/** Of one evaluation: far more than a reply needs, far less than a reader would notice. */
const MAX_STEPS = 50_000;
/** Of all evaluations of one reply together. */
const MAX_TOTAL = 1_000_000;
/** Values a list or an object may hold, all levels counted. */
const MAX_SIZE = 20_000;
const MAX_RANGE = 1000;
const MAX_TEXT = 10_000;
/** `1 + 1 + 1 + …` is as deep as it is long. */
const MAX_DEPTH = 500;

class Stop extends Error {}

export interface Evaluated {
  value: Value;
  /** Why the value is null, or not what was meant. */
  problem?: string;
}

export class Evaluator {
  private total = 0;
  private steps = 0;
  private depth = 0;
  private problem: string | undefined;
  private locals: ReadonlyMap<string, Value> = new Map();

  /** `lookup` gives the value of a name, or undefined when nothing declares it. */
  constructor(private readonly lookup: (name: string) => Value | undefined) {}

  run(expression: Expression): Evaluated {
    if (expression.op === "value") return { value: expression.value };
    // Looking up a name may work out another expression first.
    const outer = [this.steps, this.depth, this.problem, this.locals] as const;
    [this.steps, this.depth, this.problem, this.locals] = [0, 0, undefined, new Map()];
    try {
      const value = this.value(expression);
      return this.problem === undefined ? { value } : { value, problem: this.problem };
    } catch (error) {
      if (!(error instanceof Stop)) throw error;
      return { value: null, problem: error.message };
    } finally {
      [this.steps, this.depth, this.problem, this.locals] = outer;
    }
  }

  private spend(steps: number): void {
    this.steps += steps;
    this.total += steps;
    if (this.steps > MAX_STEPS || this.total > MAX_TOTAL) {
      throw new Stop("it takes too long to work out; use a shorter list");
    }
  }

  private value(expression: Expression): Value {
    this.spend(1);
    if (++this.depth > MAX_DEPTH) throw new Stop("it is too long; split it with <State>");
    const value = this.workOut(expression);
    this.depth--;
    return value;
  }

  private workOut(expression: Expression): Value {
    switch (expression.op) {
      case "value":
        return expression.value;
      case "name":
        return this.name(expression.name);
      case "list":
        return sized(expression.items.map((item) => this.value(item)));
      case "object":
        return sized(
          Object.fromEntries(expression.entries.map(([key, item]) => [key, this.value(item)])),
        );
      case "text":
        return expression.parts
          .map((part) => (typeof part === "string" ? part : this.inText(part)))
          .join("")
          .slice(0, MAX_TEXT);
      case "unary": {
        const of = this.value(expression.of);
        if (expression.sign === "!") return !isTrue(of);
        const number = toNumber(of);
        return number === null ? null : expression.sign === "-" ? -number : number;
      }
      case "if":
        return this.value(isTrue(this.value(expression.test)) ? expression.yes : expression.no);
      case "binary":
        return this.binary(expression.sign, expression.left, expression.right);
      case "map":
        return this.map(expression);
      case "call": {
        const args = expression.args.map((arg) => this.value(arg));
        this.spend(args.reduce<number>((n, arg) => n + (isList(arg) ? arg.length : 1), 0));
        const result = this.call(expression.name, args);
        return typeof result === "number" ? finite(result) : result;
      }
    }
  }

  /** Braces around what nothing declares are the author's own. */
  private inText({ written, value }: { written: string; value: Expression }): string {
    const before = this.problem;
    this.problem = undefined;
    const text = toText(this.value(value));
    const isUnknown = this.problem !== undefined;
    this.problem = before;
    return isUnknown ? written : text;
  }

  private name(name: string): Value {
    const value = this.locals.get(name) ?? this.lookup(name);
    if (value !== undefined) return value;
    this.problem ??= `nothing is called \`${name}\`; declare it with a control or <State ${name}={…} />, or put text in quotes`;
    return null;
  }

  private binary(sign: Binary, leftOf: Expression, rightOf: Expression): Value {
    const left = this.value(leftOf);
    if (sign === "&&") return isTrue(left) ? this.value(rightOf) : left;
    if (sign === "||") return isTrue(left) ? left : this.value(rightOf);
    const right = this.value(rightOf);
    if (sign === "==") return same(left, right);
    if (sign === "!=") return !same(left, right);
    if (sign === "<" || sign === "<=" || sign === ">" || sign === ">=") {
      return compare(sign, left, right);
    }
    const a = toNumber(left);
    const b = toNumber(right);
    // What a reader typed is text: "5" + 1 is 6, and only what is no number is joined.
    if (sign === "+" && ((typeof left === "string" && a === null) || isWords(right, b))) {
      const text = toText(left) + toText(right);
      this.spend(text.length >> 6);
      return text.slice(0, MAX_TEXT);
    }
    // A figure that is not known stays so; it never counts as zero.
    if (a === null || b === null) return null;
    return finite(arithmetic(sign, a, b));
  }

  private map({ list, params, body }: Extract<Expression, { op: "map" }>): Value {
    const items = this.value(list);
    if (!isList(items)) return null;
    const outer = this.locals;
    const out = items.map((item, index) => {
      this.locals = new Map([
        ...outer,
        [params[0]!, item],
        ...(params[1] === undefined ? [] : [[params[1], index] as const]),
      ]);
      return this.value(body);
    });
    this.locals = outer;
    return sized(out);
  }

  private call(name: string, args: readonly Value[]): Value {
    const [a = null, b = null, c = null] = args.map(toNumber);
    switch (name) {
      case "round":
        return a === null ? null : round(a, b ?? 0);
      case "abs":
        return a === null ? null : Math.abs(a);
      case "pow":
        return a === null || b === null ? null : a ** b;
      case "min":
      case "max": {
        const numbers = args
          .flatMap((arg) => (isList(arg) ? arg : [arg]))
          .map(toNumber)
          .filter((number) => number !== null);
        if (numbers.length === 0) return null;
        return numbers.reduce((x, y) => (name === "min" ? Math.min(x, y) : Math.max(x, y)));
      }
      default:
        // range(5) is 0 to 4; with two ends both are in it: range(1, 12) is 1 to 12.
        if (a === null) return null;
        return b === null ? this.range(0, a - 1, 1) : this.range(a, b, c);
    }
  }

  private range(from: number, to: number, step: number | null): Value {
    const by = step === null || step === 0 ? (to < from ? -1 : 1) : step;
    const count = Math.max(0, Math.floor(Number(((to - from) / by).toPrecision(12))) + 1);
    if (count > MAX_RANGE) {
      this.problem ??= `a range has at most ${MAX_RANGE} entries`;
      return null;
    }
    this.spend(count);
    return Array.from({ length: count }, (_, i) => Number((from + i * by).toPrecision(12)));
  }
}

const isList = (value: Value): value is readonly Value[] => Array.isArray(value);

const sizes = new WeakMap<object, number>();

/** How many values it holds. A value may hold another many times over, so this can be very large. */
function sizeOf(value: Value): number {
  if (value === null || typeof value !== "object") return 1;
  let size = sizes.get(value);
  if (size === undefined) {
    size = 1;
    for (const item of Object.values(value) as Value[]) size += sizeOf(item);
    sizes.set(value, size);
  }
  return size;
}

function sized<T extends Value>(value: T): T {
  if (sizeOf(value) > MAX_SIZE) throw new Stop("it holds too many values");
  return value;
}

export const isTrue = (value: Value): boolean => Boolean(value);

/** A number, or null for what is none. Text counts when all of it is a number: "12", "1,200". */
export function toNumber(value: Value | undefined): number | null {
  if (typeof value === "boolean") return value ? 1 : 0;
  if (typeof value === "number") return finite(value);
  if (typeof value !== "string") return null;
  const text = value.trim();
  if (!/^[+-]?(?:\d{1,3}(?:,\d{3})+|\d+)?(?:\.\d+)?(?:e[+-]?\d+)?$/i.test(text)) return null;
  return /\d/.test(text) ? finite(Number(text.replaceAll(",", ""))) : null;
}

/** A value as the reader sees it: 0.1 + 0.2 reads 0.3. */
export function toText(value: Value | undefined): string {
  if (value === null || value === undefined) return "";
  if (typeof value === "number") return String(Number(value.toPrecision(12)));
  if (isList(value)) return value.map((item) => (isList(item) ? "" : toText(item))).join(", ");
  return typeof value === "object" ? "" : String(value);
}

const isWords = (value: Value, number: number | null): boolean =>
  typeof value === "string" && number === null;

const finite = (value: number): number | null => (Number.isFinite(value) ? value : null);

function arithmetic(sign: Binary, a: number, b: number): number {
  if (sign === "+") return a + b;
  if (sign === "-") return a - b;
  if (sign === "*") return a * b;
  return sign === "/" ? a / b : a % b;
}

/** Rounds half away from zero, in decimal: 1.005 to two places is 1.01. */
function round(value: number, places: number): number {
  const digits = Math.max(0, Math.min(12, Math.trunc(places)));
  const shifted = Number((Math.abs(value) * 10 ** digits).toPrecision(15));
  return Number.isFinite(shifted) ? (Math.sign(value) * Math.round(shifted)) / 10 ** digits : value;
}

/** Equal as the reader sees it: the number 3 and the text "3" are the same answer. */
function same(a: Value, b: Value): boolean {
  if (a === b) return true;
  if (typeof a !== "number" && typeof b !== "number") return false;
  const number = toNumber(a);
  return number !== null && number === toNumber(b);
}

function compare(sign: "<" | "<=" | ">" | ">=", left: Value, right: Value): boolean {
  let a: number | string | null = toNumber(left);
  let b: number | string | null = toNumber(right);
  if ((a === null || b === null) && typeof left === "string" && typeof right === "string") {
    [a, b] = [left, right];
  }
  if (a === null || b === null) return false;
  if (sign === "<") return a < b;
  if (sign === "<=") return a <= b;
  return sign === ">" ? a > b : a >= b;
}
