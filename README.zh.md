# AgentCanvas

[English](README.md) | 中文

让 AI Agent 在文字不够用的地方用界面回答：数字、图表、步骤、选项、小计算器、用来登录的终端。模型在普通 Markdown 里写几个标签，你的应用边接收边绘制。

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/shops-zh-dark.png" />
  <img src="docs/images/shops-zh-light.png" alt="回复里的一张卡片：三家门店的营业额与变化、两个月的柱状图和一条提醒" width="640" />
</picture>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/bill-dark.png" />
  <img src="docs/images/bill-light.png" alt="回复里的一张卡片：账单金额、小费与人数两个滑块，以及每人应付的金额" width="640" />
</picture>

两张图都是小模型的真实回答，问题分别是“三个门店哪家值得注意？”和“帮我做一个分摊餐费的工具”。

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

**在 React 里。** 一个组件绘制整条回复，正文也在内。把目前收到的文字交给它即可。

```tsx
import { AgentCanvas } from "@prismshadow/agent-canvas/react";
import "@prismshadow/agent-canvas/style.css";

<AgentCanvas text={reply} streaming={streaming} onSay={setDraft} />;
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

**没有屏幕时。** 语言核心不需要页面：

```ts
import { check, createTextStream, toText } from "@prismshadow/agent-canvas";

const reply = `三晚在预算之内。

<Card title="京都酒店">
  <Slider label="晚数" name="nights" min={1} max={10} value={3} />
  <Stat label="总价" value={nights * 1200} format="cny" />
</Card>`;

// 用于终端、聊天渠道、复制或朗读。
console.log(toText(reply));

// 回复边到达边输出，结果相同。
const text = createTextStream();
for (const delta of reply.match(/.{1,8}/gs)) process.stdout.write(text.push(delta));
process.stdout.write(text.end());

// 需要修正之处及其行号；没有问题时为空。
console.log(check(reply));
```

`parse` 和 `resolve` 给出每个组件算好的值，供你自己的渲染器使用。在命令行中，`agent-canvas check <文件>` 与 `check` 作用相同。

**由读者自己运行的命令。** 有些步骤只能由他本人完成：登录、输入密码或验证码。写下 `<Terminal title="登录 GitHub" command="gh auth login" />`，回复里就会出现一个终端。命令由你来运行，地点与你的 Agent 运行自己命令的地方相同；没有提供 `terminal` 时，读者可以复制命令。

```tsx
import type { TerminalHost } from "@prismshadow/agent-canvas/react";

const terminal: TerminalHost = {
  // 只会由读者自己的点击触发，命令与他看到的完全一致。
  async start(command, { columns, rows }, on) {
    const pty = await openPty(command, columns, rows); // 由你实现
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

他输入的内容和命令的输出都留在卡片里，由他决定是否发送。谁可以运行命令，请在服务器上再检查一次，因为页面上的请求可以伪造。接口的其余部分见[设计文档](docs/design.md)，`examples/terminal.html` 提供了一台模拟的机器可供试用。

**教会模型这门语言**：把 `node_modules/@prismshadow/agent-canvas/skills/agent-canvas` 放到你的 Agent 读取 Skill 的位置，或把其中 `SKILL.md` 的正文放进系统提示词。

**外观**跟随 `color-scheme`。要和你的应用一致，在外层任意元素上设置变量，例如 `--ac-accent`、`--ac-surface`、`--ac-radius`，完整列表见[设计文档](docs/design.md)。

想看实际效果，运行 `pnpm install && pnpm build && pnpm --dir examples dev`。

## 仓库结构

| 目录                    | 内容                                                     |
| ----------------------- | -------------------------------------------------------- |
| `packages/agent-canvas` | 语言、渲染器与 Skill，发布为 `@prismshadow/agent-canvas` |
| `integrations/`         | 面向各个 harness 的现成插件                              |
| `examples/`             | 播放录制回复的示例页，不需要模型和密钥                   |

目前有 PenguinHarness 的插件：[`integrations/penguin`](integrations/penguin)。

## 参与贡献

见 [CONTRIBUTING.md](.github/CONTRIBUTING.zh.md)。以 [Apache-2.0](LICENSE) 许可发布。
