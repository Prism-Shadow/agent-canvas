# AgentCanvas: design

A language model answers in Markdown. AgentCanvas lets it put interface into the same answer: figures, charts, steps, a small calculator, a question with options, a terminal to sign in with. The model writes a few tags, the page draws them while they arrive, and any place that draws nothing gets the same content as readable text.

It belongs to no agent framework. A host needs the reply's text and, if the reader may answer, one callback.

## 1. The language

A reply is Markdown. A line that starts with `<Name`, where `Name` is a known block, opens a block. Everything else stays Markdown, code fences included.

```
Three nights fit your budget.

<Card title="Hotel, Kyoto" source="Booking.com" asOf="2026-12-20">
  <Row>
    <Stat label="Per night" value={180} format="usd" />
    <Stat label="Total" value={nights * 180} format="usd" />
  </Row>
  <Slider label="Nights" name="nights" min={1} max={10} value={3} />
  <Callout tone="warning" show={nights > 5}>Over your $1,000 budget.</Callout>
</Card>
```

### Blocks

| Block           | Attributes                                                          | For                                                              |
| --------------- | ------------------------------------------------------------------- | ---------------------------------------------------------------- |
| `Card`          | `title subtitle source asOf`                                        | one topic, set apart from the prose                              |
| `Row`           |                                                                     | its children side by side in equal columns, as many as fit       |
| `Stat`          | `label value from better note` + figure                             | one figure; with `from`, the change since                        |
| `Chart`         | `kind="line\|bar" title x series xLabel` + figure                   | a trend, a comparison                                            |
| `Steps`, `Step` | `title`; `Step`: `title time`                                       | instructions, a plan, a history                                  |
| `Callout`       | `tone="info\|success\|warning\|danger" title`                       | the one thing not to miss                                        |
| `Details`       | `title`                                                             | what few will need, folded                                       |
| `Slider`        | `label name min max step value` + figure                            | a number the reader plays with                                   |
| `Input`         | `label name type="text\|number\|date\|time" value placeholder unit` | something to fill in                                             |
| `Choice`        | `label name options value multiple ask`                             | one or several of a few options                                  |
| `Form`          | `title submit`                                                      | several questions answered together                              |
| `Terminal`      | `title command`                                                     | a command only the reader can give answers to, such as a sign-in |
| `State`         | any name                                                            | a value worked out from others: `<State total={nights * 180} />` |

_Figure_ is `format` (`number`, `compact`, `percent`: 12 is 12%, `ratio`: 0.12 is 12%, or a currency such as `usd`) and `unit`. A currency sign as a unit stands before the figure and before the field, any other unit behind. `show={condition}` works on every block. Text inside a block is Markdown, and `{expression}` in it is worked out.

`<Choice ask>` outside a form is a question to the reader: picking an option answers it. In a `Form` the button answers.

`command` is the one text that is taken as it stands: braces, dollars and backslashes belong to the shell. Only the quotes around it may be escaped. A line break in it is a second line.

### Expressions

`{…}` holds a value or a calculation, never code: numbers, text, `true false null`, lists, objects, names, `+ - * / %`, `== != < <= > >=`, `&& || !`, `a ? b : c`, and the functions `round min max abs pow range map`. `range(1, 12)` is 1 to 12, both ends included. `map(list, x => …)` is the only place a function is written. `Math.round(x)` is read as `round(x)`. There is no other member access, no assignment, no statement.

An expression is parsed by a small parser of our own and walked with a step limit. No part of a reply reaches `eval`, `Function`, HTML or a style.

### Reading what a model gets wrong

A missing closing tag closes where its parent closes, or at the end. A number or a list written as text is read as what it is. Curly quotes are quotes. Braces and `${…}` inside a text attribute are worked out, though the Skill does not teach them. An unknown attribute is ignored; an unknown value falls back to the default. A block that cannot be read shows its text content; it never shows its tags and never takes the reply down. `check` names each of these so that the author can fix them.

## 2. The package

One package, `@prismshadow/agent-canvas`, ESM, Node 20 and browsers.

| Entry                          | Holds                                | Depends on                                  |
| ------------------------------ | ------------------------------------ | ------------------------------------------- |
| `.`                            | language, check, plain text, figures | nothing                                     |
| `./react`                      | `<AgentCanvas>`                      | React 18 or 19 (peer), `marked`, `@xterm/*` |
| `./dom`                        | `mount(element)`                     | nothing (React is bundled)                  |
| `./style.css`                  | the look                             |                                             |
| `skills/agent-canvas/SKILL.md` | teaches a model the language         |                                             |
| `agent-canvas check <file>`    | command for people and models        |                                             |

### 2.1 `.`

```ts
export type Value =
  | null
  | boolean
  | number
  | string
  | readonly Value[]
  | { readonly [key: string]: Value };
export type Values = Readonly<Record<string, Value>>;

/** A reply as written. Parsing any prefix of a reply gives a valid document; ids do not change while it grows. */
export interface Doc {
  readonly nodes: readonly unknown[];
  readonly issues: readonly Issue[];
} // opaque but for `issues`
export function parse(source: string, options?: { streaming?: boolean }): Doc;

/** Every expression worked out for what the reader changed so far. `values` holds the current value of every name. */
export function resolve(
  doc: Doc,
  changed?: Values,
): { nodes: Node[]; values: Values };

interface Base {
  id: string;
  /** The reply ends inside it. */ open: boolean;
}
export type Node =
  | (Base & { type: "markdown"; text: string })
  /** Its opening tag is still arriving: `block` says which place to hold. */
  | (Base & { type: "pending"; block: string; title?: string })
  | (Base & {
      type: "card";
      title?: string;
      subtitle?: string;
      source?: string;
      asOf?: string;
      children: Node[];
    })
  | (Base & { type: "row"; children: Node[] })
  | (Base &
      Figure & {
        type: "stat";
        label: string;
        value: number | string;
        from?: number | string;
        better?: "up" | "down";
        note?: string;
      })
  | (Base &
      Figure & {
        type: "chart";
        kind: "line" | "bar";
        title?: string;
        x: (string | number)[];
        series: Series[];
        xLabel?: string;
      })
  | (Base & { type: "steps"; title?: string; children: StepNode[] })
  | (Base & { type: "callout"; tone: Tone; title?: string; children: Node[] })
  | (Base & { type: "details"; title: string; children: Node[] })
  | (Base &
      Control &
      Figure & {
        type: "slider";
        min: number;
        max: number;
        step: number;
        value: number;
      })
  | (Base &
      Control & {
        type: "input";
        kind: "text" | "number" | "date" | "time";
        value: string | number | null;
        placeholder?: string;
        unit?: string;
      })
  | (Base &
      Control & {
        type: "choice";
        options: Option[];
        multiple: boolean;
        ask: boolean;
        value: Value;
      })
  | (Base & { type: "form"; title?: string; submit?: string; children: Node[] })
  | (Base & { type: "terminal"; title?: string; command: string });

export interface StepNode extends Base {
  type: "step";
  title?: string;
  time?: string;
  children: Node[];
}
export interface Figure {
  format?: string;
  unit?: string;
}
export interface Series {
  name?: string;
  values: (number | null)[];
}
export interface Option {
  label: string;
  value: string | number | boolean;
  description?: string;
}
/** `name` is the key in `Values` it changes. */
export interface Control {
  name: string;
  label?: string;
}
export type Tone = "info" | "success" | "warning" | "danger";

export interface Issue {
  level: "error" | "warning";
  line: number;
  block?: string;
  message: string;
}
export function check(source: string): Issue[];

/** The reply as Markdown without tags, for a terminal, a chat app, copy, read aloud, a preview. */
export function toText(source: string, options?: TextOptions): string;
/** The same for a reply that is printed while it arrives; each call gives what can be printed now. */
export function createTextStream(options?: TextOptions): {
  push(delta: string): string;
  end(): string;
};
export interface TextOptions {
  /** BCP 47. Default: the language of the reply. */
  lang?: string;
}

/** What the reader says by sending a form: one line for each answer; "" while there is none. */
export function formAnswer(
  form: Extract<Node, { type: "form" }>,
  lang?: string,
): string;
export function formatFigure(
  value: number,
  figure: Figure,
  lang?: string,
): string;
```

`push` holds back only an open tag or block; prose passes at once. `push` and `end` together give what `toText` gives.

The renderer and the plain-text form both read `Node[]` and nothing else. Neither sees an expression.

There is no incremental parser. A host hands over the text so far and it is parsed again; a reply is a few kilobytes. A test holds the cost of a long reply streamed in small pieces, and if that is ever too much, finished blocks can be cached behind the same function. `id` is the place in the tree, so what the reader moved stays moved while the rest arrives.

### 2.2 `./react`

```tsx
export interface AgentCanvasProps {
  /** The reply so far. */
  text: string;
  streaming?: boolean;
  /** The reader can still answer this reply. Off, questions show what was picked; calculators keep working. Default true. */
  active?: boolean;
  /** What the reader answers. The host puts it in its message box or sends it. Without it, questions cannot be answered. */
  onSay?: (text: string) => void;
  /** Opens a link. Default: a new tab. */
  onLink?: (href: string) => void;
  /** BCP 47, for figures and the few words of our own (English, Chinese). Default: the language of the reply. */
  lang?: string;
  /** Default "auto": the `color-scheme` of the page around it. */
  theme?: "light" | "dark" | "auto";
  /** Keeps what the reader entered, e.g. over a reload. One store for one reply. It is also how an answered form still shows its answers. */
  store?: { load(): Values | undefined; save(values: Values): void };
  /** Runs a command of the reader where the agent runs its own, see 2.4. One for one reply. */
  terminal?: TerminalHost;
  /** Draws Markdown, around and inside blocks. Default: a small one of our own on `marked`. */
  markdown?: React.ComponentType<{ text: string; streaming: boolean }>;
}
export function AgentCanvas(props: AgentCanvasProps): React.ReactElement;
```

A reply is one piece in one language, whatever the app around it speaks: its own words are counted, Chinese characters against words in Latin letters. So a host has no need to pass `lang`.

A host keeps `store`, `terminal` and `markdown` stable between renders. The component draws the whole reply, prose included, so nothing is mounted anew when the first block arrives. React always comes from outside.

### 2.3 `./dom`

```ts
export function mount(
  element: Element,
  options?: Omit<AgentCanvasProps, "text" | "streaming" | "markdown">,
): {
  update(text: string, streaming?: boolean): void;
  set(options: Omit<AgentCanvasProps, "text" | "streaming" | "markdown">): void;
  unmount(): void;
};
```

React is in this file, so it serves a page without a build. The terminal is a second file beside it.

### 2.4 A command the reader runs

Some steps only the reader can do: sign in, give a password, read a code from his telephone. `Terminal` puts the command into the reply. He sees it in full, may change it, runs it, and answers what it asks in a real terminal. What it does for the agent depends on the host, which runs it in the surroundings of the agent's own commands: same machine, account, sandbox, folder.

```ts
export interface TerminalHost {
  /** Where a command runs, as the reader should read it: "~/site on build-box". Shown as given. */
  place?: string;
  /** What he should know before he runs one, such as that a sign-in will not last. Shown as given, until it is done. */
  note?: string;
  /** Called only out of his own click or key, with exactly the text he sees. Rejects with an Error he can read. */
  start(
    command: string,
    at: { block: string; columns: number; rows: number },
    on: TerminalEvents,
  ): Promise<TerminalRun>;
  /** What he started from this block before, still going or ended and still known. Starts nothing. */
  find?(block: string, on: TerminalEvents): Promise<TerminalRun | null>;
}
export interface TerminalEvents {
  output(data: string | Uint8Array): void;
  /** Once, and last. */
  end(end: { reason: "exit" | "stopped" | "lost"; code: number | null }): void;
}
export interface TerminalRun {
  command: string;
  write(data: string): void;
  resize(columns: number, rows: number): void;
  stop(): void;
  /** The card left the page. The command runs on. */
  leave(): void;
}
```

**Who starts it.** `start` is called in the handler of a click on Run or of Enter in the field, and nowhere else: not when a reply arrives, is drawn again or comes back after a reload, and not while it streams. A library in a page cannot tell a person from a program that drives the page. Who may run a command is for the host, which gives `terminal` or not, and for its server.

**What is run** is the text in the field. Characters that nobody sees or that turn the order around (control, format and bidirectional characters, spaces of other widths, letters drawn as nothing) are named, and Run stays off until the reader takes them out. Long and several-line commands are in view as a whole, above the button.

**What stays with him.** Neither input nor output leaves the card by itself. `store` keeps, under the block's id, how the run ended and whether he had changed the command, not the command he wrote, for it may hold a secret. The agent learns of it through `onSay`, by his click: that it ended and with which code. He can add the output; then he sees what goes, its last 4,000 characters, and can cut it.

**After a reload** `find` brings a running command back. A host replays what was printed as a picture of the screen, because a terminal would answer the questions in the raw output a second time. When the host has forgotten a run, `store` still says how it ended.

**Without `terminal`**, in the plain-text form and in a terminal, there is the command to copy.

The emulator is xterm.js, 74 kB gzipped. It is the only thing here that is loaded later, with the first run. Plain lines of output would not do: a sign-in lets the reader choose with the arrow keys, hides what he types and redraws its lines.

## 3. The look

A block is a sheet that lies on the page: its own surface, a hairline, a soft shadow and air around it. Someone who scrolls past sees at once what is prose and what is a block. A `Stat`, `Chart`, `Steps`, control or question outside a card gets the same sheet, so nothing a model writes lies loose on the page. Inside a card nothing is boxed again; space and hairlines separate. `Callout` is the exception, a tinted band.

Figures are large and tabular. A chart has a light grid, a legend from two series on, and a reading line for mouse, touch and arrow keys; its table is one click away. Colour carries meaning (better, worse, warning) or tells series apart, never decoration.

When the figures of a card carry, as `from`, exactly the values of one of two series beside them, that series is the past and gets a quiet grey; the present one gets the first colour. The order of the series does not decide it, because models write both orders. Any other two series weigh the same.

A form puts its options into boxes, side by side in up to three columns as the longest one allows, so that its questions look alike. Outside a form a few short options are one bar. More than seven become a menu, unless several can be picked or they carry descriptions.

While a reply streams, a block appears once its opening tag is complete and fills as its content arrives. Until then its place is held by a quiet surface of about the final height; a tag is never visible. The same holds for a chart that uses a value declared further down, and for figures or controls side by side, which appear together because they share the width. New blocks fade in, and not at all under `prefers-reduced-motion`. A block that is there does not move because of what follows inside it.

The terminal is dark in both themes, because programs choose their colours for that. The last address a command prints also stands below it as a link, which a finger hits better than a cell of a terminal. On a touch screen it has a row of keys: Esc, Tab, Ctrl, the arrows, Ctrl+C. Shift+Tab leaves it, since Tab belongs to the program.

The width is the container's, by container query. At 320 px everything is one column.

### Variables

Set on `.agent-canvas` or any parent. The defaults use `light-dark()`, so one definition covers both themes. All our rules sit under `.agent-canvas`, are easy to override, and form one file without `url()`, so a host may also inline it. They count on no browser default, because many pages reset those.

| Variable                                          |                                                |
| ------------------------------------------------- | ---------------------------------------------- |
| `--ac-font`, `--ac-font-mono`                     | default `inherit`, the system's mono           |
| `--ac-text`, `--ac-muted`                         | ink, second ink                                |
| `--ac-surface`, `--ac-sunken`                     | the sheet; tracks, fields, held places         |
| `--ac-line`                                       | hairlines                                      |
| `--ac-accent`, `--ac-on-accent`                   | controls, focus, the send button               |
| `--ac-info`, `--ac-good`, `--ac-warn`, `--ac-bad` | inks; their tints are mixed from them          |
| `--ac-chart-1` … `--ac-chart-6`                   | series                                         |
| `--ac-chart-past`                                 | the past one of two series                     |
| `--ac-terminal`, `--ac-terminal-text`             | the terminal's ground and ink                  |
| `--ac-radius`, `--ac-shadow`                      | the sheet; controls take a share of the radius |

## 4. Untrusted text

A reply can hold text from anywhere. Raw HTML is shown as text. Links are `http`, `https` and `mailto`, others become text. A picture in Markdown becomes a link to it, so opening a conversation loads nothing. Names are looked up in tables of our own, never on an object's prototype. Limits: 200 kB of source, 32 levels, 1,000 points and 6 series a chart, 1,000 entries from `range`, 50,000 steps an evaluation; past one of them the block shows its text.

`onSay` and a terminal's `start` are called only by a click or a key of the reader. Of what a command prints, only `http` and `https` addresses become links, and it cannot reach the clipboard.

## 5. What came from the first version and what did not

A first version was built inside one product and had 24 blocks. The choice here goes by what models wrote: 182 recorded replies to 82 everyday questions, 105 of them with blocks. They were recorded while the guide for the model was being tuned, so the counts say what is rare, not how rare. A card of that product's own is not counted.

| Kept      | in replies |     | Dropped             | in replies | instead                                             |
| --------- | ---------- | --- | ------------------- | ---------- | --------------------------------------------------- |
| `Card`    | 77         |     | `Timeline`, `Event` | 14         | `Step time="…"`: the same picture, one concept less |
| `Stat`    | 73         |     | `Grid`              | 8          | `Row` wraps by itself                               |
| `Row`     | 65         |     | `Select`            | 6          | `Choice` draws a menu when the options are many     |
| `Chart`   | 37         |     | `Stack`             | 3          | children are stacked anyway                         |
| `Callout` | 37         |     | `Button`            | 2          | a question is a `Choice`; both uses set a slider    |
| `Slider`  | 29         |     | `Tabs`, `Tab`       | 1          | two cards                                           |
| `State`   | 19         |     | `Toggle`            | 1          | `Choice`                                            |
| `Choice`  | 19         |     | `Progress`          | 1          | `Stat` with `percent`                               |
| `Input`   | 16         |     | `Badge`             | 1          | bold text                                           |
| `Steps`   | 12         |     |                     |            |                                                     |
| `Form`    | 11         |     |                     |            |                                                     |
| `Details` | 3          |     |                     |            |                                                     |

`Details` stays although it is rare: it is the browser's own element and costs ten lines.

Also gone:

- **Three kinds of chart.** Of 41 charts 37 were lines or bars; two donuts, a scatter and an area were the rest. With them go stacking, axis limits, point labels and rows as data, which no reply used.
- **Attributes that were rare or never written:** `digits`, `tone` on cards and figures, `href`, a source on every block, `status`, `hint`, `required`, `min`/`max` on text, `email`, `url`, multi-line text.
- **Most functions.** Seven were used. Text templates, member access, `??` and `filter` were never used.
- **Half-written attributes.** The first version drew a chart point by point while its tag arrived. It cost a second reader for unfinished values. Now the place is held for the second or two.
- **The incremental parser** and its caching, see 2.1.
- **Scope, state and expressions in the renderer.** It gets finished values.
- **The evolution card, its rule about invented cards, `anytime` buttons and "undone" marks.** They state what a product found out, not what the model says, so the product shows them itself, beside the reply. It may use this package to draw them.
- **Blocks registered by a host.** With that card gone nobody needs them yet. An unknown tag shows its text, so they can be added later without breaking anything.
- **Reading a form's answers back from the message that followed.** The `store` has them.
- **A theme system.** Variables, one look.

## 6. Limits we accept

Labels and figures live in attributes. Where neither the renderer nor `toText` runs, a reader gets the prose and the text inside blocks at best. The Skill therefore asks for the answer in prose first and blocks after it. Putting every label into Markdown instead would have to be parsed out of prose again, and models write attributes reliably.

A picture chosen by the model, tables that sort, maps and free layout are not in the language. A Markdown table does for tables.
