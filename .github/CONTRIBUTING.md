# Contributing

[中文版](CONTRIBUTING.zh.md)

You need Node 22 or later to work on it, and pnpm (`corepack enable` gives you the right version). The package itself runs on Node 20 and in browsers.

```sh
pnpm install
pnpm build
pnpm typecheck && pnpm lint && pnpm format:check && pnpm test
pnpm check:package   # installs the packed archive outside the workspace
```

CI runs the same commands. Every change goes through a pull request, which is squashed when it is merged. A change that a user notices gets a line under `Unreleased` in `CHANGELOG.md` and `CHANGELOG.zh.md`.

- **Tests describe behaviour**: what a reader, a host or a model gets, not how the code is arranged.
- **A reply is untrusted.** Nothing in it may run, become raw HTML or cause a request. A change that touches this needs a test that tries.
- **The core and the renderer know no harness.** Anything about one harness belongs in `integrations/`.
- **Keep it small.** The package has no runtime dependencies. For a new block, say which replies need it.
- Code, comments and pull requests are in English. Where a document has a Chinese version (`*.zh.md`), change both.

## Releasing

For maintainers. Both packages, `@prismshadow/agent-canvas` and the plugin `@penguinharness/agent-canvas`, are released together under one version. Give the version its section in both changelogs and set it in `packages/agent-canvas/package.json` and `integrations/penguin/package.json`, merge that, then push the tag `v<version>` on `main`. The workflow builds, tests, publishes the library and then the plugin, and makes the GitHub release from the changelog. If it fails half way, run the failed job again; what is on npm already is left alone.

If the text of the Skill has changed since the last release, raise `SKILL_VERSION` in `integrations/penguin/tsup.config.ts` too (`YYYY.MM.DD.N`). PenguinHarness offers the new text to Agents that have the Skill only when this version is higher.

The workflow runs only while the repository variable `NPM_RELEASES` is `on`. Before the first release, set up the environment `npm` in this repository and, on npm, [trusted publishing](https://docs.npmjs.com/trusted-publishers) for each of the two packages: repository `Prism-Shadow/agent-canvas`, workflow `release.yml`, environment `npm`, with `npm publish` allowed, which is not the default. npm wants the first publish within two days of that. The setting is on the page of a package, so a name that is not on npm yet may need its first version published by hand.
