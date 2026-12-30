/**
 * AgentCanvas as a PenguinHarness plugin, server half: what the plugin library lists, and the
 * replies as text for the command line and messaging. The web half is src/web.
 */
import { Bind, Component, Module } from "@prismshadow/penguin-core/plugin";
import type { Plugin } from "@prismshadow/penguin-core/plugin";
import { createTextStream } from "@prismshadow/agent-canvas";

@Component({
  contributes: {
    "PluginLibraryModule.cards": [
      {
        id: "agent-canvas.card",
        title: "AgentCanvas",
        titleZh: "AgentCanvas",
        descriptionZh:
          "让回复直接带上界面：关键数字、图表、步骤、表单和小计算器。智能体用几行标签写出，Web App 按当前主题绘制，命令行和消息渠道显示为可读文本。",
        shortDescription: "Replies with figures, charts, steps, forms and small calculators.",
        shortDescriptionZh: "让回复带上数字、图表、步骤、表单和小计算器。",
        category: "office-productivity",
        icon: "icon.svg",
        preinstall: true,
        quickStart: {
          prompt:
            "I put $500 a month into savings at 4% a year. Show how it grows over 20 years and let me change the amount.",
          promptZh: "我每月存 3000 元，年利率 2.5%。展示 20 年里怎么增长，并让我能调整每月金额。",
          skills: ["agent-canvas"],
        },
      },
    ],
    "PluginLibraryModule.skills": [
      { id: "agent-canvas.skill", name: "agent-canvas", path: "skills/agent-canvas" },
    ],
  },
})
export class AgentCanvasLibrary {}

/** The plugin's switch, which the web half names too. */
@Module({
  contributes: { "ReplyTextModule.plain": [{ id: "agent-canvas.plain", order: 50 }] },
})
export class AgentCanvasModule {
  @Bind("agent-canvas.plain") plain = {
    stream: (lang?: string) => createTextStream(lang === undefined ? {} : { lang }),
  };
}

export default { modules: [AgentCanvasLibrary, AgentCanvasModule] } satisfies Plugin;
