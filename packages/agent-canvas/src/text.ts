/** A reply as Markdown without tags: for a terminal, a chat app, copy, reading aloud, a preview. */
import { formatFigure, splitUnit, UNKNOWN } from "./figure.js";
import { toText as textOf } from "./evaluate.js";
import { showHidden } from "./hidden.js";
import { parse, type Tree } from "./parse.js";
import { resolveTree } from "./resolve.js";
import { langOf, Script } from "./script.js";
import type {
  ChartNode,
  ChoiceNode,
  Figure,
  FormNode,
  InputNode,
  Node,
  SliderNode,
  StatNode,
  StepNode,
  TextOptions,
  Value,
} from "./types.js";

/** Rows of a chart's table; of a longer one evenly spaced rows are shown. */
const MAX_ROWS = 24;

const WORDS = {
  en: {
    colon: ": ",
    comma: ", ",
    was: (text: string) => `was ${text}`,
    note: (text: string) => ` (${text})`,
    source: "Source: ",
    value: "Value",
    rows: (shown: number, all: number) => `${shown} of ${all} rows`,
    tone: { info: "Note", success: "Good", warning: "Warning", danger: "Important" },
    pickOne: "Reply with one of these, or in your own words.",
    pickMany: "Reply with any of these, or in your own words.",
    fill: "Reply with one line for each.",
  },
  zh: {
    colon: "：",
    comma: "，",
    was: (text: string) => `之前 ${text}`,
    note: (text: string) => `（${text}）`,
    source: "来源：",
    value: "数值",
    rows: (shown: number, all: number) => `共 ${all} 行，显示 ${shown} 行`,
    tone: { info: "说明", success: "好消息", warning: "注意", danger: "重要" },
    pickOne: "回复其中一项，或直接写出你的答案。",
    pickMany: "可多选；回复选项，或直接写出你的答案。",
    fill: "请逐行回答。",
  },
} as const;

const wordsFor = (lang: string): (typeof WORDS)["en" | "zh"] =>
  /^zh\b/i.test(lang) ? WORDS.zh : WORDS.en;

/** The reply as Markdown without tags. Space around it is left out; prose is not changed. */
export function toText(source: string, options: TextOptions = {}): string {
  return textUpTo(parse(source) as Tree, options, true);
}

/** The same for a reply that is printed while it arrives; each call gives what can be printed now. */
export function createTextStream(options: TextOptions = {}): {
  push(delta: string): string;
  end(): string;
} {
  let source = "";
  let sent = 0;
  const next = (text: string): string => {
    const added = text.slice(sent);
    sent = Math.max(sent, text.length);
    return added;
  };
  return {
    push(delta) {
      source += delta;
      return next(textUpTo(parse(source, { streaming: true }) as Tree, options, false));
    },
    end: () => next(toText(source, options)),
  };
}

function textUpTo(tree: Tree, options: TextOptions, complete: boolean): string {
  const { nodes, settled } = resolveTree(tree, {});
  let end = nodes.length;
  if (!complete) {
    // An open block may still change, and so may one that uses a name declared further on.
    const open = nodes.findIndex((node) => node.open && node.type !== "markdown");
    end = Math.min(settled, open < 0 ? nodes.length : open);
  }
  return new Writer(options.lang).reply(nodes.slice(0, end)).trim();
}

/** What the reader says by sending a form: one line for each answer; "" while there is none. */
export function formAnswer(form: FormNode, lang: string = langOf(form)): string {
  const words = wordsFor(lang);
  const lines: string[] = [];
  const visit = (nodes: readonly Node[]): void => {
    for (const node of nodes) {
      if (isControl(node)) {
        const answer = answerOf(node, lang);
        const label = oneLine(node.label ?? "").replace(/[:：]\s*$/, "");
        // A question ends in its own mark.
        const colon = label.endsWith("?") ? " " : label.endsWith("？") ? "" : words.colon;
        if (answer !== "") lines.push(label === "" ? answer : `${label}${colon}${answer}`);
      } else if (node.type === "steps") node.children.forEach((step) => visit(step.children));
      else if ("children" in node) visit(node.children);
    }
  };
  visit(form.children);
  return lines.join("\n");
}

type ControlNode = SliderNode | InputNode | ChoiceNode;

const isControl = (node: Node): node is ControlNode =>
  node.type === "slider" || node.type === "input" || node.type === "choice";

function answerOf(node: ControlNode, lang: string): string {
  if (node.type === "slider") return formatFigure(node.value, node, lang);
  if (node.type === "input") {
    if (node.value === null) return "";
    const { unit } = node;
    return typeof node.value === "number"
      ? formatFigure(node.value, unit === undefined ? {} : { unit }, lang)
      : oneLine(node.value);
  }
  const picked: readonly Value[] = Array.isArray(node.value) ? node.value : [node.value];
  return node.options
    .filter(({ value }) => picked.includes(value))
    .map(({ label }) => oneLine(label))
    .join(wordsFor(lang).comma);
}

const oneLine = (text: string): string => text.replace(/\s+/g, " ").trim();

const bold = (text: string | undefined): string =>
  text === undefined || text === "" ? "" : `**${text}**`;

/** A code block that nothing in `text` can end. */
export function code(text: string, language = ""): string {
  if (text === "") return "";
  const ticks = Math.max(2, ...(text.match(/`+/g) ?? []).map((run) => run.length)) + 1;
  const fence = "`".repeat(ticks);
  return `${fence}${language}\n${text}\n${fence}`;
}

const paragraphs = (...parts: readonly string[]): string =>
  parts.filter((part) => part !== "").join("\n\n");

class Writer {
  private lang = "en";
  private words: (typeof WORDS)["en" | "zh"] = WORDS.en;

  constructor(private readonly given: string | undefined) {}

  /**
   * Each block is written in the language of the reply up to there. What was printed of a reply that
   * still arrives thus never changes.
   */
  reply(nodes: readonly Node[]): string {
    const script = new Script();
    return this.blocks(nodes, false, (node) => {
      this.lang = this.given ?? script.read(node).lang;
      this.words = wordsFor(this.lang);
    });
  }

  /** Blocks with a blank line between them; list items that follow each other are one list. */
  private blocks(nodes: readonly Node[], inForm: boolean, before?: (node: Node) => void): string {
    let out = "";
    let wasItem = false;
    for (const node of nodes) {
      before?.(node);
      const text = this.block(node, inForm);
      if (text.trim() === "") continue;
      const isItem = node.type !== "markdown" && /^- [^\n]*$/.test(text);
      if (out !== "") out += wasItem && isItem ? "\n" : "\n\n";
      out += text;
      wasItem = isItem;
    }
    return out;
  }

  private block(node: Node, inForm: boolean): string {
    switch (node.type) {
      case "markdown":
        return node.text;
      case "pending":
        return "";
      case "card": {
        const { title, subtitle = "", source, asOf, children } = node;
        const from = [source === undefined ? "" : `${this.words.source}${source}`, asOf ?? ""];
        return paragraphs(
          bold(title),
          subtitle,
          this.blocks(children, inForm),
          from.filter((part) => part !== "").join(this.words.comma),
        );
      }
      case "row":
        return this.blocks(node.children, inForm);
      case "stat":
        return this.stat(node);
      case "chart":
        return this.chart(node);
      case "steps":
        return paragraphs(
          bold(node.title),
          node.children
            .map((step, i) => this.step(step, `${i + 1}. `, inForm))
            .filter((text) => text !== "")
            .join("\n"),
        );
      case "callout": {
        const { tone, title } = node;
        const head = this.words.tone[tone] + (title === undefined ? "" : this.words.colon + title);
        return paragraphs(bold(head), this.blocks(node.children, inForm))
          .split("\n")
          .map((line) => `> ${line}`.trimEnd())
          .join("\n");
      }
      case "details":
        return paragraphs(bold(node.title), this.blocks(node.children, inForm));
      case "form":
        return paragraphs(bold(node.title), this.blocks(node.children, true), this.words.fill);
      case "slider": {
        // The unit once, at the end: "1–12 visits".
        const { unit, ...plain } = node;
        const [sign] = splitUnit(unit);
        const min = this.figure(node.min, { ...plain, ...(sign !== "" && { unit: sign }) });
        const range = `${min}–${this.figure(node.max, node)}`;
        return this.line(node.label, this.figure(node.value, node) + this.words.note(range));
      }
      case "input": {
        const answer = answerOf(node, this.lang);
        const { placeholder } = node;
        const hint = placeholder === undefined ? "" : this.words.note(placeholder);
        return this.line(node.label, answer === "" ? `____${hint}` : answer);
      }
      case "choice":
        return this.choice(node, inForm);
      case "terminal":
        return paragraphs(bold(node.title), code(showHidden(node.command), "sh"));
    }
  }

  private figure(value: number, figure: Figure): string {
    return formatFigure(value, figure, this.lang);
  }

  private line(label: string | undefined, text: string): string {
    return `- ${label === undefined || label === "" ? "" : bold(label) + this.words.colon}${text}`;
  }

  private stat({ label, value, from, note, format, unit }: StatNode): string {
    const figure: Figure = { ...(format && { format }), ...(unit && { unit }) };
    const written = (part: number | string): string =>
      typeof part === "number" ? this.figure(part, figure) : part;
    const notes: string[] = [];
    if (from !== undefined) notes.push(this.words.was(written(from)));
    if (typeof from === "number" && typeof value === "number") {
      const change = Number((value - from).toPrecision(12));
      const sign = change > 0 ? "+" : "";
      notes.push(sign + this.figure(change, figure));
    }
    if (note !== undefined) notes.push(note);
    const after = notes.length === 0 ? "" : this.words.note(notes.join(this.words.comma));
    return this.line(label, written(value) + after);
  }

  private step({ title, time, children }: StepNode, marker: string, inForm: boolean): string {
    const head = bold([time, title].filter((part) => part !== undefined).join(" · "));
    const body = this.blocks(children, inForm);
    const indent = " ".repeat(marker.length);
    const inside = body.replace(/\n(?=[^\n])/g, `\n${indent}`);
    if (head === "") return inside === "" ? "" : marker + inside;
    return marker + head + (inside === "" ? "" : `\n${indent}${inside}`);
  }

  private chart({ title, x, series, xLabel, ...figure }: ChartNode): string {
    const count = Math.min(x.length, MAX_ROWS);
    const rows = Array.from({ length: count }, (_, i) =>
      count === x.length ? i : Math.round((i * (x.length - 1)) / (count - 1)),
    );
    const row = (cells: readonly string[]): string =>
      `| ${cells.map((cell) => oneLine(cell).replaceAll("|", "\\|")).join(" | ")} |`;
    const table = [
      row([xLabel ?? "", ...series.map(({ name }) => name ?? this.words.value)]),
      row(["---", ...series.map(() => "---:")]),
      ...rows.map((i) =>
        row([
          // Years and numbers of days are names here, not amounts.
          textOf(x[i]),
          ...series.map(({ values }) => {
            const value = values[i] ?? null;
            return value === null ? UNKNOWN : this.figure(value, figure);
          }),
        ]),
      ),
    ].join("\n");
    const left = count < x.length ? this.words.rows(count, x.length) : "";
    return paragraphs(bold(title), table, left);
  }

  private choice(node: ChoiceNode, inForm: boolean): string {
    const { label, options, multiple, ask } = node;
    if (!ask) {
      const answer = answerOf(node, this.lang);
      const all = options.map((option) => option.label).join(" / ");
      if (!inForm && answer === "") return this.line(label, all);
      return this.line(label, (answer === "" ? "____" : answer) + this.words.note(all));
    }
    const list = options.map(({ label: name, description }, i) => {
      const after = description === undefined ? "" : this.words.colon + description;
      return `${i + 1}. ${name}${after}`;
    });
    const how = multiple ? this.words.pickMany : this.words.pickOne;
    return paragraphs(bold(label), list.join("\n"), how);
  }
}
