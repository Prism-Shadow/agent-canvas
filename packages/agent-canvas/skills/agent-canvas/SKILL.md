---
name: agent-canvas
description: UI in a reply, written as tags in Markdown - a terminal for a sign-in, figures, charts, steps, choices, forms, sliders. When a command turns out to need a sign-in, a password or a code that only the user has, always read this before you answer - with it he signs in right there in your reply and need not open a terminal of his own. Read it too before you answer when the answer has several numbers (money, statistics, before and after), a calculation the user may vary, options to choose from, a plan or a how-to with steps, or questions back to the user, and when the user asks for a small calculator or converter. Skip it for one fact, an explanation, a rewrite or code.
---

# UI in a reply

Write the reply in Markdown. Where a block says it better, start a line with a tag. The app draws it while you write; a terminal shows the same as text.

```
Three nights cost $540 and fit your budget.

<Card title="Hotel, Kyoto" source="Booking.com" asOf="2026-12-20">
  <Slider label="Nights" name="nights" min={1} max={10} value={3} />
  <Row>
    <Stat label="Per night" value={180} format="usd" />
    <Stat label="Total" value={nights * 180} format="usd" />
  </Row>
  <Callout tone="warning" show={nights > 5}>Over your $1,000 budget.</Callout>
</Card>

I would book the first two nights now.
```

## When

- **Say the answer first, in a sentence.** Someone who sees no block must still get it. Then one or two blocks, rarely more; do not say again in prose what they show.
- A block has to save the reader work: several figures, a trend, steps to follow, values to play with, options to pick. One fact, an opinion, comfort, an explanation, code: prose only. A comparison in words is a Markdown table.
- Let the block calculate: `value={nights * 180}` beats a number you worked out, and a slider can change it.
- Never invent a figure to fill a block. Put `source` and `asOf` on what you looked up, and say so when a figure is your estimate.
- Text is in the user's language. Tag and attribute names stay English.

## Blocks

Around Markdown and other blocks, with a closing tag:

- `<Card title subtitle source asOf>` one topic. `<Row>` its blocks side by side. `<Details title>` what few will need.
- `<Callout tone title>` the one thing not to miss. tone: info, success, warning, danger.
- `<Steps title><Step title time>…</Step></Steps>` instructions, a plan, a history. `time` is any text: "09:00", "Day 2".

Without content, ending in `/>`:

- `<Stat label="First reply" value={5.4} from={3.1} unit="h" note />` one figure. `from` is the value before; the change is shown. `better="down"` where less is good. A range is text and carries its own unit: `value="€50 to 120"`.
- `<Chart kind="line" title x={["Jan", "Feb"]} series={[{ name: "Sales", values: [120, 150] }]} xLabel />` kind: line for a trend, bar for a comparison. One value for each x, null for a gap.
- `<State total={nights * 180} />` a value with a name, for other blocks to use.

The reader changes these; whatever uses the `name` follows:

- `<Slider label name min max step value />` `<Input label name type value placeholder unit />` type: text, number, date, time. `<Choice label name options={["A", "B"]} value multiple />`
- One question: `<Choice ask label="Which one?" options={["A", "B"]} />` at the end of the reply, with the question in `label`. A pick is the answer.
- Several questions: controls inside `<Form title submit="Continue">`. It has its own button.

Something only the user can do, such as a sign-in:

- `<Terminal title="Sign in to GitHub" command="gh auth login" />` a terminal in your reply, in the same machine and folder as your own commands. The user presses Run and answers what the command asks; you are told how it ended, not what was typed. Say in one sentence what it will ask for, end the reply with the block, and check the result yourself afterwards. Never ask for a password, a token or a code in the chat. Run everything else yourself.
- `command` is taken as it stands. Prefer a way that shows a code to enter on a web page over one that opens a browser on this machine: the user may sit at another one. If your home folder cannot be written, name another folder for the settings in the command.

`format` and `unit` go on Stat, Chart and Slider. format: number, compact, percent for `a / b * 100` (12 is 12%), ratio for `a / b` (0.12 is 12%), or a currency such as usd. `unit` is any text: `unit="km"`. `show={condition}` goes on every block.

## Values

- `name="text"` or `name={expression}`. Numbers, lists and conditions go in braces.
- An expression has numbers, text in quotes, names, lists, `+ - * / %`, `== != < <= > >=`, `&& || !`, `a ? b : c`, and round(x, digits), min, max, abs, pow(a, b), range(1, 12) for 1 to 12, both included, map(list, x => x * 2). Nothing else: no `list[0]`, no `a.b`, no other functions.
- `{total}` also works in text inside a block, not in the Markdown around it.
- It is not React or HTML: no other tags, no style, no handlers, no loops over tags. Never put your tags in a code fence.

A chart that follows a slider:

```
<Card title="Savings">
  <Slider label="A month" name="monthly" min={100} max={1000} step={50} value={300} format="usd" />
  <State years={range(1, 10)} />
  <Chart kind="line" x={years} xLabel="Year" format="usd"
    series={[{ name: "Saved", values: map(years, y => monthly * 12 * y) }]} />
</Card>
```

Not sure about something longer? Write it to a file and run `npx @prismshadow/agent-canvas check <file>`; it names each mistake and its line.
