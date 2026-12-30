/**
 * Markdown as elements, for hosts that bring no renderer of their own. The text is untrusted: raw
 * HTML is shown as text, a link needs a safe address, and a picture becomes a link to it, so that
 * nothing is loaded by looking at a reply.
 */
import { memo, useMemo } from "react";
import type { ReactNode } from "react";
import { lexer } from "marked";
import type { MarkedToken, Token, Tokens } from "marked";
import type { MarkdownProps } from "./host.js";

const ENTITIES: Record<string, string> = {
  "&amp;": "&",
  "&lt;": "<",
  "&gt;": ">",
  "&quot;": '"',
  "&#39;": "'",
  "&nbsp;": "\u00a0",
};
const plain = (text: string) => text.replace(/&(?:amp|lt|gt|quot|#39|nbsp);/g, (e) => ENTITIES[e]!);

/** The address of a link if it may be followed. */
export function safeHref(href: string): string | undefined {
  try {
    const url = new URL(href);
    return ["http:", "https:", "mailto:"].includes(url.protocol) ? url.href : undefined;
  } catch {
    return undefined;
  }
}

function Link({ href, children }: { href: string; children: ReactNode }): ReactNode {
  const safe = safeHref(href);
  if (safe === undefined) return children;
  return (
    <a href={safe} target="_blank" rel="noopener noreferrer">
      {children}
    </a>
  );
}

/** Closes what the last words have opened, so that no mark shows while its text is arriving. */
export function mend(text: string): string {
  const start = text.lastIndexOf("\n\n") + 1;
  let last = text
    .slice(start)
    .replace(/!?\[([^\]\n]*)(?:\]\([^)\n]*)?$/, "$1")
    .replace(/(^|[^*\w`])[*_`~]+$/, "$1");
  if (/^\s*(```|~~~)/m.test(last)) return text;
  if ((last.match(/`/g) ?? []).length % 2 === 1) last += "`";
  else if ((last.match(/\*\*/g) ?? []).length % 2 === 1) last = `${last.replace(/\*$/, "")}**`;
  return text.slice(0, start) + last;
}

const all = (tokens: readonly Token[] | undefined): ReactNode =>
  tokens?.map((token, i) => <One key={i} token={token} />);

function Table({ token }: { token: Tokens.Table }): ReactNode {
  const cell = (Tag: "th" | "td") => (each: Tokens.TableCell, i: number) => (
    <Tag key={i} style={each.align ? { textAlign: each.align } : undefined}>
      {all(each.tokens)}
    </Tag>
  );
  return (
    <div className="ac-table">
      <table>
        <thead>
          <tr>{token.header.map(cell("th"))}</tr>
        </thead>
        <tbody>
          {token.rows.map((row, i) => (
            <tr key={i}>{row.map(cell("td"))}</tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function List({ token }: { token: Tokens.List }): ReactNode {
  const Tag = token.ordered ? "ol" : "ul";
  return (
    <Tag start={token.ordered && token.start !== "" ? token.start : undefined}>
      {token.items.map((item, i) => (
        <li key={i} data-task={item.task || undefined}>
          {item.task && <input type="checkbox" checked={item.checked ?? false} readOnly disabled />}
          {all(item.tokens.filter((each) => each.type !== "checkbox"))}
        </li>
      ))}
    </Tag>
  );
}

function One({ token: any }: { token: Token }): ReactNode {
  const token = any as MarkedToken;
  switch (token.type) {
    case "paragraph":
      return <p>{all(token.tokens)}</p>;
    case "heading": {
      const Tag = `h${token.depth}` as "h1";
      return <Tag>{all(token.tokens)}</Tag>;
    }
    case "list":
      return <List token={token} />;
    case "table":
      return <Table token={token} />;
    case "blockquote":
      return <blockquote>{all(token.tokens)}</blockquote>;
    case "code":
      return (
        <pre>
          <code>{token.text}</code>
        </pre>
      );
    case "codespan":
      return <code>{token.text}</code>;
    case "strong":
      return <strong>{all(token.tokens)}</strong>;
    case "em":
      return <em>{all(token.tokens)}</em>;
    case "del":
      return <del>{all(token.tokens)}</del>;
    case "br":
      return <br />;
    case "hr":
      return <hr />;
    case "link":
      return <Link href={token.href}>{all(token.tokens)}</Link>;
    case "image":
      return <Link href={token.href}>{token.text || token.href}</Link>;
    case "text":
      return "tokens" in token && token.tokens ? all(token.tokens) : plain(token.text);
    case "escape":
    case "html":
      return plain(token.text);
    default:
      return null;
  }
}

export const Markdown = memo(function Markdown({ text, streaming }: MarkdownProps): ReactNode {
  const tokens = useMemo(() => lexer(streaming ? mend(text) : text), [text, streaming]);
  return <div className="ac-prose">{all(tokens)}</div>;
});
