/**
 * Turns a parsed reply into what is drawn: every expression worked out for what the reader changed,
 * every value checked, defaults filled in. A block that lacks what it needs becomes text.
 */
import { Evaluator, toNumber, toText } from "./evaluate.js";
import type { Expression } from "./expression.js";
import { UNKNOWN, withUnit } from "./figure.js";
import type { Block, Item, Pending, Text, Tree } from "./parse.js";
import type {
  ChartNode,
  ChoiceNode,
  Doc,
  InputNode,
  Node,
  Option,
  PendingNode,
  Series,
  SliderNode,
  StatNode,
  StepNode,
  StepsNode,
  Value,
  Values,
} from "./types.js";
import { AttributeValues, type Report } from "./values.js";

const MAX_POINTS = 1000;
const MAX_SERIES = 6;

const TONES = {
  info: "info",
  note: "info",
  success: "success",
  warning: "warning",
  danger: "danger",
  error: "danger",
} as const;
const KINDS = {
  line: "line",
  area: "line",
  bar: "bar",
  column: "bar",
  pie: "bar",
  donut: "bar",
} as const;
const BETTER = { up: "up", higher: "up", down: "down", lower: "down" } as const;
const INPUTS = { text: "text", number: "number", date: "date", time: "time" } as const;

type ControlNode = SliderNode | InputNode | ChoiceNode;

/** Every expression worked out for what the reader changed so far, and the value of every name. */
export function resolve(doc: Doc, changed: Values = {}): { nodes: Node[]; values: Values } {
  const { nodes, values } = resolveTree(doc as Tree, changed);
  return { nodes, values };
}

export interface Resolved {
  nodes: Node[];
  values: Values;
  /** The index in `nodes` of the first one that uses a name nothing declares, or their number. */
  settled: number;
}

export function resolveTree(tree: Tree, changed: Values, report: Report = () => {}): Resolved {
  return new Resolver(tree, changed, report).all();
}

/** Where a name gets its value: the control it belongs to, or the expression of a State. */
interface Declaration {
  block: Block;
  expression: Expression | null;
}

class Resolver {
  private readonly declared = new Map<string, Declaration>();
  private readonly controls = new Map<Block, ControlNode | null>();
  private readonly known = new Map<string, { value: Value; waits: boolean }>();
  private readonly working = new Set<string>();
  /** A name that nothing declares was read. */
  private waits = false;
  private readonly evaluator = new Evaluator((name) => this.lookup(name));

  constructor(
    private readonly tree: Tree,
    private readonly changed: Values,
    private readonly report: Report,
  ) {
    this.declare(tree.nodes, false);
  }

  all(): Resolved {
    let settled: number | undefined;
    const nodes: Node[] = [];
    for (const item of this.tree.nodes) {
      this.waits = false;
      const before = nodes.length;
      this.add(nodes, item);
      if (this.waits) settled ??= Math.max(0, Math.min(before, nodes.length - 1));
    }
    const names = [...this.declared.keys()].filter((name) => !name.startsWith("#"));
    const values = Object.fromEntries(names.map((name) => [name, this.lookup(name) ?? null]));
    return { nodes, values, settled: settled ?? nodes.length };
  }

  // ---------------------------------------------------------------- names

  private readonly inForm = new Set<Block>();

  private declare(items: readonly Item[], inForm: boolean): void {
    for (const item of items) {
      if (item.type !== "block") continue;
      if (inForm) this.inForm.add(item);
      if (item.name === "State") {
        for (const [name, expression] of item.attributes) {
          if (name !== "show") this.declareName(name, { block: item, expression });
        }
      } else if (item.name === "Slider" || item.name === "Input" || item.name === "Choice") {
        this.declareName(nameOf(item), { block: item, expression: null });
      }
      this.declare(item.children, inForm || item.name === "Form");
    }
  }

  private declareName(name: string, declaration: Declaration): void {
    if (!this.declared.has(name)) this.declared.set(name, declaration);
  }

  private lookup(name: string): Value | undefined {
    const declaration = this.declared.get(name);
    if (declaration === undefined) {
      this.waits = true;
      return undefined;
    }
    let found = this.known.get(name);
    if (found === undefined) {
      const { block, expression } = declaration;
      if (this.working.has(name)) {
        this.report(block, `\`${name}\` depends on itself`);
        return null;
      }
      this.working.add(name);
      const outer = this.waits;
      this.waits = false;
      let value: Value;
      if (expression === null) value = this.control(block)?.value ?? null;
      else {
        const result = this.evaluator.run(expression);
        value = result.value;
        if (result.problem !== undefined) this.report(block, `in \`${name}\`, ${result.problem}`);
      }
      found = { value, waits: this.waits };
      this.waits = outer;
      this.working.delete(name);
      this.known.set(name, found);
    }
    this.waits ||= found.waits;
    return found.value;
  }

  /** What a control holds: what the reader entered, or what the reply starts it with. */
  private current(block: Block, read: AttributeValues): Value | undefined {
    const name = nameOf(block);
    if (Object.hasOwn(this.changed, name)) return this.changed[name];
    // A second control of the same name follows the first.
    return this.declared.get(name)?.block === block ? read.value("value") : this.lookup(name);
  }

  // ---------------------------------------------------------------- blocks

  private children(block: Block): Node[] {
    const nodes: Node[] = [];
    for (const item of block.children) this.add(nodes, item);
    return nodes;
  }

  private add(nodes: Node[], item: Item): void {
    const { id } = item;
    if (item.type === "pending") {
      // A step is part of its list, and a state is never seen: neither has a place to hold.
      if (item.name !== "Step" && item.name !== "State") {
        nodes.push(pendingFor(item));
      }
      return;
    }
    if (item.type === "text") {
      const text = item.parts
        .map((part) => (typeof part === "string" ? part : this.inText(item, part)))
        .join("");
      if (text.trim() !== "") nodes.push({ type: "markdown", id, open: item.open, text });
      return;
    }
    const before = this.waits;
    this.waits = false;
    this.addBlock(nodes, item);
    this.waits ||= before;
  }

  private addBlock(nodes: Node[], item: Block): void {
    const { id } = item;
    const read = new AttributeValues(item, this.evaluator, this.report);
    read.reportUnknown();
    // A condition that cannot be worked out hides nothing, unless what it needs may still come.
    const show = read.value("show");
    if (this.waits ? this.tree.streaming : show !== undefined && !read.flag("show")) return;
    if (item.name === "State") return;
    if (item.name === "Step") {
      // Steps that stand on their own are gathered in one list.
      const last = nodes.at(-1);
      const step = this.step(item, read);
      if (last?.type === "steps" && last.id.endsWith("+")) {
        last.children.push(step);
        last.open = step.open;
      } else nodes.push({ type: "steps", id: `${id}+`, open: item.open, children: [step] });
      return;
    }
    if (item.name === "Steps") {
      this.steps(nodes, item, read);
      return;
    }
    const node = this.block(item, read);
    if (node !== null) nodes.push(node);
    else if (this.waits && this.tree.streaming) {
      nodes.push(pendingFor(item));
    } else this.asText(nodes, item, read);
  }

  private inText(text: Text, expression: Expression): string {
    const { value, problem } = this.evaluator.run(expression);
    if (problem !== undefined) this.report(text, `in the text of a block, ${problem}`);
    return value === null && problem !== undefined ? UNKNOWN : toText(value);
  }

  /** What is left of a block that cannot be drawn: its title and what is inside. */
  private asText(nodes: Node[], block: Block, read: AttributeValues): void {
    const { title, label } = { ...read.text("title"), ...read.text("label") };
    const head = title ?? label;
    if (head !== undefined) {
      nodes.push({ type: "markdown", id: block.id, open: block.open, text: `**${head}**` });
    }
    nodes.push(...this.children(block));
  }

  private block(block: Block, read: AttributeValues): Node | null {
    const { id, open } = block;
    switch (block.name) {
      case "Card": {
        const head = {
          ...read.text("title"),
          ...read.text("subtitle"),
          ...read.text("source"),
          ...read.text("asOf"),
        };
        return { type: "card", id, open, ...head, children: this.children(block) };
      }
      case "Row": {
        const children = this.children(block);
        return children.length === 0 && !open ? null : { type: "row", id, open, children };
      }
      case "Callout": {
        const tone = read.oneOf("tone", TONES) ?? "info";
        const children = this.children(block);
        const title = read.text("title");
        if (children.length === 0 && title.title === undefined && !open) return null;
        return { type: "callout", id, open, tone, ...title, children };
      }
      case "Details": {
        const { title = "" } = read.text("title");
        if (title === "") read.say('`title` is missing; write title="…"');
        return { type: "details", id, open, title, children: this.children(block) };
      }
      case "Form": {
        const head = { ...read.text("title"), ...read.text("submit") };
        return { type: "form", id, open, ...head, children: this.children(block) };
      }
      case "Terminal": {
        const { command = "" } = read.text("command");
        if (command === "") read.say('`command` is missing; write command="…"');
        return { type: "terminal", id, open, ...read.text("title"), command };
      }
      case "Stat":
        return this.stat(block, read);
      case "Chart":
        return this.chart(block, read);
      case "Slider":
      case "Input":
      case "Choice":
        return this.control(block, read);
      default:
        return null;
    }
  }

  private step(block: Block, read: AttributeValues): StepNode {
    const { id, open } = block;
    const head = { ...read.text("title"), ...read.text("time") };
    return { type: "step", id, open, ...head, children: this.children(block) };
  }

  private steps(nodes: Node[], block: Block, read: AttributeValues): void {
    const children: StepNode[] = [];
    for (const item of block.children) {
      const own: Node[] = [];
      this.add(own, item);
      for (const node of own) {
        if (node.type === "steps") children.push(...node.children);
        // What stands between two steps belongs to the one before it.
        else (children.at(-1)?.children ?? nodes).push(node);
      }
    }
    const { id, open } = block;
    const list: StepsNode = { type: "steps", id, open, ...read.text("title"), children };
    if (children.length > 0 || open) nodes.push(list);
  }

  private stat({ id, open }: Block, read: AttributeValues): StatNode {
    const { label = "" } = read.text("label");
    const written = read.value("value");
    if (label === "") read.say('`label` is missing; write label="…"');
    if (written === undefined) read.say("`value` is missing; write value={42}");
    const { from: before } = read.text("from");
    const better = read.oneOf("better", BETTER);
    const number = toNumber(written);
    // "2024" is a year. Text is a figure when something says so.
    const isFigure =
      typeof written === "number" ||
      ["format", "unit", "from"].some((name) => read.value(name) !== undefined);
    const base = { type: "stat", id, open, label, ...read.text("note") } as const;
    if (number === null || !isFigure || typeof written === "boolean") {
      const text = toText(written).trim();
      const { unit, format } = read.figure([]);
      if (format !== undefined && text !== "" && number === null) {
        read.say("`format` does nothing for text; write the unit into it", "warning");
      }
      const from = before === undefined ? {} : { from: withUnit(before, unit) };
      return { ...base, value: text === "" ? UNKNOWN : withUnit(text, unit), ...from };
    }
    return {
      ...base,
      value: number,
      ...(before === undefined ? {} : { from: toNumber(before) ?? before }),
      ...(better === undefined ? {} : { better }),
      ...read.figure([number]),
    };
  }

  private chart({ id, open }: Block, read: AttributeValues): ChartNode | null {
    const kind = read.oneOf("kind", KINDS) ?? "line";
    const written = read.list("series");
    const example = 'series={[{ name: "Sales", values: [3, 5] }]}';
    if (written === null || written.length === 0) {
      read.say(`\`series\` is missing; write ${example}`);
      return null;
    }
    // `series={[3, 5]}`: the values of the only one.
    const isBare = written.every((item) => item === null || typeof item !== "object");
    const series: Series[] = [];
    for (const item of isBare ? [{ values: written }] : written) {
      const one = seriesOf(item);
      if (one === null) read.say(`\`series\` holds something without values; write ${example}`);
      else series.push(one);
    }
    const names = read.list("x");
    const length = names?.length ?? Math.max(0, ...series.map(({ values }) => values.length));
    if (series.length === 0 || length === 0) return null;
    if (length > MAX_POINTS || series.length > MAX_SERIES) {
      read.say(`a chart has at most ${MAX_POINTS} points and ${MAX_SERIES} series`);
      return null;
    }
    for (const one of series) {
      if (one.values.length !== length) {
        const name = one.name === undefined ? "a series" : `\`${one.name}\``;
        read.say(`${name} has ${one.values.length} values for ${length} points of x`, "warning");
        one.values = Array.from({ length }, (_, i) => one.values[i] ?? null);
      }
    }
    if (series.every(({ values }) => values.every((value) => value === null))) {
      read.say("`series` holds no numbers");
      return null;
    }
    const x = Array.from({ length }, (_, i) => {
      const name = names === null ? i + 1 : (names[i] ?? null);
      return typeof name === "number" ? name : toText(name);
    });
    const figure = read.figure(series.flatMap(({ values }) => values));
    const head = { ...read.text("title"), ...read.text("xLabel") };
    return { type: "chart", id, open, kind, ...head, x, series, ...figure };
  }

  // ---------------------------------------------------------------- controls

  private control(
    block: Block,
    read = new AttributeValues(block, this.evaluator, () => {}),
  ): ControlNode | null {
    let node = this.controls.get(block);
    if (node === undefined) {
      const { id, open } = block;
      const name = nameOf(block);
      const label = read.text("label").label ?? questionIn(read);
      if (label === undefined) {
        const what = block.name === "Choice" ? "the question" : "what it is";
        read.say(`\`label\` is missing; it says ${what}`);
      }
      const base = { id, open, name, ...(label !== undefined && { label }) };
      if (block.name === "Slider") node = this.slider(block, base, read);
      else if (block.name === "Input") node = this.input(block, base, read);
      else node = this.choice(block, base, read);
      this.controls.set(block, node);
    }
    this.waits ||= this.known.get(nameOf(block))?.waits ?? false;
    return node;
  }

  private slider(block: Block, base: ControlBase, read: AttributeValues): SliderNode | null {
    let min = read.number("min") ?? 0;
    let max = read.number("max") ?? 100;
    if (min > max) [min, max] = [max, min];
    if (min === max) {
      read.say("`min` and `max` are the same; a Slider needs a range");
      return null;
    }
    if (base.name.startsWith("#")) read.say("`name` is missing, so nothing can use its value");
    const step = read.number("step") ?? 0;
    const value = toNumber(this.current(block, read)) ?? min;
    return {
      type: "slider",
      ...base,
      min,
      max,
      step: step > 0 ? step : stepFor(max - min),
      value: Math.min(max, Math.max(min, value)),
      ...read.figure([max]),
    };
  }

  private input(block: Block, base: ControlBase, read: AttributeValues): InputNode {
    const kind = read.oneOf("type", INPUTS) ?? "text";
    const current = this.current(block, read);
    const text = toText(current);
    return {
      type: "input",
      ...base,
      kind,
      value: kind === "number" ? toNumber(current) : text === "" ? null : text,
      ...read.text("placeholder"),
      ...read.text("unit"),
    };
  }

  private choice(block: Block, base: ControlBase, read: AttributeValues): ChoiceNode | null {
    const options: Option[] = [];
    for (const item of read.list("options") ?? []) {
      const option = optionOf(item);
      if (option !== null && !options.some(({ value }) => value === option.value)) {
        options.push(option);
      }
    }
    if (options.length === 0) {
      read.say('`options` is missing; write options={["Yes", "No"]}');
      return null;
    }
    const multiple = read.flag("multiple");
    const current = this.current(block, read);
    const picked = (Array.isArray(current) ? (current as readonly Value[]) : [current])
      .map((value) => options.find((option) => option.value === value || option.label === value))
      .filter((option) => option !== undefined)
      .map(({ value }) => value);
    // Without a name nothing can read the pick, so all it can be is an answer.
    const ask = !this.inForm.has(block) && (read.flag("ask") || base.name.startsWith("#"));
    const value = multiple ? [...new Set(picked)] : (picked[0] ?? null);
    return { type: "choice", ...base, options, multiple, ask, value };
  }
}

function pendingFor({ id, name, attributes }: Block | Pending): PendingNode {
  const title = attributes.get("title");
  const isText = title?.op === "value" && typeof title.value === "string" && title.value !== "";
  return {
    type: "pending",
    id,
    open: true,
    block: name,
    ...(isText ? { title: title.value as string } : {}),
  };
}

type ControlBase = { id: string; open: boolean; name: string; label?: string };

/** `ask="Which one?"`: the question, written where it is asked. */
function questionIn(read: AttributeValues): string | undefined {
  const { ask = "" } = read.text("ask");
  return ["", "true", "false"].includes(ask) ? undefined : ask;
}

/** The name it was given, or one that no expression can read. */
function nameOf(block: Block): string {
  const name = block.attributes.get("name");
  const written = name?.op === "value" ? toText(name.value).trim() : "";
  return written === "" ? `#${block.id}` : written;
}

/** About a hundred stops, on round numbers. */
function stepFor(range: number): number {
  const rough = range / 100;
  const power = 10 ** Math.floor(Math.log10(rough));
  const nice = [1, 2, 5, 10].find((n) => n * power >= rough * 0.999) ?? 10;
  const step = Number((nice * power).toPrecision(6));
  return range >= 10 && Number.isInteger(range) ? Math.max(1, step) : step;
}

const fieldsOf = (item: Value): Values | null =>
  item !== null && typeof item === "object" && !Array.isArray(item) ? (item as Values) : null;

function seriesOf(item: Value): Series | null {
  const fields = fieldsOf(item);
  const values = Array.isArray(item) ? item : (fields?.values ?? fields?.data);
  if (!Array.isArray(values)) return null;
  const name = toText(fields?.name ?? fields?.label);
  return {
    ...(name === "" ? {} : { name }),
    values: (values as readonly Value[]).map((value) => toNumber(value)),
  };
}

function optionOf(item: Value): Option | null {
  const fields = fieldsOf(item);
  if (fields === null) {
    const label = toText(item).trim();
    if (label === "" || item === null || typeof item === "object") return null;
    return { label, value: typeof item === "string" ? label : item };
  }
  const label = toText(fields.label ?? fields.value).trim();
  if (label === "") return null;
  const { value } = fields;
  const description = toText(fields.description);
  return {
    label,
    value: value === undefined || value === null || typeof value === "object" ? label : value,
    ...(description === "" ? {} : { description }),
  } as Option;
}
