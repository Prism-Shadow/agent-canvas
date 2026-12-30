/** The language of a reply, told from its own words. The app around it may speak another one. */

/** What people read of a block. `name` is not here: that of a control is only for expressions. */
const READ = new Set([
  "text",
  "title",
  "subtitle",
  "label",
  "description",
  "note",
  "placeholder",
  "submit",
]);

/** Counts the words of a reply as it grows; of Chinese, which has no spaces, the characters. */
export class Script {
  private han = 0;
  private words = 0;
  private kana = false;

  read(part: unknown): this {
    if (typeof part !== "object" || part === null) return this;
    for (const [key, value] of Object.entries(part)) {
      if (typeof value === "string") {
        if (READ.has(key)) this.count(value);
      } else this.read(value);
    }
    return this;
  }

  private count(text: string): void {
    this.han += text.match(/\p{Script=Han}/gu)?.length ?? 0;
    this.words += text.match(/\p{Script=Latin}+/gu)?.length ?? 0;
    this.kana ||= /[\p{Script=Hiragana}\p{Script=Katakana}]/u.test(text);
  }

  get lang(): "en" | "zh" {
    return this.han > this.words && !this.kana ? "zh" : "en";
  }
}

export const langOf = (part: unknown): "en" | "zh" => new Script().read(part).lang;
