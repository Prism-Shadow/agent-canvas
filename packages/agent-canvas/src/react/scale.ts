/** The arithmetic of a chart, apart from its drawing. */
import type { ChartNode } from "../types.js";

export interface Scale {
  low: number;
  high: number;
  /** Round figures from `low` to `high`, evenly spaced. */
  ticks: number[];
}

/**
 * The range a chart shows. Bars start at zero, because their length is the figure. A line starts
 * there too unless it would then be flat at the top.
 */
export function scaleOf(node: Pick<ChartNode, "kind" | "series">): Scale {
  const values = node.series.flatMap((each) => each.values).filter((v) => v !== null);
  let low = values.length > 0 ? Math.min(...values) : 0;
  let high = values.length > 0 ? Math.max(...values) : 1;
  if (low > 0 && (node.kind === "bar" || high - low > high * 0.3)) low = 0;
  if (high < 0 && (node.kind === "bar" || high - low > -low * 0.3)) high = 0;
  if (low === high) {
    if (low === 0) high = 1;
    else [low, high] = low > 0 ? [0, high] : [low, 0];
  }
  const rough = (high - low) / 4;
  const power = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 2.5, 5, 10].map((n) => n * power).find((n) => n >= rough * 0.999)!;
  const first = Math.floor(low / step + 1e-9);
  const last = Math.ceil(high / step - 1e-9);
  const ticks = Array.from({ length: last - first + 1 }, (_, i) =>
    Number(((first + i) * step).toPrecision(12)),
  );
  return { low: ticks[0]!, high: ticks.at(-1)!, ticks };
}

/** The range of bars from zero up that carry their figures: the longest fills the plot. */
export const plainScale = (values: readonly (number | null)[]): Scale => ({
  low: 0,
  high: Math.max(0, ...values.map((value) => value ?? 0)) || 1,
  ticks: [0],
});

/** How far up a figure stands, in percent. */
export const heightOf = (value: number, { low, high }: Pick<Scale, "low" | "high">) =>
  ((value - low) / (high - low)) * 100;

/** Where point `i` of `n` stands from left to right, in percent. */
export const placeOf = (i: number, n: number, kind: "line" | "bar") =>
  kind === "bar" ? ((i + 0.5) / n) * 100 : n === 1 ? 50 : (i / (n - 1)) * 100;

/** The point nearest to a place. */
export const pointAt = (percent: number, n: number, kind: "line" | "bar") => {
  const at =
    kind === "bar" ? Math.floor((percent / 100) * n) : Math.round((percent / 100) * (n - 1));
  return Math.max(0, Math.min(n - 1, at));
};

/** The line through the known figures as an SVG path in a box of 100 by 100; a gap where one is unknown. */
export function pathOf(values: readonly (number | null)[], scale: Scale): string {
  let open = false;
  return values
    .map((value, i) => {
      if (value === null) {
        open = false;
        return "";
      }
      const at = `${placeOf(i, values.length, "line").toFixed(2)} ${(100 - heightOf(value, scale)).toFixed(2)}`;
      const command = open ? "L" : "M";
      open = true;
      return `${command}${at}`;
    })
    .join("");
}
