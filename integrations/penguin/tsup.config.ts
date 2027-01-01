import { cp, readFile, readdir, unlink, writeFile } from "node:fs/promises";
import { defineConfig } from "tsup";

/** Every package is a devDependency here, and tsup bundles those: the plugin installs nothing. */
const bundled = {
  format: "esm",
  clean: false,
} as const;

/**
 * The version PenguinHarness knows the Skill by: a date and a number, which it asks of every Skill
 * it ships. Raise it with each change to the Skill's text, or no Agent is offered the new one.
 */
const SKILL_VERSION = "2027.01.01.1";

async function copySkill(): Promise<void> {
  const from = "../../packages/agent-canvas/skills/agent-canvas";
  await cp(from, "skills/agent-canvas", { recursive: true });
  const skill = await readFile(`${from}/SKILL.md`, "utf8");
  await writeFile(
    "skills/agent-canvas/SKILL.md",
    skill.replace("\n---\n", `\nversion: ${SKILL_VERSION}\n---\n`),
  );
}

/** PenguinHarness serves `x.gen.ts` as `x.gen.js`, and the files name each other. */
async function nameAsServed(): Promise<void> {
  for (const file of await generated()) {
    const text = await readFile(file, "utf8");
    await writeFile(file, text.replaceAll(/("\.\/[\w.-]+\.gen)\.ts"/g, '$1.js"'));
  }
}

/** The web half's files: the reply, and what it loads only when it needs it. */
async function generated(): Promise<string[]> {
  const files = await readdir("src/web");
  return files.filter((file) => file.endsWith(".gen.ts")).map((file) => `src/web/${file}`);
}

// A file of an earlier build would be shipped beside this one's.
await Promise.all((await generated()).map((file) => unlink(file)));

export default defineConfig([
  {
    ...bundled,
    entry: ["src/index.ts"],
    platform: "node",
    target: "node24",
    splitting: false,
    onSuccess: copySkill,
  },
  {
    // The web half as TypeScript, which is what PenguinHarness compiles when it loads a plugin. The
    // page brings React and its own components. The terminal is a file of its own.
    ...bundled,
    splitting: true,
    onSuccess: nameAsServed,
    entry: ["src/reply.tsx"],
    outDir: "src/web",
    outExtension: () => ({ js: ".gen.ts" }),
    platform: "browser",
    minify: true,
    target: "es2022",
    external: [/^react/, "@prismshadow/penguin-ui"],
    loader: { ".css": "text" },
    banner: { js: "// @ts-nocheck: generated from src/reply.tsx by the build" },
  },
]);
