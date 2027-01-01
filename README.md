# AgentCanvas

English | [中文](README.zh.md)

Lets an AI agent answer with UI where text falls short: figures, charts, steps, choices, a small calculator, a terminal to sign in with. The model writes a few tags in its ordinary Markdown, and your app draws them while the reply streams.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/signups-dark.png" />
  <img src="docs/images/signups-light.png" alt="A card in a reply: a bar chart of signups by month, and below it three figures" width="640" />
</picture>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/bill-dark.png" />
  <img src="docs/images/bill-light.png" alt="A card in a reply: an amount, two sliders for tip and people, and the share of each person" width="640" />
</picture>

Both are recorded answers of a small model, to “How are we doing?” with six months of signups, and to “I need something to split a restaurant bill”.

> **Early development.** Nothing is on npm yet, and names may still change.

## Who it is for

Anyone who shows a model's replies: a chat app, an agent harness, a support widget, an internal tool. It asks for no particular model, framework or server.

- **Your app shows Markdown today.** Add the renderer, give the model the Skill, and replies can carry blocks.
- **You have a surface without a screen for it.** A terminal, a chat channel or a screen reader gets the same reply as plain text.

## How it works

1. **The model learns the language** from a short Skill, read when it needs it.
2. **It writes tags in Markdown.** Prose stays prose.
3. **The parser reads any part of the reply**, so a block appears while it is being written. A mistake costs one attribute, not the reply.
4. **The renderer draws it**, or the plain-text form says it in words.

A reply is data. It never runs a script, brings its own HTML or loads anything from the network.

## Use it

**In React.** One component draws the whole reply, prose included. Hand it the text so far.

```tsx
import { AgentCanvas } from "@prismshadow/agent-canvas/react";
import "@prismshadow/agent-canvas/style.css";

<AgentCanvas text={reply} streaming={streaming} onSay={setDraft} />;
```

`onSay` gets what the reader answers in a form or a question. Put it into your message box, or send it. Without it, questions cannot be answered; figures, charts and calculators work all the same.

**On any other page.** The same without React of your own.

```js
import { mount } from "@prismshadow/agent-canvas/dom";
import "@prismshadow/agent-canvas/style.css";

const canvas = mount(document.querySelector("#reply"), { onSay: send });
canvas.update(textSoFar, true); // more follows
canvas.update(wholeText);
```

**Without a screen.** The core needs no page:

```ts
import { check, createTextStream, toText } from "@prismshadow/agent-canvas";

const reply = `Three nights fit your budget.

<Card title="Hotel, Kyoto">
  <Slider label="Nights" name="nights" min={1} max={10} value={3} />
  <Stat label="Total" value={nights * 180} format="usd" />
</Card>`;

// For a terminal, a chat channel, copy or reading aloud.
console.log(toText(reply));

// The same while the reply arrives.
const text = createTextStream();
for (const delta of reply.match(/.{1,8}/gs)) process.stdout.write(text.push(delta));
process.stdout.write(text.end());

// What to fix, with line numbers; empty when all is well.
console.log(check(reply));
```

`parse` and `resolve` give the finished values of every block to a renderer of your own. `agent-canvas check <file>` does the same as `check` in a shell.

**A command the reader runs himself.** Some steps need him: a sign-in, a password, a code. With `<Terminal title="Sign in to GitHub" command="gh auth login" />` the reply shows a terminal. It is for you to run the command, where your agent runs its own; without `terminal` the reader gets it to copy.

```tsx
import type { TerminalHost } from "@prismshadow/agent-canvas/react";

const terminal: TerminalHost = {
  // Called only out of the reader's own click, with exactly the text he saw.
  async start(command, { columns, rows }, on) {
    const pty = await openPty(command, columns, rows); // yours
    pty.onData(on.output);
    pty.onExit((code) => on.end({ reason: "exit", code }));
    return {
      command,
      write: pty.write,
      resize: pty.resize,
      stop: pty.kill,
      leave: () => {},
    };
  },
};
```

What he types and what is printed stays in the card until he sends it. Check again on your server who may run a command: a page can be made to say anything. [The design](docs/design.md) has the rest of the interface, and `examples/terminal.html` a pretended machine to try it on.

**Teach your model the language:** put `node_modules/@prismshadow/agent-canvas/skills/agent-canvas` where your agent reads its Skills, or put the text of its `SKILL.md` in the system prompt.

**The look** follows `color-scheme`. To match your app, set variables on any element around it, such as `--ac-accent`, `--ac-surface` and `--ac-radius`; [the design](docs/design.md) lists them all.

To see it move, run `pnpm install && pnpm build && pnpm --dir examples dev`.

## Repository

| Folder                  | What is in it                                                                      |
| ----------------------- | ---------------------------------------------------------------------------------- |
| `packages/agent-canvas` | the language, the renderer and the Skill, published as `@prismshadow/agent-canvas` |
| `integrations/`         | ready-made plugins for harnesses                                                   |
| `examples/`             | pages that play a recorded reply, with no model and no key                         |

The first of them is for PenguinHarness: [`integrations/penguin`](integrations/penguin).

## Contributing

See [CONTRIBUTING.md](.github/CONTRIBUTING.md). Licensed under [Apache-2.0](LICENSE).
