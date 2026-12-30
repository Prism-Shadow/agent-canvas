/**
 * Which of two series is the past one.
 * - The figures of the card tell, by the value each had before; the order of the series does not.
 * - Two series that are not the same thing before and now have no past one.
 */
import { expect, it } from "vitest";
import { pastSeries } from "../../src/react/past.js";

const chart = (...series: number[][]) => ({ series: series.map((values) => ({ values })) });
const figures = [{ value: 18.6, from: 17.9 }, { value: 22.1, from: 23.8 }, { value: "On track" }];

it("is the one the figures had before, in either order", () => {
  expect(pastSeries(chart([17.9, 23.8], [18.6, 22.1]), figures)).toBe(0);
  expect(pastSeries(chart([18.6, 22.1], [17.9, 23.8]), figures)).toBe(1);
});

it("is none for two things side by side", () => {
  expect(pastSeries(chart([17.9, 23.8], [18.6, 21]), figures)).toBeUndefined();
  expect(pastSeries(chart([17.9, 23.8]), figures)).toBeUndefined();
  expect(pastSeries(chart([17.9, 23.8], [18.6, 22.1]), [])).toBeUndefined();
});
