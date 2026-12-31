import { describe, expect, it } from "vitest";
import { parse, resolve, toText, type Node, type Values } from "../src/index.js";

const draw = (text: string, changed: Values = {}): Node[] => resolve(parse(text), changed).nodes;
const one = (text: string, changed: Values = {}): Node | undefined => draw(text, changed)[0];

describe("figures", () => {
  it("reads a number written as text as a number when it is a figure", () => {
    expect(one('<Stat label="Rent" value="1,200" format="usd" />')).toMatchObject({ value: 1200 });
    expect(one('<Stat label="Founded" value="2024" />')).toMatchObject({ value: "2024" });
  });

  it("writes the unit of a text into it", () => {
    const node = one('<Stat label="Time" value="3–5" unit="days" />');
    expect(node).toMatchObject({ value: "3–5 days" });
    expect(node).not.toHaveProperty("unit");
  });

  it("works out braces in a quoted text, and leaves those that name nothing", () => {
    const text = '<State n={5} /><Stat label="{n} days" value="a {b}" note="{n}{n} of {n + 1}" />';
    expect(one(text)).toMatchObject({ label: "5 days", value: "a {b}", note: "55 of 6" });
  });

  it("shows a figure that is not known as a dash, never as zero", () => {
    expect(one('<Stat label="A" value={b * 2} format="usd" />')).toMatchObject({ value: "—" });
  });

  it("ignores a format it does not know", () => {
    expect(one('<Stat label="A" value={2} format="stars" />')).not.toHaveProperty("format");
  });
});

describe("charts", () => {
  it("reads the ways a model writes a series", () => {
    for (const series of ["[1, 2]", '"[1, 2]"', "[[1, 2]]", "[{ data: [1, 2] }]"]) {
      const written = series.startsWith('"') ? series : `{${series}}`;
      expect(one(`<Chart x="Mon, Tue" series=${written} />`)).toMatchObject({
        kind: "line",
        x: ["Mon", "Tue"],
        series: [{ values: [1, 2] }],
      });
    }
  });

  it("gives every series as many values as there are points", () => {
    expect(one("<Chart x={[1, 2, 3]} series={[[1], [1, 2, 3, 4]]} />")).toMatchObject({
      series: [{ values: [1, null, null] }, { values: [1, 2, 3] }],
    });
  });

  it("becomes its title when it is past a limit or has nothing to draw", () => {
    const many = "map(range(7), x => [1, 2])";
    for (const series of [many, "[map(range(1000), x => 1), []]", '["a", "b"]', "[]"]) {
      const x = series.includes("1000") ? "x={map([0, 1], y => range(600))}" : "";
      const nodes = draw(`<Chart title="Sales" ${x} series={${series}} />`);
      expect(nodes[0]).toMatchObject(
        x === "" ? { type: "markdown", text: "**Sales**" } : { type: "chart" },
      );
    }
  });
});

describe("steps", () => {
  it("puts what stands between two steps into the one before", () => {
    expect(
      draw('<Steps>\nFirst this.\n<Step title="A">a</Step>\nNote.\n<Step title="B" /></Steps>'),
    ).toMatchObject([
      { type: "markdown", text: "First this." },
      {
        type: "steps",
        children: [{ title: "A", children: [{ text: "a" }, { text: "Note." }] }, { title: "B" }],
      },
    ]);
  });

  it("keeps the title of the list", () => {
    const text = '<Steps title="Plan"><Step title="A" /></Steps>';
    expect(one(text)).toMatchObject({ type: "steps", title: "Plan" });
    expect(toText(text)).toBe("**Plan**\n\n1. **A**");
  });

  it("gathers steps that have no list", () => {
    expect(draw('<Step title="A" />\n<Step title="B" />\nEnd')).toMatchObject([
      { type: "steps", children: [{ title: "A" }, { title: "B" }] },
      { text: "End" },
    ]);
  });
});

describe("what the reader changes", () => {
  const text = `<Slider label="Nights" name="nights" min={1} max={10} value={3} />
<State total={nights * 180} />
<Stat label="Total" value={total} />
<Callout show={nights > 5}>Long.</Callout>`;

  it("starts with what the reply says", () => {
    const { nodes, values } = resolve(parse(text));
    expect(values).toEqual({ nights: 3, total: 540 });
    expect(nodes.map(({ type }) => type)).toEqual(["slider", "stat"]);
  });

  it("hides what depends on a pick until there is one", () => {
    const ask = '<Choice name="c" options={["a", "b"]} /><Callout show={c}>You took {c}</Callout>';
    expect(draw(ask)).toHaveLength(1);
    expect(draw(ask, { c: "b" })[1]).toMatchObject({ children: [{ text: "You took b" }] });
  });

  it("works everything out again, and ids stay", () => {
    const before = draw(text);
    const { nodes, values } = resolve(parse(text), { nights: 7 });
    expect(values).toEqual({ nights: 7, total: 1260 });
    expect(nodes.map(({ type }) => type)).toEqual(["slider", "stat", "callout"]);
    expect(nodes.slice(0, 2).map(({ id }) => id)).toEqual(before.map(({ id }) => id));
  });

  it("takes from outside only what a control can hold", () => {
    expect(resolve(parse(text), { nights: 99, total: 1, other: 2 }).values).toEqual({
      nights: 10,
      total: 1800,
    });
    const choice = '<Choice name="c" options={["a", "b"]} value="a" />';
    expect(one(choice, { c: "x" })).toMatchObject({ value: null });
    expect(one(choice, { c: "b" })).toMatchObject({ value: "b" });
    expect(one('<Input name="n" type="number" />', { n: "abc" })).toMatchObject({ value: null });
  });

  it("lets two controls of one name move together", () => {
    const two = '<Slider name="n" value={3} /><Input name="n" type="number" value={9} />';
    expect(draw(two)).toMatchObject([{ value: 3 }, { value: 3 }]);
    expect(draw(two, { n: 5 })).toMatchObject([{ value: 5 }, { value: 5 }]);
  });
});

describe("questions", () => {
  it("answers by picking when asked to, or when nothing else can read the pick", () => {
    expect(one('<Choice ask name="a" options={["x"]} />')).toMatchObject({ ask: true });
    expect(one('<Choice options={["x"]} />')).toMatchObject({ ask: true });
    expect(one('<Choice name="a" options={["x"]} />')).toMatchObject({ ask: false });
  });

  it("takes the question from `ask` when it has no label", () => {
    const options = 'options={["x"]}';
    expect(one(`<Choice ask="Which one?" ${options} />`)).toMatchObject({
      ask: true,
      label: "Which one?",
    });
    expect(one(`<Choice ask="Which?" label="Which one?" ${options} />`)).toMatchObject({
      label: "Which one?",
    });
    for (const bare of ["ask", "ask={true}", 'ask="true"']) {
      expect(one(`<Choice ${bare} ${options} />`)).not.toHaveProperty("label");
    }
  });

  it("leaves the answer to the button inside a form", () => {
    expect(one('<Form><Row><Choice ask options={["x"]} /></Row></Form>')).toMatchObject({
      children: [{ children: [{ ask: false }] }],
    });
  });

  it("reads options as words or with a value and a description", () => {
    const written = '["Yes", { label: "No", value: 0, description: "Stop" }, "Yes", null]';
    expect(one(`<Choice options={${written}} />`)).toMatchObject({
      options: [
        { label: "Yes", value: "Yes" },
        { label: "No", value: 0, description: "Stop" },
      ],
    });
  });

  it("becomes its question when there is nothing to pick", () => {
    expect(draw('<Choice label="Which one?" />')).toMatchObject([{ text: "**Which one?**" }]);
  });
});
