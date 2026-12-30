// Packs a package as npm would publish it, installs the archive into an empty project outside the
// workspace, and imports every entry point there. Catches a file that was left out of the archive,
// an import that only works inside the workspace, and a dependency npm cannot resolve.
//   node scripts/check-package.mjs <package folder>
import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

const dir = path.resolve(process.argv[2] ?? ".");
const manifest = JSON.parse(readFileSync(path.join(dir, "package.json"), "utf8"));
const project = mkdtempSync(path.join(tmpdir(), "check-package-"));
const run = (command, args, cwd) => execFileSync(command, args, { cwd, encoding: "utf8" });

run("pnpm", ["pack", "--pack-destination", project], dir);
const archive = `${manifest.name.replace("@", "").replace("/", "-")}-${manifest.version}.tgz`;
const dependencies = { [manifest.name]: `file:${archive}`, ...manifest.peerDependencies };
writeFileSync(
  path.join(project, "package.json"),
  JSON.stringify({ private: true, type: "module", dependencies }),
);
run("npm", ["install", "--no-audit", "--no-fund", "--ignore-scripts"], project);

const installed = path.join(project, "node_modules", manifest.name);
const missing = [];
/** Every file an entry of `exports` points at, whatever its condition. */
const filesOf = (entry) =>
  typeof entry === "string" ? [entry] : Object.values(entry).flatMap(filesOf);
for (const [name, entry] of Object.entries(manifest.exports)) {
  const files = filesOf(entry);
  missing.push(...files.filter((file) => !existsSync(path.join(installed, file))));
  if (!files.some((file) => file.endsWith(".js"))) continue;
  const specifier = path.posix.join(manifest.name, name);
  const probe = `const m = await import(${JSON.stringify(specifier)}); console.log(Object.keys(m).length)`;
  const count = run("node", ["--input-type=module", "-e", probe], project).trim();
  console.log(`${specifier}: ${count} exports`);
}
for (const file of ["LICENSE", "README.md", manifest.browser ?? ".", ...manifest.files]) {
  if (!existsSync(path.join(installed, file))) missing.push(file);
}
if (missing.length > 0) {
  console.error(`missing from the archive: ${missing.join(", ")}`);
  process.exit(1);
}
const packed = readFileSync(path.join(installed, "package.json"), "utf8");
if (packed.includes('"workspace:')) {
  console.error("the archive still has a `workspace:` version in its package.json");
  process.exit(1);
}
console.log(`${manifest.name} ${manifest.version}: the archive installs and loads`);
