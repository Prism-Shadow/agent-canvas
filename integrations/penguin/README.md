# AgentCanvas for PenguinHarness

The plugin that draws [AgentCanvas](https://github.com/Prism-Shadow/agent-canvas) in [PenguinHarness](https://github.com/Prism-Shadow/penguin-harness). An Agent that has it writes figures, charts, steps, forms and small calculators as tags in its reply. The Web App draws them in the theme that is on; the command line and the messaging channels show them as text.

## Use

Start a conversation with the Agent and ask for something with numbers in it. An Agent made before the plugin was installed is offered it above the message box; where the older A2UI Skill is installed, one click puts AgentCanvas in its place and keeps a copy of the old one. For any other Agent, open the plugin library and add it there. What you pick in a question goes into the message box, and you send it.

## How it fits in

| Part                                                                 | Slot of PenguinHarness                                  |
| -------------------------------------------------------------------- | ------------------------------------------------------- |
| [`src/web`](src/web), [`src/reply.tsx`](src/reply.tsx) draw a reply  | `ChatModule.replyRenderers`                             |
| [`src/theme.css`](src/theme.css) maps the app's theme                | the app's `--ui-*` variables                            |
| [`src/index.ts`](src/index.ts) gives a reply as text, lists the card | `ReplyTextModule.plain`, `PluginLibraryModule`          |
| [`src/web/offer.ts`](src/web/offer.ts) offers it to older Agents     | `ChatModule.pluginOffers`                               |
| the Skill                                                            | a copy of `packages/agent-canvas/skills`, made at build |

What a reader entered is kept in the browser for the last 100 replies.

## Build

```sh
pnpm build
pnpm --dir integrations/penguin pack
```
