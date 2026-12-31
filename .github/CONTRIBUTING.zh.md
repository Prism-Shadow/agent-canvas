# 参与贡献

[English](CONTRIBUTING.md)

开发需要 Node 22 或更高版本和 pnpm（`corepack enable` 会给出正确的版本）。包本身可在 Node 20 和浏览器中运行。

```sh
pnpm install
pnpm build
pnpm typecheck && pnpm lint && pnpm format:check && pnpm test
pnpm check:package   # 在工作区之外安装打好的包
```

CI 运行同样的命令。所有改动都通过 pull request 提交，合并时压成一个提交。用户能察觉的改动，在 `CHANGELOG.md` 和 `CHANGELOG.zh.md` 的 `Unreleased` 下各加一行。

- **测试描述行为**：写读者、宿主或模型得到什么，而不是代码怎么组织。
- **回复不可信。** 其中的内容不能执行，不能变成原始 HTML，也不能引发请求。涉及这一点的改动要有一个尝试突破它的测试。
- **核心和渲染器不认识任何 harness。** 与某个 harness 有关的内容放在 `integrations/`。
- **保持小。** 新增组件要说明哪些回复需要它。
- 代码、注释和 pull request 用英文。有中文版（`*.zh.md`）的文档，两份一起改。

## 发布

仅供维护者。`@prismshadow/agent-canvas` 和插件 `@penguinharness/agent-canvas` 两个包用同一个版本号一起发布。先在两份更新日志中写好该版本的一节，并在 `packages/agent-canvas/package.json` 和 `integrations/penguin/package.json` 中设好版本号；合并后在 `main` 上推送标签 `v<版本号>`。工作流会构建、测试，先发布库再发布插件，并用更新日志生成 GitHub Release。如果中途失败，重新运行失败的 job 即可，已经在 npm 上的包会跳过。

如果 Skill 的正文自上次发布后有改动，还要提高 `integrations/penguin/tsup.config.ts` 中的 `SKILL_VERSION`（格式 `YYYY.MM.DD.N`）。只有这个版本号变大，PenguinHarness 才会向已安装该 Skill 的 Agent 提供新正文。

只有仓库变量 `NPM_RELEASES` 为 `on` 时该工作流才运行。第一次发布前，需在本仓库建好名为 `npm` 的 environment，并在 npm 上为两个包分别配置 [trusted publishing](https://docs.npmjs.com/trusted-publishers)：仓库 `Prism-Shadow/agent-canvas`，工作流 `release.yml`，环境 `npm`，并允许 `npm publish`（默认不允许）。配置后需在两天内完成第一次发布。该设置位于包自己的页面上，因此 npm 上还不存在的包名可能需要先手动发布第一个版本。
