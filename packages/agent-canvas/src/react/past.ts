/**
 * Which of two series is the past one. The order does not tell: models write "last month, this
 * month" and "this quarter, last quarter". The figures beside a chart do, by their `from`.
 */
import { createContext } from "react";
import type { ChartNode, Node, StatNode } from "../types.js";

/** The figures of the card around a chart. */
export const CardFigures = createContext<readonly StatNode[]>([]);

export const figuresIn = (nodes: readonly Node[]): StatNode[] =>
  nodes.flatMap((node) =>
    node.type === "stat" ? [node] : node.type === "row" ? figuresIn(node.children) : [],
  );

/** The series whose every value is what a figure was before the value of the other series. */
export function pastSeries(
  { series }: Pick<ChartNode, "series">,
  figures: readonly Pick<StatNode, "value" | "from">[],
): number | undefined {
  if (series.length !== 2) return undefined;
  const isPast = (past: number) => {
    const now = series[1 - past]!.values;
    return series[past]!.values.every((before, i) =>
      figures.some(({ value, from }) => from === before && value === now[i]),
    );
  };
  return [0, 1].find(isPast);
}
