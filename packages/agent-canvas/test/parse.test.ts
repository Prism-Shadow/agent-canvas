import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parse, resolve, type Node, type Values } from "../src/index.js";

const reply = (name: string): string =>
  readFileSync(new URL(`./replies/${name}.md`, import.meta.url), "utf8");
const REPLIES = ["savings", "trip-zh", "broken"].map((name) => ({ name, text: reply(name) }));

const draw = (text: string, changed: Values = {}, streaming = false): Node[] =>
  resolve(parse(text, { streaming }), changed).nodes;

const childrenOf = (node: Node): readonly Node[] =>
  node.type === "steps"
    ? node.children.flatMap((step) => step.children)
    : "children" in node
      ? node.children
      : [];

const everyNode = (nodes: readonly Node[]): Node[] =>
  nodes.flatMap((node) => [node, ...everyNode(childrenOf(node))]);

const markdownOf = (nodes: readonly Node[]): string =>
  everyNode(nodes)
    .map((node) => (node.type === "markdown" ? node.text : ""))
    .join("\n");

describe("a reply that is still arriving", () => {
  it.each(REPLIES)("$name: never shows a part of a tag", ({ text }) => {
    for (let end = 0; end <= text.length; end++) {
      const shown = markdownOf(draw(text.slice(0, end), {}, true)).replace(/```[^]*?(```|$)/g, "");
      expect(shown).not.toMatch(/<\/?[A-Z]|\/>|^<$/m);
    }
  });

  it.each(REPLIES)("$name: a block keeps its id and its kind once it is there", ({ text }) => {
    const seen = new Map<string, string>();
    for (let end = 0; end <= text.length; end++) {
      const ids = new Set<string>();
      for (const node of everyNode(draw(text.slice(0, end), {}, true))) {
        expect(ids.has(node.id)).toBe(false);
        ids.add(node.id);
        const kind = node.type === "pending" ? node.block.toLowerCase() : node.type;
        if (node.type !== "pending") expect(seen.get(node.id) ?? kind).toBe(kind);
        if (node.type !== "pending") seen.set(node.id, kind);
      }
    }
  });

  it("holds the place of a block until its tag is complete", () => {
    const tag = '<Stat label="Total" value={3} />';
    expect(draw(`Sum:\n\n${tag.slice(0, 5)}`, {}, true)).toHaveLength(1);
    for (let end = 6; end < tag.length; end++) {
      const last = draw(`Sum:\n\n${tag.slice(0, end)}`, {}, true).at(-1);
      expect(last).toMatchObject({ type: "pending", block: "Stat", id: "1", open: true });
    }
    expect(draw(`Sum:\n\n${tag}`, {}, true).at(-1)).toMatchObject({ type: "stat", open: false });
  });

  it("gives the title of a block that is still arriving as soon as it is whole", () => {
    const text = '<Chart kind="bar" title="Sales" x={["a"]} series={[[1]]} />';
    const titles = [24, 31, 40, 55].map((end) => draw(text.slice(0, end), {}, true)[0]);
    expect(titles).toEqual([
      { type: "pending", id: "0", open: true, block: "Chart" },
      ...Array.from({ length: 3 }, () => ({
        type: "pending",
        id: "0",
        open: true,
        block: "Chart",
        title: "Sales",
      })),
    ]);
  });

  it("holds the place of a block that needs a name declared further down", () => {
    const chart = "<Chart x={range(1, 3)} series={[map(range(1, 3), x => x * n)]} />";
    const callout = "<Callout show={n > 5}>Much</Callout>";
    const text = `${chart}\n${callout}\n<Stat label="A" value={n} />\n<Slider name="n" value={3} />`;
    const before = text.slice(0, -12);
    expect(draw(before, {}, true)).toMatchObject([
      { type: "pending", block: "Chart", id: "0" },
      { type: "stat", value: "—" },
      { type: "pending", block: "Slider" },
    ]);
    expect(draw(text, {}, true).map(({ type }) => type)).toEqual(["chart", "stat", "slider"]);
    expect(draw(before)[0]).toMatchObject({ type: "callout" });
  });

  it("shows prose at once and marks what is still open", () => {
    expect(draw('<Card title="A">\nSome te', {}, true)).toMatchObject([
      { type: "card", open: true, children: [{ type: "markdown", text: "Some te", open: true }] },
    ]);
  });
});

describe("text and blocks", () => {
  it("opens a block where a line starts and leaves everything else to Markdown", () => {
    const text = "Use `<Card>` or a < b.\n\n```\n<Card>\n```\n\n<div>raw</div>\n<YourName>\n";
    expect(draw(text)).toMatchObject([{ type: "markdown", text: text.trimEnd() }]);
  });

  it("takes the indentation of a block off its text, so that a list stays a list", () => {
    const [card] = draw('<Card title="A">\n    - one\n      - two\n    - three\n</Card>');
    expect(card).toMatchObject({ children: [{ text: "- one\n  - two\n- three" }] });
  });

  it("keeps code in a block as it is", () => {
    const [card] = draw(
      "<Card>\n  Run `<Stat {x}>`.\n\n  ```js\n  if (a) { <Row> }\n  ```\n</Card>",
    );
    expect(card).toMatchObject({
      children: [{ text: "Run `<Stat {x}>`.\n\n```js\nif (a) { <Row> }\n```" }],
    });
  });

  it("works out expressions in the text of a block, but not on the page or in LaTeX", () => {
    const [prose, card] = draw("a {1 + 1}\n<Card>b {1 + 1} and $x_{1} = \\frac{a}{b}$</Card>");
    expect(prose).toMatchObject({ text: "a {1 + 1}" });
    expect(card).toMatchObject({ children: [{ text: "b 2 and $x_{1} = \\frac{a}{b}$" }] });
  });

  it("goes on with text and blocks after a block on the same line", () => {
    expect(draw("<Card>a</Card> <Card>b</Card> then")).toMatchObject([
      { type: "card" },
      { type: "card" },
      { type: "markdown", text: "then" },
    ]);
  });
});

describe("a mistake costs only its own place", () => {
  it("ends a text without its closing quote at the end of the tag", () => {
    expect(draw('<Card title="Budget>\nText\n</Card>\n\nAfter')).toMatchObject([
      { type: "card", title: "Budget", children: [{ text: "Text" }] },
      { text: "After" },
    ]);
  });

  it("reads curly quotes as quotes", () => {
    expect(draw("<Stat label=“Food” value={“much”} />")).toMatchObject([
      { label: "Food", value: "much" },
    ]);
  });

  it("closes a bracket that was left open", () => {
    expect(draw('<Chart x={["a", "b"} series={[{ values: [1, 2 }]} />\n\nAfter')).toMatchObject([
      { type: "chart", x: ["a", "b"], series: [{ values: [1, 2] }] },
      { text: "After" },
    ]);
  });

  it("ends a brace that nothing closes with its line", () => {
    expect(draw('<Card title={"A" + [>\nInside</Card>\n\nAfter').at(-1)).toMatchObject({
      text: "After",
    });
  });

  it("closes a block with its parent, or at the end", () => {
    expect(draw("<Card><Callout>a</Card>\nb")).toMatchObject([
      { type: "card", children: [{ type: "callout" }] },
      { text: "b" },
    ]);
    expect(draw("<Card>a\n\nb")).toMatchObject([{ type: "card", open: false }]);
  });

  it("does not put into a figure what follows it, when its slash is missing", () => {
    expect(
      draw('<Stat label="A" value={1}>\n<Stat label="B" value={2}></Stat>\nText'),
    ).toMatchObject([{ type: "stat" }, { type: "stat" }, { text: "Text" }]);
  });

  it("leaves out a tag nobody knows and keeps what is in it", () => {
    expect(draw('<Panel title="A">\nHello\n<Card>b</Card>\n</Panel>')).toMatchObject([
      { text: "Hello" },
      { type: "card" },
    ]);
  });

  it("shows an expression it cannot read as it was written", () => {
    expect(draw("<Card>a {b +} c</Card>")).toMatchObject([{ children: [{ text: "a {b +} c" }] }]);
  });
});

describe("limits", () => {
  it("reads blocks 32 levels deep and keeps the text of what is deeper", () => {
    const depth = 100;
    const nodes = everyNode(draw(`${"<Card>".repeat(depth)}core${"</Card>".repeat(depth)}\n\nend`));
    expect(nodes.filter(({ type }) => type === "card")).toHaveLength(32);
    expect(markdownOf(nodes)).toMatch(/core[^]*end/);
  });

  it("reads what comes after 200 kB as text without its tags", () => {
    const text = `${"a".repeat(200_000)}\n<Card title="x">inside</Card>`;
    const [node, ...more] = draw(text);
    expect(more).toEqual([]);
    expect(node).toMatchObject({ type: "markdown" });
    expect(markdownOf([node!]).endsWith("inside")).toBe(true);
  });

  it.each([
    ["open braces", "<Card>" + "{".repeat(100_000)],
    ["open tags", "<Card ".repeat(30_000)],
    ["attributes without an end", `<Card ${'a="b" '.repeat(30_000)}`],
    ["quotes without an end", '<Card a="'.repeat(20_000)],
    ["brackets", `<Chart x={${"[".repeat(100_000)}} />`],
    ["a long sum", `<Stat label="a" value={${"1+".repeat(60_000)}1} />`],
    ["ticks", `<Card>${"` `` ".repeat(30_000)}`],
    ["unknown tags", '<Foo a="b">\n'.repeat(15_000)],
    ["closing tags", "<Card>" + "</Row>".repeat(30_000)],
  ])("reads %s in a moment", (_, text) => {
    const start = performance.now();
    draw(text);
    draw(text, {}, true);
    expect(performance.now() - start).toBeLessThan(3000);
  });
});

describe("the cost of reading again", () => {
  it("reads a long reply that arrives in small pieces in less time than a reader notices", () => {
    const text = REPLIES.slice(0, 2).map((each) => each.text);
    const long = Array.from({ length: 8 }, () => text.join("\n\n")).join("\n\n");
    const start = performance.now();
    let pieces = 0;
    for (let end = 0; end < long.length; end += 16) {
      draw(long.slice(0, end), {}, true);
      pieces++;
    }
    const each = (performance.now() - start) / pieces;
    console.log(`${long.length} characters in ${pieces} pieces: ${each.toFixed(2)} ms a piece`);
    expect(each).toBeLessThan(16);
  });
});
