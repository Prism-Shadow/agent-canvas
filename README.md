# AgentCanvas

English | [中文](README.zh.md)

Lets an AI agent answer with UI where text falls short: figures, charts, steps, choices, a small calculator. The model writes a few tags in its ordinary Markdown, and your app draws them while the reply streams.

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

## Repository

| Folder                  | What is in it                                                                      |
| ----------------------- | ---------------------------------------------------------------------------------- |
| `packages/agent-canvas` | the language, the renderer and the Skill, published as `@prismshadow/agent-canvas` |
| `integrations/`         | ready-made plugins for harnesses                                                   |
| `examples/`             | pages that play a recorded reply, with no model and no key                         |

The language comes first; the other folders arrive with their own pull requests.

## Contributing

See [CONTRIBUTING.md](.github/CONTRIBUTING.md). Licensed under [Apache-2.0](LICENSE).
