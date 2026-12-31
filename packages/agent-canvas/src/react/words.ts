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
};

export const wordsOf = (lang: string): Words => (/^zh\b/i.test(lang) ? ZH : EN);
