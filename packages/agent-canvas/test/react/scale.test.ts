/**
 * The arithmetic of a chart.
 * - Bars start at zero; a line starts there too, unless it would lie flat at the top.
 * - The longest of the bars that carry their figures fills the plot.
 * - The axis has a few round figures that hold every value.
 * - A chart of one value, of equal values or of none still has a range.
 * - The point read is the one nearest to the pointer, and never outside the chart.
 * - An unknown figure leaves a gap in the line.
 */
import { describe, expect, it } from "vitest";
import { heightOf, pathOf, plainScale, pointAt, scaleOf } from "../../src/react/scale.js";

const scale = (kind: "line" | "bar", ...values: (number | null)[]) =>
  scaleOf({ kind, series: [{ values }] });

describe("the range of a chart", () => {
  it("starts bars at zero", () => {
    expect(scale("bar", 96, 98, 100)).toMatchObject({ low: 0, high: 100 });
    expect(scale("bar", -96, -98)).toMatchObject({ high: 0 });
  });

  it("ends at the longest bar when the bars carry their figures", () => {
    expect(heightOf(2040, plainScale([1200, null, 2040]))).toBe(100);
    expect(plainScale([0, null]).high).toBeGreaterThan(0);
  });

  it("starts a line at zero only when it keeps its shape", () => {
    expect(scale("line", 10, 60, 100).low).toBe(0);
    expect(scale("line", 96, 98, 100).low).toBeGreaterThan(90);
  });

  it("holds every value between a few round figures", () => {
    for (const values of [[0.129, 0.8], [-900, 1500], [12_000, 29_800], [3, 3.0004], [7]]) {
      const { low, high, ticks } = scale("line", ...values);
      expect(low).toBeLessThanOrEqual(Math.min(...values));
      expect(high).toBeGreaterThanOrEqual(Math.max(...values));
      expect(ticks.length).toBeGreaterThan(1);
      expect(ticks.length).toBeLessThan(8);
    }
    expect(scale("bar", 310, 455).ticks).toEqual([0, 200, 400, 600]);
  });

  it("exists for equal values and for none", () => {
    for (const { low, high } of [scale("line", 0, 0), scale("line", 5, 5), scale("line", null)])
      expect(high).toBeGreaterThan(low);
  });
});

describe("the point that is read", () => {
  it("is the nearest one", () => {
    expect(pointAt(49, 3, "line")).toBe(1);
    expect(pointAt(70, 3, "bar")).toBe(2);
  });

  it("stays inside the chart", () => {
    expect(pointAt(-20, 3, "line")).toBe(0);
    expect(pointAt(130, 3, "bar")).toBe(2);
  });
});

it("breaks the line where a figure is unknown", () => {
  expect(pathOf([1, 2, null, 3, 4], scale("line", 1, 4)).match(/M/g)).toHaveLength(2);
});
