/** The few words of our own. Everything else in a reply is the model's. */
const EN = {
  evidence: (source?: string, date?: string) => {
    if (source === undefined) return date === undefined ? "" : `As of ${date}`;
    return `Source: ${source}${date === undefined ? "" : `, as of ${date}`}`;
  },
  from: (figure: string) => `from ${figure}`,
  points: "pts",
  send: "Send",
  choose: "Choose",
  table: "Table",
  chart: "Chart",
  series: (n: number) => `Series ${n}`,
  joined: ", ",
  command: "Command",
  terminal: "Terminal. Shift+Tab leaves it.",
  keys: "Keys",
  run: "Run",
  runAgain: "Run again",
  stop: "Stop",
  copy: "Copy",
  copied: "Copied",
  hidden: (names: string) => `It cannot run: it has characters that are not visible (${names}).`,
  removeHidden: "Remove them",
  opens: "Open",
  noScreen: "The terminal could not be loaded, so the command was stopped.",
  ended: (reason: string, code: number | null) =>
    reason === "stopped"
      ? "Stopped"
      : reason === "lost"
        ? "Ended. Its result is not known."
        : code === 0
          ? "Done"
          : code === null
            ? "Ended"
            : `Ended with code ${code}`,
  goOn: "Continue",
  withOutput: "Continue with the output",
  output: "This is what the agent gets. Take out what it should not see.",
  cancel: "Cancel",
  /** What the agent is told. `command` is its own; `changed` says that another one was run. */
  report: (command: string, changed: boolean, reason: string, code: number | null) => {
    const what = changed ? "I ran a command of my own in the terminal" : `I ran ${command}`;
    if (reason === "stopped") return `${what} and stopped it.`;
    if (reason === "lost") return `${what}. How it ended is not known.`;
    return code === null ? `${what}. It ended.` : `${what}. It ended with code ${code}.`;
  },
  theCommand: "the command in the terminal",
  printed: "It printed:",
};

export type Words = typeof EN;

const ZH: Words = {
  evidence: (source, date) =>
    [source !== undefined && `来源：${source}`, date !== undefined && `截至 ${date}`]
      .filter(Boolean)
      .join("，"),
  from: (figure) => `之前 ${figure}`,
  points: "个百分点",
  send: "发送",
  choose: "请选择",
  table: "表格",
  chart: "图表",
  series: (n) => `系列 ${n}`,
  joined: "、",
  command: "命令",
  terminal: "终端。按 Shift+Tab 离开。",
  keys: "按键",
  run: "运行",
  runAgain: "再次运行",
  stop: "停止",
  copy: "复制",
  copied: "已复制",
  hidden: (names) => `无法运行：命令中有看不见的字符（${names}）。`,
  removeHidden: "去掉这些字符",
  opens: "打开",
  noScreen: "终端未能加载，命令已停止。",
  ended: (reason, code) =>
    reason === "stopped"
      ? "已停止"
      : reason === "lost"
        ? "已结束，结果未知"
        : code === 0
          ? "已完成"
          : code === null
            ? "已结束"
            : `已结束，退出码 ${code}`,
  goOn: "继续",
  withOutput: "附上输出并继续",
  output: "以下内容会发给智能体，可以先删去不想让它看到的部分。",
  cancel: "取消",
  report: (command, changed, reason, code) => {
    const what = changed ? "我在终端里运行了自己输入的命令" : `我运行了 ${command}`;
    if (reason === "stopped") return `${what}，中途停止了。`;
    if (reason === "lost") return `${what}，结果未知。`;
    return code === null ? `${what}，已结束。` : `${what}，已结束，退出码 ${code}。`;
  },
  theCommand: "终端里的命令",
  printed: "输出：",
};

export const wordsOf = (lang: string): Words => (/^zh\b/i.test(lang) ? ZH : EN);
