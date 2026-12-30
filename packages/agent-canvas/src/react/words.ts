/** The few words of our own. Everything else in a reply is the model's. */
const EN = {
  source: "Source",
  asOf: (date: string) => `as of ${date}`,
  from: (figure: string) => `from ${figure}`,
  points: "pts",
  send: "Send",
  choose: "Choose",
  table: "Table",
  chart: "Chart",
  series: (n: number) => `Series ${n}`,
  joined: ", ",
};

export type Words = typeof EN;

const ZH: Words = {
  source: "来源",
  asOf: (date) => `截至 ${date}`,
  from: (figure) => `原为 ${figure}`,
  points: "个百分点",
  send: "发送",
  choose: "请选择",
  table: "表格",
  chart: "图表",
  series: (n) => `系列 ${n}`,
  joined: "、",
};

export const wordsOf = (lang: string): Words => (/^zh\b/i.test(lang) ? ZH : EN);
