# AgentCanvas for PenguinHarness

The plugin that draws [AgentCanvas](https://github.com/Prism-Shadow/agent-canvas) in [PenguinHarness](https://github.com/Prism-Shadow/penguin-harness). An Agent that has it writes figures, charts, steps, forms and small calculators as tags in its reply. The Web App draws them in the theme that is on; the command line and the messaging channels show them as text.

## Use

Start a conversation with the Agent and ask for something with numbers in it. To give the plugin to another Agent, open the plugin library and add it there. What you pick in a question goes into the message box, and you send it.

## How it fits in

| Part                                                                 | Slot of PenguinHarness                                  |
| -------------------------------------------------------------------- | ------------------------------------------------------- |
| [`src/web`](src/web), [`src/reply.tsx`](src/reply.tsx) draw a reply  | `ChatModule.replyRenderers`                             |
| [`src/theme.css`](src/theme.css) maps the app's theme                | the app's `--ui-*` variables                            |
| [`src/index.ts`](src/index.ts) gives a reply as text, lists the card | `ReplyTextModule.plain`, `PluginLibraryModule`          |
| the Skill                                                            | a copy of `packages/agent-canvas/skills`, made at build |

What a reader entered is kept in the browser for the last 100 replies.

`<Terminal>` runs in the app's own terminal, `ReplyBodyProps.terminal`: where the Agent's commands run, with its folder, variables and sandbox. An app without it, a shared recording or a conversation with another Agent inside shows the command to copy.

## Build

```sh
pnpm build
pnpm --dir integrations/penguin pack
```
