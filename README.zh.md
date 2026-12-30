# AgentCanvas

[English](README.md) | 中文

让 AI Agent 在文字不够用的地方用界面回答：数字、图表、步骤、选项、小计算器。模型在普通 Markdown 里写几个标签，你的应用边接收边绘制。

> **早期开发中。** 尚未发布到 npm，名称仍可能调整。

## 适合谁

任何需要展示模型回复的应用：聊天应用、Agent harness、客服组件、内部工具。不限定模型、框架或服务端。

- **应用现在显示 Markdown：** 加上渲染器，把 Skill 交给模型，回复里就能带界面块。
- **有些地方画不了界面：** 终端、消息渠道或读屏软件得到的是同一条回复的纯文字形式。

## 工作方式

1. **模型从一份简短的 Skill 学会这门语言**，用到时才读。
2. **它在 Markdown 里写标签**，正文仍是正文。
3. **解析器能读回复的任意一段开头**，所以界面块边写边出现。写错一处只影响一个属性，不影响整条回复。
4. **渲染器把它画出来**，画不了的地方由纯文字形式说清楚。

回复只是数据：不运行脚本，不带自己的 HTML，也不从网络加载任何内容。

## 使用

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/savings-dark.png" />
  <img src="docs/images/savings-light.png" alt="一条关于储蓄的回复：先是文字，然后是一张卡片，里面有三个数字、一张折线图和三个可以改变它们的滑块" width="720" />
</picture>

**在 React 里。** 一个组件绘制整条回复，正文也在内。把目前收到的文字交给它即可。

```tsx
import { AgentCanvas } from "@prismshadow/agent-canvas/react";
import "@prismshadow/agent-canvas/style.css";

<AgentCanvas text={reply} streaming={streaming} onSay={setDraft} lang="zh" />;
```

读者在表单或问题里给出的回答会传给 `onSay`。你可以放进输入框，也可以直接发送。不传它时，问题不能作答，数字、图表和计算器照常可用。

**在其他页面里。** 用法相同，不需要自己引入 React。

```js
import { mount } from "@prismshadow/agent-canvas/dom";
import "@prismshadow/agent-canvas/style.css";

const canvas = mount(document.querySelector("#reply"), { onSay: send });
canvas.update(textSoFar, true); // 后面还有
canvas.update(wholeText);
```

**没有屏幕时。** `@prismshadow/agent-canvas` 的 `toText(reply)` 把回复变成普通 Markdown，边收边显示时用 `createTextStream()`。

**外观**跟随 `color-scheme`。要和你的应用一致，在外层任意元素上设置变量，例如 `--ac-accent`、`--ac-surface`、`--ac-radius`，完整列表见[设计文档](docs/design.md)。

想看实际效果，运行 `pnpm install && pnpm build && pnpm --dir examples dev`。

## 使用

渲染器还在路上。没有它也能用的部分：

```ts
import { check, createTextStream, toText } from "@prismshadow/agent-canvas";

const reply = `三晚在预算之内。

<Card title="京都酒店">
  <Slider label="晚数" name="nights" min={1} max={10} value={3} />
  <Stat label="总价" value={nights * 1200} format="cny" />
</Card>`;

// 用于终端、聊天渠道、复制或朗读。
console.log(toText(reply, { lang: "zh" }));

// 回复边到达边输出，结果相同。
const text = createTextStream({ lang: "zh" });
for (const delta of reply.match(/.{1,8}/gs)) process.stdout.write(text.push(delta));
process.stdout.write(text.end());

// 需要修正之处及其行号；没有问题时为空。
console.log(check(reply));
```

`parse` 和 `resolve` 给出每个组件算好的值，供你自己的渲染器使用。在命令行中，`agent-canvas check <文件>` 与 `check` 作用相同。

**教会模型这门语言**：把 `node_modules/@prismshadow/agent-canvas/skills/agent-canvas` 放到你的 Agent 读取 Skill 的位置，或把其中 `SKILL.md` 的正文放进系统提示词。

## 仓库结构

| 目录                    | 内容                                                     |
| ----------------------- | -------------------------------------------------------- |
| `packages/agent-canvas` | 语言、渲染器与 Skill，发布为 `@prismshadow/agent-canvas` |
| `integrations/`         | 面向各个 harness 的现成插件                              |
| `examples/`             | 播放录制回复的示例页，不需要模型和密钥                   |

语言部分最先完成，其余目录随各自的 PR 加入。

## 参与贡献

见 [CONTRIBUTING.md](.github/CONTRIBUTING.zh.md)。以 [Apache-2.0](LICENSE) 许可发布。
