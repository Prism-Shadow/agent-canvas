/**
 * The Markdown a host gets when it brings none.
 * - Raw HTML is shown as text, never as elements.
 * - A link needs a web or mail address; a picture becomes a link, so nothing is loaded.
 * - While a reply streams, a mark that is only half there does not show.
 */
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Markdown } from "../../src/react/markdown.js";

const html = (text: string, streaming = false) =>
  renderToStaticMarkup(<Markdown text={text} streaming={streaming} />);

describe("untrusted text", () => {
  it("shows raw HTML as text", () => {
    const out = html(
      'Hello <img src="x" onerror="alert(1)"> <b>you</b>\n\n<script>alert(1)</script>',
    );
    expect(out).not.toMatch(/<(img|b|script)\b/);
    expect(out).toContain("&lt;script&gt;");
  });

  it("follows only web and mail addresses", () => {
    expect(html("[a](https://example.com)")).toContain('href="https://example.com/"');
    expect(html("[a](mailto:a@example.com)")).toContain('href="mailto:a@example.com"');
    for (const bad of [
      "javascript:alert(1)",
      "JaVaScRiPt:alert(1)",
      "data:text/html,x",
      "/local",
      "file:///etc",
    ])
      expect(html(`[a](${bad})`)).toBe('<div class="ac-prose"><p>a</p></div>');
  });

  it("loads no picture", () => {
    const out = html("![a cat](https://example.com/cat.png)");
    expect(out).not.toContain("<img");
    expect(out).toContain('href="https://example.com/cat.png"');
  });
});

describe("a reply that is arriving", () => {
  it.each([
    ["It costs **a lot", "<strong>a lot</strong>"],
    ["It costs **a lot*", "<strong>a lot</strong>"],
    ["Run `pnpm ins", "<code>pnpm ins</code>"],
    ["See [the guide](https://exam", "<p>See the guide</p>"],
    ["It costs **", "<p>It costs </p>"],
  ])("draws %s without its marks", (text, expected) => {
    expect(html(text, true)).toContain(expected);
  });

  it("leaves code alone", () => {
    expect(html("```js\nconst a = 2 **", true)).toContain("const a = 2 **");
  });
});
