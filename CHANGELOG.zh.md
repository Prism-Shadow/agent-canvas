# 更新日志

[English](CHANGELOG.md)

## Unreleased

- 语言核心：`parse`、`resolve`、`check`、纯文本形式（`toText`、`createTextStream`）、`formAnswer` 与 `formatFigure`。
- 教模型使用它的 Skill，以及命令 `agent-canvas check <文件>`。
- 渲染器：React 用 `<AgentCanvas>`，其他页面用 `mount`；一套外观覆盖浅色与深色，宿主可用变量调整。
- 播放回复的示例，以及一页展示所有块的所有状态。
- PenguinHarness 插件 `@penguinharness/agent-canvas`：在 Web App 中按当前主题绘制回复，并为命令行和消息渠道提供文本形式。
