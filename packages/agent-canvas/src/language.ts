/** The blocks of the language and what each takes. The one list that the reader and `check` go by. */

const FIGURE = ["format", "unit"] as const;

/** The attributes of each block; `show` is on all of them, and a State takes any name. */
export const ATTRIBUTES = {
  Card: ["title", "subtitle", "source", "asOf"],
  Row: [],
  Stat: ["label", "value", "from", "better", "note", ...FIGURE],
  Chart: ["kind", "title", "x", "series", "xLabel", ...FIGURE],
  Steps: ["title"],
  Step: ["title", "time"],
  Callout: ["tone", "title"],
  Details: ["title"],
  Slider: ["label", "name", "min", "max", "step", "value", ...FIGURE],
  Input: ["label", "name", "type", "value", "placeholder", "unit"],
  Choice: ["label", "name", "options", "value", "multiple", "ask"],
  Form: ["title", "submit"],
  Terminal: ["title", "command"],
  State: [],
} as const satisfies Record<string, readonly string[]>;

export type BlockName = keyof typeof ATTRIBUTES;

export const BLOCK_NAMES = Object.keys(ATTRIBUTES) as BlockName[];

const NAMES: ReadonlySet<string> = new Set(BLOCK_NAMES);
export const isBlockName = (name: string): name is BlockName => NAMES.has(name);

/** Blocks that hold nothing: they end with their tag, whether or not its slash was written. */
const EMPTY: ReadonlySet<string> = new Set([
  "Stat",
  "Chart",
  "Slider",
  "Input",
  "Choice",
  "State",
  "Terminal",
]);
export const holdsNothing = (name: string): boolean => EMPTY.has(name);

/** A command has braces, dollars and backslashes of its own: its text is taken as it stands. */
export const isVerbatim = (attribute: string): boolean => attribute === "command";

/** The closest of `names` to a misspelt one, or undefined when none is close. */
export function closest(name: string, names: readonly string[]): string | undefined {
  let best: string | undefined;
  let least = Math.max(1, Math.floor(name.length / 2.5)) + 1;
  for (const each of names) {
    const d = distance(name.toLowerCase(), each.toLowerCase());
    if (d < least) [best, least] = [each, d];
  }
  return best;
}

function distance(a: string, b: string): number {
  if (Math.abs(a.length - b.length) > 3) return Number.POSITIVE_INFINITY;
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) {
      const swap = row[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1);
      next.push(Math.min(row[j]! + 1, next[j - 1]! + 1, swap));
    }
    row = next;
  }
  return row[b.length]!;
}
