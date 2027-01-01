// @vitest-environment jsdom
import { act } from "react";
import type { ReactElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { ReplyBodyProps } from "../src/reply.js";
// What the package ships: `pnpm build` writes it.
import { replies } from "../src/web/reply.gen.js";

const CARD = `Three nights fit.

<Card title="Hotel">
<Input label="Nights" name="nights" type="number" value={3} />
<Stat label="Total" value={nights * 100} />
</Card>

Shall I book?`;

let close: (() => void)[] = [];
beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubGlobal("matchMedia", () => ({ matches: false, addEventListener: () => {} }));
  localStorage.clear();
});
afterEach(() => {
  for (const each of close.splice(0)) act(each);
  vi.unstubAllGlobals();
});

function show(props: Partial<ReplyBodyProps>): HTMLElement {
  const page = document.body.appendChild(document.createElement("div"));
  const root = createRoot(page);
  close.push(() => {
    root.unmount();
    page.remove();
  });
  const Body = replies.Body as (props: ReplyBodyProps) => ReactElement;
  act(() =>
    root.render(
      <Body
        text={CARD}
        streaming={false}
        lang="en"
        replyKey="a"
        canAnswer
        fill={() => {}}
        {...props}
      />,
    ),
  );
  return page;
}

function enter(page: HTMLElement, value: string): void {
  const input = page.querySelector("input")!;
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

it("keeps what the reader entered, for this reply alone", () => {
  enter(show({}), "5");
  expect(show({}).textContent).toContain("500");
  expect(show({ replyKey: "b" }).textContent).toContain("300");
});

it("works where the browser keeps nothing", () => {
  vi.stubGlobal("localStorage", undefined);
  const page = show({});
  enter(page, "4");
  expect(page.textContent).toContain("400");
});

it("lets the words that just came fade in, wherever they stand in the reply", () => {
  const page = show({
    streaming: true,
    arrivals: [
      { start: 0, at: 1 },
      { start: CARD.indexOf("I book"), at: 2 },
    ],
  });
  const last = [...page.querySelectorAll("[data-arrive]")].at(-1);
  expect(last?.textContent).toBe("I book?");
});

it("puts an answer into the message box, and only where the reply can be answered", () => {
  const fill = vi.fn();
  const text = `<Choice ask label="When?" options={["Friday", "Sunday"]} />`;
  const pick = (page: HTMLElement) => {
    const friday = [...page.querySelectorAll<HTMLElement>("button, label, input")].find((each) =>
      (each.textContent || each.getAttribute("value") || "").includes("Friday"),
    )!;
    act(() => friday.click());
  };
  pick(show({ text, fill, canAnswer: false }));
  expect(fill).not.toHaveBeenCalled();
  pick(show({ text, fill, replyKey: "b" }));
  expect(fill.mock.calls.join()).toContain("Friday");
});

it("runs a command in the app's terminal when the reader says so, and not before", async () => {
  const run = { command: "gh auth login", write() {}, resize() {}, stop() {}, leave() {} };
  const terminal = {
    place: "~/site",
    note: "The home folder is read-only.",
    start: vi.fn(async () => run),
    find: vi.fn(async () => null),
  };
  const text = '<Terminal title="Sign in to GitHub" command="gh auth login" />';
  const page = show({ text, terminal });
  await act(async () => {});
  expect(page.textContent).toContain("~/site");
  expect(page.textContent).toContain("The home folder is read-only.");
  expect(terminal.find).toHaveBeenCalledOnce();
  expect(terminal.start).not.toHaveBeenCalled();
  const button = [...page.querySelectorAll("button")].find((each) => each.textContent === "Run")!;
  await act(async () => button.click());
  const [key] = terminal.find.mock.calls[0] as unknown as [string];
  expect(terminal.start).toHaveBeenCalledExactlyOnceWith(
    "gh auth login",
    { key, columns: expect.any(Number), rows: expect.any(Number) },
    expect.any(Object),
  );
});
