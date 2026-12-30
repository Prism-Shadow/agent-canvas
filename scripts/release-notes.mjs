/**
 * Prints the changelog section of a version, and fails when there is none or the package has another
 * version: `node scripts/release-notes.mjs 0.1.0`.
 */
import { readFileSync } from "node:fs";

const version = process.argv[2] ?? "";
const read = (file) => readFileSync(new URL(`../${file}`, import.meta.url), "utf8");

const packaged = JSON.parse(read("packages/agent-canvas/package.json")).version;
if (packaged !== version) {
  throw new Error(`the tag says ${version}, packages/agent-canvas/package.json says ${packaged}`);
}
const section = read("CHANGELOG.md")
  .split(/^## /m)
  .find((part) => part.split(/\s/, 1)[0] === version);
const notes = section?.slice(section.indexOf("\n")).trim();
if (!notes) throw new Error(`CHANGELOG.md has no section "## ${version}"`);
console.log(notes);
