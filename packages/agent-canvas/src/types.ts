export type Value =
  | null
  | boolean
  | number
  | string
  | readonly Value[]
  | { readonly [key: string]: Value };

export type Values = Readonly<Record<string, Value>>;

/**
 * A reply as written. Parsing any prefix of a reply gives a valid document, and the ids of its
 * nodes do not change while it grows. Only `issues` is meant to be read; the rest is for `resolve`.
 */
export interface Doc {
  readonly nodes: readonly unknown[];
  readonly issues: readonly Issue[];
}

export interface Issue {
  level: "error" | "warning";
  /** Counted from 1. */
  line: number;
  block?: string;
  message: string;
}

interface Base {
  /** Its place in the tree. */
  id: string;
  /** The reply ends inside it. */
  open: boolean;
}

/** How a number is written. */
export interface Figure {
  /** `number`, `compact`, `percent` (12 is 12%), `ratio` (0.12 is 12%), or a currency such as `usd`. */
  format?: string;
  unit?: string;
}

export interface Control {
  /** The key in `Values` it changes. */
  name: string;
  label?: string;
}

export interface Series {
  name?: string;
  /** As many as the chart has points; null where a figure is not known. */
  values: (number | null)[];
}

export interface Option {
  label: string;
  value: string | number | boolean;
  description?: string;
}

export type Tone = "info" | "success" | "warning" | "danger";

export interface MarkdownNode extends Base {
  type: "markdown";
  text: string;
}

/** Its opening tag is still arriving: `block` says which place to hold. */
export interface PendingNode extends Base {
  type: "pending";
  block: string;
}

export interface CardNode extends Base {
  type: "card";
  title?: string;
  subtitle?: string;
  source?: string;
  asOf?: string;
  children: Node[];
}

export interface RowNode extends Base {
  type: "row";
  children: Node[];
}

export interface StatNode extends Base, Figure {
  type: "stat";
  label: string;
  value: number | string;
  from?: number;
  better?: "up" | "down";
  note?: string;
}

export interface ChartNode extends Base, Figure {
  type: "chart";
  kind: "line" | "bar";
  title?: string;
  x: (string | number)[];
  series: Series[];
  xLabel?: string;
}

export interface StepsNode extends Base {
  type: "steps";
  children: StepNode[];
}

export interface StepNode extends Base {
  type: "step";
  title?: string;
  time?: string;
  children: Node[];
}

export interface CalloutNode extends Base {
  type: "callout";
  tone: Tone;
  title?: string;
  children: Node[];
}

export interface DetailsNode extends Base {
  type: "details";
  title: string;
  children: Node[];
}

export interface SliderNode extends Base, Control, Figure {
  type: "slider";
  min: number;
  max: number;
  step: number;
  value: number;
}

export interface InputNode extends Base, Control {
  type: "input";
  kind: "text" | "number" | "date" | "time";
  value: string | number | null;
  placeholder?: string;
  unit?: string;
}

export interface ChoiceNode extends Base, Control {
  type: "choice";
  options: Option[];
  multiple: boolean;
  /** Picking an option answers the reply. Never set inside a form, whose button answers. */
  ask: boolean;
  /** The value of the picked option, or null; a list of them with `multiple`. */
  value: Value;
}

export interface FormNode extends Base {
  type: "form";
  title?: string;
  submit?: string;
  children: Node[];
}

/** A block the host registered; `props` is what its `read` gave. */
export interface HostNode extends Base {
  type: "host";
  name: string;
  props: unknown;
  children: Node[];
}

/** What a renderer draws: every expression is worked out and every value is checked. */
export type Node =
  | MarkdownNode
  | PendingNode
  | CardNode
  | RowNode
  | StatNode
  | ChartNode
  | StepsNode
  | CalloutNode
  | DetailsNode
  | SliderNode
  | InputNode
  | ChoiceNode
  | FormNode
  | HostNode;

/** A block of the host's own, under a name the language does not use. */
export interface HostBlock<P = unknown> {
  /** Attributes, worked out, to props. `null`: nothing is shown, neither drawn nor as text. */
  read(attributes: Values, context: unknown): P | null;
  /** The plain-text form, as Markdown. `children` is the text of what is inside. */
  text(props: P, options: { lang: string; children: string; context: unknown }): string;
}

// Blocks with different props stand in one table; each is only given what its own `read` returned.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type HostBlocks = Readonly<Record<string, HostBlock<any>>>;

export interface ResolveOptions {
  blocks?: HostBlocks;
  /** The host's own; passed through to its blocks untouched. */
  context?: unknown;
}

export interface TextOptions extends ResolveOptions {
  /** BCP 47. The few words of our own exist in English and Chinese. Default "en". */
  lang?: string;
}
