import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  check,
  createTextStream,
  formAnswer,
  formatFigure,
  parse,
  resolve,
  toText,
  type FormNode,
  type Values,
} from "../src/index.js";

const reply = (name: string): string =>
  readFileSync(new URL(`./replies/${name}.md`, import.meta.url), "utf8");

describe("the plain-text form", () => {
  it("leaves prose as it is", () => {
    const text = "# Title\n\n- a\n- b\n\n```tsx\n<Card />\n```";
    expect(toText(`${text}\n`)).toBe(text);
  });

  it("says everything a reply says, without its tags", () => {
    expect(toText(reply("savings"))).toMatchInlineSnapshot(`
      "At $300 a month you reach about **$19,640** in five years, of which $1,640 is interest.

      **Five years of saving**

      Interest is added monthly

      - **Monthly amount**: $300 ($50–$1,000)
      - **Yearly rate**: 3.5% (0%–8%)

      - **Paid in**: $18,000
      - **After five years**: $19,640 (was $18,000, +$1,640)

      **Balance**

      | Year | With interest | Paid in |
      | --- | ---: | ---: |
      | 0 | $0 | $0 |
      | 1 | $3,658 | $3,600 |
      | 2 | $7,447 | $7,200 |
      | 3 | $11,370 | $10,800 |
      | 4 | $15,433 | $14,400 |
      | 5 | $19,640 | $18,000 |

      \`\`\`tsx
      <Card title="This is code and stays code">
      \`\`\`

      Two things move the result most:

      1. how early you start
      2. fees, which work like a lower rate

      **What next?**

      1. Compare accounts
      2. Add a one-time deposit

      Reply with one of these, or in your own words."
    `);
    expect(toText(reply("trip-zh"), { lang: "zh-CN" })).toMatchInlineSnapshot(`
      "三天两晚的杭州行程，人均大约 **1,400 元**，周二到周四出发最省。

      1. **第一天 · 西湖与断桥**
         下午到，先走湖边。

         - 断桥 → 白堤 → 平湖秋月
         - 晚饭在湖滨
      2. **第二天 · 灵隐寺**
         早上七点半前到，人少。
      3. **第三天 · 龙井村**
         中午返程。

      **花费**

      |  | 人均 |
      | --- | ---: |
      | 交通 | ¥420 |
      | 住宿 | ¥560 |
      | 餐饮 | ¥420 |

      **告诉我这些，我来细化**

      - **节奏**：____（轻松 / 紧凑）
      - **人数**：2 人
      - **出发日期**：____

      请逐行回答。"
    `);
  });

  it.each(["savings", "trip-zh", "broken"])(
    "%s: printing it while it arrives gives the same text",
    (name) => {
      const text = reply(name);
      for (const size of [1, 7, 40]) {
        const stream = createTextStream();
        let out = "";
        for (let i = 0; i < text.length; i += size) out += stream.push(text.slice(i, i + size));
        expect(out + stream.end()).toBe(toText(text));
      }
    },
  );

  it("shows a value before as it is written when there is no difference to work out", () => {
    expect(toText('<Stat label="Run" value="29:40" from="34:00" />')).toBe(
      "- **Run**: 29:40 (was 34:00)",
    );
    expect(toText('<Stat label="Reply" value={5.4} from={3.1} unit="h" />')).toBe(
      "- **Reply**: 5.4 h (was 3.1 h, +2.3 h)",
    );
  });

  it("leaves out a block whose tag is cut off by the end of the text", () => {
    const text = 'Three nights.\n\n<Stat label="Total" value={540} format="usd" />';
    for (let end = 16; end < text.length; end++) {
      expect(toText(text.slice(0, end))).toBe("Three nights.");
    }
  });

  it("prints prose at once and a block when it is complete", () => {
    const stream = createTextStream();
    expect(stream.push("Hello wor")).toBe("Hello wor");
    expect(stream.push('ld.\n\n<Stat label="A"')).toBe("ld.");
    expect(stream.push(" value={1} />")).toBe("\n\n- **A**: 1");
  });

  it("waits with a block that uses a name declared further on", () => {
    const text = '<Stat label="A" value={n} />\n\nText\n\n<State n={4} />\n\nEnd';
    const stream = createTextStream();
    expect(stream.push(text.slice(0, 40))).toBe("");
    expect(stream.push(text.slice(40)) + stream.end()).toBe("- **A**: 4\n\nText\n\nEnd");
  });
});

describe("the range of a slider", () => {
  it("has its unit once, and a currency sign on both ends", () => {
    const slider = (unit: string): string =>
      toText(`<Slider label="A" name="a" min={1} max={12} value={6} unit="${unit}" />`);
    expect(slider("visits")).toBe("- **A**: 6 visits (1–12 visits)");
    expect(slider("%")).toBe("- **A**: 6% (1–12%)");
    expect(slider("$/h")).toBe("- **A**: $6/h ($1–$12/h)");
  });
});

describe("its language", () => {
  it("is the one of the reply", () => {
    expect(toText('Your share.\n\n<Slider label="Tip" name="t" max={30} value={18} />')).toBe(
      "Your share.\n\n- **Tip**: 18 (0–30)",
    );
    expect(toText('每人应付。\n\n<Slider label="小费" name="t" max={30} value={18} />')).toBe(
      "每人应付。\n\n- **小费**：18（0–30）",
    );
  });

  it("is not Chinese for a few names in it, nor English for a few terms", () => {
    const stat = '<Stat label="A" value={2} from={1} />';
    expect(toText(`Try 北京 and 上海 on your next trip.\n\n${stat}`)).toContain("was 1");
    expect(toText(`房贷按 LPR 定价，每年调整一次。\n\n${stat}`)).toContain("之前 1");
  });
});

describe("the answer of a form", () => {
  const answer = (text: string, changed: Values, lang?: string): string =>
    formAnswer(resolve(parse(text), changed).nodes[0] as FormNode, lang);

  it("adds no colon to a question", () => {
    const text = `<Form>\n<Input label="What is it?" name="a" />\n<Input label="几个人？" name="b" />\n</Form>`;
    expect(answer(text, { a: "A pen", b: "3 个" })).toBe("What is it? A pen\n几个人？3 个");
  });

  it("has one line for each answer", () => {
    const text = `<Form>
  <Input label="Name:" name="who" />
  <Input label="Not filled in" name="empty" />
  <Row><Choice label="Days" name="days" multiple options={["Mon", "Tue", "Wed"]} /></Row>
  <Slider label="Budget" name="budget" min={0} max={500} value={100} format="usd" />
</Form>`;
    expect(answer(text, { who: "Ann\nLee", days: ["Wed", "Mon"] })).toBe(
      "Name: Ann Lee\nDays: Mon, Wed\nBudget: $100",
    );
    expect(answer(text, { who: "安", days: ["Mon"] }, "zh")).toBe(
      "Name：安\nDays：Mon\nBudget：$100",
    );
  });

  it("is empty while there is none", () => {
    expect(answer('<Form><Input label="Name" name="who" /></Form>', {})).toBe("");
  });
});

describe("a figure", () => {
  it.each([
    [1234.5, {}, "en", "1,234.5"],
    [1234, { format: "usd" }, "en", "$1,234"],
    [12.5, { format: "usd" }, "en", "$12.50"],
    [-3, { format: "cny" }, "zh", "−¥3"],
    [12, { format: "percent" }, "en", "12%"],
    [0.125, { format: "ratio" }, "en", "12.5%"],
    [1_250_000, { format: "compact" }, "en", "1.3M"],
    [3, { unit: "days" }, "en", "3 days"],
    [3, { unit: "天" }, "zh", "3 天"],
    [120, { unit: "$" }, "en", "$120"],
    [-4.5, { unit: "€/h" }, "en", "−€4.5/h"],
    [18.1, { unit: "¢/kWh" }, "en", "18.1¢/kWh"],
    [120, { format: "usd", unit: "$" }, "en", "$120"],
    [0.1 + 0.2, {}, "en", "0.3"],
    [0.0012, {}, "en", "0.0012"],
    [Number.NaN, {}, "en", "—"],
    [5, {}, "not a language", "5"],
  ])("%d %o in %s is %s", (value, figure, lang, expected) => {
    expect(formatFigure(value, figure, lang)).toBe(expected);
  });
});

describe("check", () => {
  it("finds nothing in a good reply", () => {
    expect(check(reply("savings"))).toEqual([]);
    expect(check(reply("trip-zh"))).toEqual([]);
  });

  it("names each mistake with its line and what to write instead", () => {
    expect(
      check(reply("broken")).map((i) => `${i.line} ${i.level} ${i.block ?? "-"}: ${i.message}`),
    ).toMatchInlineSnapshot(`
      [
        "3 error Card: the text of \`title\` has no closing quote",
        "3 error Card: it is never closed; write </Card> where it ends",
        "5 warning Stat: the value of \`value\` has a bracket that is not closed",
        "5 warning Stat: \`colour\` has no effect; it takes label, value, from, better, note, format, unit, show",
        "6 error -: there is no block <Metric>; there are Card, Row, Stat, Chart, Steps, Step, Callout, Details, Slider, Input, Choice, Form, Terminal, State",
        "7 warning Chart: \`type\` has no effect; it takes kind, title, x, series, xLabel, format, unit, show",
        "8 warning Card: \`{rent +}\` is shown as text: it ends too early",
        "8 error -: in the text of a block, nothing is called \`missing\`; declare it with a control or <State missing={…} />, or put text in quotes",
        "10 error Callout: it is never closed; write </Callout> where it ends",
        "10 warning Callout: \`tone\` is one of info, success, warning, danger",
      ]
    `);
  });

  it("names a control that does not say what it asks", () => {
    const options = 'options={["x", "y"]}';
    expect(check(`<Choice ask ${options} />`)).toMatchObject([{ level: "error", block: "Choice" }]);
    expect(check(`<Choice ask="Which one?" ${options} />`)).toEqual([]);
    expect(check('<Form><Input name="a" /></Form>')).toMatchObject([{ block: "Input" }]);
  });

  it("warns of a blank line inside a tag", () => {
    expect(check('<Stat label="A"\n\n value={1} />')).toMatchObject([{ level: "warning" }]);
  });

  it("says that a block in the middle of a line is not drawn", () => {
    expect(check("- <Stat label='A' value={1} />")).toMatchObject([{ block: "Stat", line: 1 }]);
    expect(check("Write `<Stat label='A' />` for a figure.")).toEqual([]);
  });
});
