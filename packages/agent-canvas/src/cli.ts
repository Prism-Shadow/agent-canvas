#!/usr/bin/env node
/** `agent-canvas check <file>`: what to fix in a reply, for people and for models. */
import { readFileSync } from "node:fs";
import { check, toText } from "./index.js";

const HELP = `Usage:
  agent-canvas check <file>   say what to fix in a reply; "-" reads standard input
  agent-canvas text <file>    print the reply as plain text, without its tags
`;

function read(file: string): string | null {
  try {
    return readFileSync(file === "-" ? 0 : file, "utf8");
  } catch (error) {
    process.stderr.write(`cannot read ${file}: ${(error as Error).message}\n`);
    return null;
  }
}

function main([command, file]: readonly string[]): number {
  if (command === "--help" || command === "-h") {
    process.stdout.write(HELP);
    return 0;
  }
  if (file === undefined || (command !== "check" && command !== "text")) {
    process.stderr.write(HELP);
    return 2;
  }
  const source = read(file);
  if (source === null) return 2;
  if (command === "text") {
    process.stdout.write(`${toText(source)}\n`);
    return 0;
  }
  const issues = check(source);
  for (const { line, level, block, message } of issues) {
    process.stdout.write(
      `line ${line}: ${level}: ${block === undefined ? "" : `<${block}> `}${message}\n`,
    );
  }
  if (issues.length === 0) process.stdout.write("No problems.\n");
  return issues.some(({ level }) => level === "error") ? 1 : 0;
}

process.exitCode = main(process.argv.slice(2));
