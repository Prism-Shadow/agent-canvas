import { describe, expect, it } from "vitest";
import { check, parse, resolve, type Value } from "../src/index.js";

/** What an expression comes to, with a few names around it. */
function value(expression: string): Value {
  const text = `<State a={2} b={"text"} list={[3, 1, 2]} none={null} out={${expression}} />`;
  return resolve(parse(text)).values.out ?? null;
}

describe("expressions", () => {
  it.each<[string, Value]>([
    ["1 + 2 * 3", 7],
    ["(1 + 2) * -a", -6],
    ["7 % 4 / 2", 1.5],
    ["10 - 3 - 2", 5],
    ["a > 1 && a <= 2", true],
    ["!a || a != 3", true],
    ["a === 2 ? 'two' : \"other\"", "two"],
    ["a == '2'", true],
    ["'5' + 1", 6],
    ["b + ' ' + a", "text 2"],
    ["[a, [1], { x: a }]", [2, [1], { x: 2 }]],
    ["`${a * 2} of ${b}`", "4 of text"],
    ["{ x={[a]}, y: 1 }", { x: [2], y: 1 }],
    ["round(1.005, 2)", 1.01],
    ["Math.round(2.5)", 3],
    ["min(list, 0) + max(1, 9) + abs(-1) + pow(2, 3)", 18],
    ["range(3)", [0, 1, 2]],
    ["range(1, 4)", [1, 2, 3, 4]],
    ["range(0, 1, 0.25)", [0, 0.25, 0.5, 0.75, 1]],
    ["range(5, 2)", [5, 4, 3, 2]],
    ["range(0, 25, 10)", [0, 10, 20]],
    ["range(0)", []],
    ["map(list, x => x * a)", [6, 2, 4]],
    ["map(list, (x, i) => i)", [0, 1, 2]],
    ["map([1, 2], x => map([10], y => x + y))", [[11], [12]]],
  ])("%s", (expression, expected) => {
    expect(value(expression)).toEqual(expected);
  });

  it("keeps a figure that is not known unknown", () => {
    expect(value("none + 1")).toBeNull();
    expect(value("1 / 0")).toBeNull();
    expect(value("missing * 2")).toBeNull();
  });

  it.each([
    "constructor",
    "__proto__",
    "toString",
    "list.length",
    "list[0]",
    "b.constructor.constructor('return 1')()",
    "Math.constructor",
    "map.constructor",
    "eval('1')",
    "a = 3",
    "new Date()",
    "filter(list, x => x)",
  ])("has nothing behind %s and says so", (expression) => {
    expect(value(expression)).toBeNull();
    expect(check(`<State a={1} b={"t"} list={[1]} out={${expression}} />`)).not.toEqual([]);
  });

  it("takes a name of the prototype for a name like any other", () => {
    const { values } = resolve(parse("<State __proto__={1} constructor={__proto__ + 1} />"));
    expect(Object.entries(values)).toEqual([
      ["__proto__", 1],
      ["constructor", 2],
    ]);
    expect(Object.getPrototypeOf(values)).toBe(Object.prototype);
  });

  it("gives up on what takes too long, and only on that", () => {
    const many = "map(range(1000), x => map(range(1000), y => x * y))";
    const text = `<State a={${many}} b={1 + 1} c={range(1001)} /><Stat label="A" value={max(a)} />`;
    const { values, nodes } = resolve(parse(text));
    expect(values).toEqual({ a: null, b: 2, c: null });
    expect(nodes).toMatchObject([{ type: "stat", value: "—" }]);
  });

  it("does not let values grow by holding each other", () => {
    const names = Array.from({ length: 60 }, (_, i) => `n${i + 1}={[n${i}, n${i}, n${i}, n${i}]}`);
    const { values } = resolve(parse(`<State n0={[1]} ${names.join(" ")} />`));
    expect(JSON.stringify(values).length).toBeLessThan(500_000);
  });

  it("ends a circle of names", () => {
    const { values } = resolve(parse("<State a={b + 1} b={a + 1} c={3} />"));
    expect(values).toEqual({ a: null, b: null, c: 3 });
  });
});
