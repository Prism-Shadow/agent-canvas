/**
 * @vitest-environment jsdom
 *
 * One reply on a page, from what the reader does to what he and the host see.
 * - Moving a control works out everything that depends on it, also after the reply was answered.
 * - Answers of a form and picks of a question reach the host as text, only from the reader's own
 *   action, and only while the reply can be answered and is complete.
 * - What the reader entered survives a reload through the host's store and later text.
 * - No tag is ever visible, whatever part of the reply has arrived.
 * - Figures side by side appear together, so none moves when the next one arrives.
 * - A slider keeps a value between two of its steps until the reader moves it.
 * - Its own words and figures are in the language of the reply.
 * - A card says where its figures come from and of when they are.
 * - A currency sign stands before a field, as it does before a figure.
 * - A link goes to the host when it wants it.
 * - A chart is read with the arrow keys and opens into a table.
 */
import { act } from "react";
import { createRoot } from "react-dom/client";
import type { Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AgentCanvas } from "../../src/react/index.js";
import type { AgentCanvasProps } from "../../src/react/index.js";
import type { Values } from "../../src/index.js";

let root: Root;
let page: HTMLElement;
beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  page = document.createElement("div");
  document.body.append(page);
  root = createRoot(page);
});
afterEach(() => {
  act(() => root.unmount());
  page.remove();
});

const draw = (props: AgentCanvasProps) => act(() => root.render(<AgentCanvas {...props} />));
const find = <E extends Element = HTMLElement>(selector: string) =>
  page.querySelector<E>(selector)!;
const button = (name: string) =>
  [...page.querySelectorAll("button")].find((each) => each.textContent?.includes(name))!;
const enter = (input: HTMLInputElement | HTMLSelectElement, value: string) =>
  act(() => {
    const proto = Object.getPrototypeOf(input) as object;
    Object.getOwnPropertyDescriptor(proto, "value")!.set!.call(input, value);
    input.dispatchEvent(
      new Event(input.tagName === "SELECT" ? "change" : "input", { bubbles: true }),
    );
  });
const click = (element: HTMLElement) => act(() => element.click());

const CALCULATOR = `<Card title="Hotel">
  <Stat label="Total" value={nights * 180} format="usd" />
  <Slider label="Nights" name="nights" min={1} max={10} value={3} />
  <Callout tone="warning" show={nights > 5}>Over budget</Callout>
</Card>`;
const FORM = `<Form title="Trip" submit="Plan it">
  <Input label="Where to" name="to" />
  <Choice label="Pace" name="pace" options={["Easy", "Full"]} />
</Form>`;
const QUESTION = `<Choice label="Which one?" name="which" ask options={["The early train", "The late train"]} />`;

describe("a control", () => {
  it("works out what depends on it", () => {
    draw({ text: CALCULATOR });
    expect(find(".ac-figure").textContent).toBe("$540");
    expect(page.textContent).not.toContain("Over budget");
    enter(find("input"), "6");
    expect(find(".ac-figure").textContent).toBe("$1,080");
    expect(page.textContent).toContain("Over budget");
  });

  it("keeps working in a reply that was answered", () => {
    draw({ text: CALCULATOR, active: false });
    enter(find("input"), "2");
    expect(find(".ac-figure").textContent).toBe("$360");
  });

  it("stays where the reader put it while more text arrives", () => {
    draw({ text: CALCULATOR, streaming: true });
    enter(find("input"), "2");
    draw({ text: `${CALCULATOR}\n\nMore text.` });
    expect(find(".ac-figure").textContent).toBe("$360");
  });
});

describe("an answer", () => {
  it("is what the form holds, once it holds something", () => {
    const onSay = vi.fn();
    draw({ text: FORM, onSay });
    expect(button("Plan it").disabled).toBe(true);
    enter(find("input"), "Kyoto");
    click(button("Plan it"));
    expect(onSay).toHaveBeenCalledOnce();
    expect(onSay.mock.calls[0]![0]).toContain("Kyoto");
  });

  it("is the option picked", () => {
    const onSay = vi.fn();
    draw({ text: QUESTION, onSay });
    expect(onSay).not.toHaveBeenCalled();
    click(button("The late train"));
    expect(onSay).toHaveBeenCalledWith("The late train");
  });

  it.each([
    ["the conversation has gone on", { active: false }],
    ["the reply is still arriving", { streaming: true }],
  ])("cannot be given when %s", (_, props) => {
    const onSay = vi.fn();
    draw({ text: `${QUESTION}\n\n${FORM}`, onSay, ...props });
    click(button("The late train"));
    expect(onSay).not.toHaveBeenCalled();
    expect(find("form input").closest(":disabled")).not.toBeNull();
  });
});

it("gets back what the reader entered from the store", () => {
  let kept: Values | undefined;
  const store = { load: () => kept, save: (values: Values) => void (kept = values) };
  draw({ text: CALCULATOR, store });
  enter(find("input"), "9");
  act(() => root.unmount());
  root = createRoot(page);
  draw({ text: CALCULATOR, store });
  expect(find(".ac-figure").textContent).toBe("$1,620");
});

it("shows no part of a tag at any length of the reply", () => {
  const text = `Before.\n\n${CALCULATOR}\n\n${FORM}\n\n${QUESTION}`;
  for (let end = 1; end < text.length; end += 3) {
    draw({ text: text.slice(0, end), streaming: true });
    expect(page.textContent).not.toMatch(/<|\/>|label=|title=/);
  }
});

it("shows figures side by side once all of them are there", () => {
  const row = `<Row>\n<Stat label="Paid in" value={120} />\n<Stat label="Interest" value={63} />\n`;
  draw({ text: row, streaming: true });
  expect(page.textContent).toBe("");
  expect(find(".ac-held")).not.toBeNull();
  draw({ text: `${row}</Row>`, streaming: true });
  expect(page.querySelectorAll(".ac-stat")).toHaveLength(2);
});

it("shows a value between two steps as it is, and moves in steps", () => {
  draw({ text: `<Slider label="Budget" name="b" min={10} max={300} step={10} value={75} />` });
  const slider = find<HTMLInputElement>("input[type=range]");
  expect(slider.value).toBe("75");
  enter(slider, "78");
  expect(slider.value).toBe("80");
  expect(find("output").textContent).toBe("80");
});

it("says where a card's figures come from", () => {
  const foot = (attributes: string, lang: string) => {
    draw({ text: `<Card ${attributes}>Text</Card>`, lang });
    return find("footer").textContent;
  };
  const both = 'source="ECB" asOf="2026-12-31"';
  expect(foot(both, "en")).toBe("Source: ECB, as of 2026-12-31");
  expect(foot('asOf="2026-12-31"', "en")).toBe("As of 2026-12-31");
  expect(foot(both, "zh")).toBe("来源：ECB，截至 2026-12-31");
});

it("speaks the language of the reply, unless it is told another", () => {
  const text = `三家门店里，南门涨得最快。\n\n<Stat label="南门" value={15.4} from={13.2} unit="万" />`;
  draw({ text });
  expect(find(".ac-stat").textContent).toContain("之前 13.2 万");
  draw({ text, lang: "en" });
  expect(find(".ac-stat").textContent).toContain("from 13.2 万");
  draw({ text: `<Stat label="South" value={15.4} from={13.2} />` });
  expect(find(".ac-stat").textContent).toContain("from 13.2");
});

it("puts a currency sign before the field", () => {
  draw({ text: `<Input label="Bill" name="bill" type="number" value={120} unit="$" />` });
  expect(find("input").previousElementSibling!.textContent).toBe("$");
  expect(find("input").nextElementSibling).toBeNull();
});

it("hands a link to a host that wants it", () => {
  const onLink = vi.fn();
  draw({ text: "[Guide](https://example.com/guide)", onLink });
  click(find("a"));
  expect(onLink).toHaveBeenCalledWith("https://example.com/guide");
});

describe("a chart", () => {
  const CHART = `<Chart kind="line" title="Tickets" unit="h" x={["Jul", "Aug"]} series={[{name: "Hours", values: [5.1, 4.8]}]} />`;
  const press = (key: string) =>
    act(() => {
      find(".ac-area").dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true }));
    });

  it("says each point to the arrow keys", () => {
    draw({ text: CHART });
    press("ArrowRight");
    expect(find(".ac-area").getAttribute("aria-valuetext")).toMatch(/^Jul: 5\.1/);
    press("End");
    expect(find(".ac-area").getAttribute("aria-valuetext")).toMatch(/^Aug: 4\.8/);
    press("ArrowRight");
    expect(find(".ac-area").getAttribute("aria-valuetext")).toMatch(/^Aug/);
  });

  it("opens into a table with every figure", () => {
    draw({ text: CHART });
    click(button("Table"));
    expect([...page.querySelectorAll("td")].map((cell) => cell.textContent)).toEqual([
      "Jul",
      expect.stringContaining("5.1"),
      "Aug",
      expect.stringContaining("4.8"),
    ]);
  });
});
