# Working in this repository

AgentCanvas draws UI from tags in a model's Markdown reply. `docs/design.md` is the authority: when the code and the design differ, settle the design first. Read [CONTRIBUTING.md](.github/CONTRIBUTING.md) for the commands and the rules every change follows. Beyond those:

- **This repository is public.** No keys, names, private hosts, paths of a machine, or text from a real conversation; not in tests, commits or screenshots either.
- **No harness in the package.** `packages/` imports nothing of a host and never names one.
- **The core has no DOM and no Node types.** It runs in both.
- **Few parts.** Before adding a block, an attribute, an option or a dependency, look for what can go. The Skill is read by a model on every use: each line has to earn its place.
- **Text in the UI** exists in English and Chinese; give both.
- **Object names are SHA-256.** Workflows need `actions/checkout` 6.0.3 or later.
- Work on a branch, open a pull request, merge only when a maintainer said so. Never publish to npm or push a tag.
