import { cp, readFile, writeFile } from "node:fs/promises";
import { defineConfig } from "tsup";

/** Every package is a devDependency here, and tsup bundles those: the plugin installs nothing. */
const bundled = {
  format: "esm",
  splitting: false,
  clean: false,
} as const;

/** The language's Skill, with the version PenguinHarness offers updates by. */
async function copySkill(): Promise<void> {
  const from = "../../packages/agent-canvas/skills/agent-canvas";
  await cp(from, "skills/agent-canvas", { recursive: true });
  const { version } = JSON.parse(await readFile("package.json", "utf8")) as { version: string };
  const skill = await readFile(`${from}/SKILL.md`, "utf8");
  await writeFile(
    "skills/agent-canvas/SKILL.md",
    skill.replace("\n---\n", `\nversion: ${version}\n---\n`),
  );
}

export default defineConfig([
  { ...bundled, entry: ["src/index.ts"], platform: "node", target: "node24", onSuccess: copySkill },
  {
    // The web half as one TypeScript file, which is what PenguinHarness compiles when it loads a
    // plugin. The page brings React and its own components.
    ...bundled,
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
