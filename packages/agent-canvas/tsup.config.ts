import { copyFile } from "node:fs/promises";
import { defineConfig } from "tsup";

const library = {
  format: "esm",
  target: "es2022",
  tsconfig: "tsconfig.react.json",
  dts: true,
  sourcemap: true,
} as const;

export default defineConfig([
  {
    ...library,
    entry: { index: "src/index.ts", react: "src/react/index.ts" },
    // Runs in Node and in browsers: nothing of either is resolved or injected.
    platform: "neutral",
    external: ["react", "react/jsx-runtime", "marked", /^@xterm\//],
    onSuccess: () => copyFile("src/style.css", "dist/style.css"),
  },
  {
    ...library,
    // For a page without a build of its own: React is in it. The terminal is a second file beside
    // it, loaded with the first command.
    entry: { dom: "src/dom/index.tsx" },
    platform: "browser",
    noExternal: [/.*/],
    minify: true,
    define: { "process.env.NODE_ENV": '"production"' },
  },
  {
    entry: ["src/cli.ts"],
    format: ["esm"],
    target: "node20",
    platform: "node",
  },
]);
