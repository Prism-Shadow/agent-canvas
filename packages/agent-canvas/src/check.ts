/** What an author should fix in a reply, in the order it stands there. */
import { parse, type Tree } from "./parse.js";
import { resolveTree } from "./resolve.js";
import type { Issue } from "./types.js";

export function check(source: string): Issue[] {
  const tree = parse(source) as Tree;
  const issues = [...tree.issues];
  resolveTree(tree, {}, (at, message, level = "error") => {
    const block = at.type === "block" ? { block: at.name } : {};
    issues.push({ level, line: at.line, ...block, message });
  });
  return issues.sort((a, b) => a.line - b.line);
}
