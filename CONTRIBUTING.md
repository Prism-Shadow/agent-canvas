# Contributing

You need Node 22 or later to work on it, and pnpm (`corepack enable` gives you the right version). The package itself runs on Node 20 and in browsers.

```sh
pnpm install
pnpm build
pnpm typecheck && pnpm lint && pnpm format:check && pnpm test
pnpm check:package   # installs the packed archive outside the workspace
```

CI runs the same commands. Every change goes through a pull request.

- **Tests describe behaviour**: what a reader, a host or a model gets, not how the code is arranged.
- **A reply is untrusted.** Nothing in it may run, become raw HTML or cause a request. A change that touches this needs a test that tries.
- **The core and the renderer know no harness.** Anything about one harness belongs in `integrations/`.
- **Keep it small.** The package has no runtime dependencies. For a new block, say which replies need it.
- Code, comments and pull requests are in English. `README.md` has a Chinese version; change both.
