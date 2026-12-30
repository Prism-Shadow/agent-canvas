import { copyFile } from "node:fs/promises";
import { defineConfig } from "tsup";

const common = {
  format: "esm",
  target: "es2022",
  tsconfig: "tsconfig.react.json",
  dts: true,
  sourcemap: true,
} as const;

export default defineConfig([
  {
    ...common,
    entry: { index: "src/index.ts", react: "src/react/index.ts" },
    // Runs in Node and in browsers: nothing of either is resolved or injected.
    platform: "neutral",
    external: ["react", "react/jsx-runtime", "marked"],
    onSuccess: () => copyFile("src/style.css", "dist/style.css"),
  },
  {
    ...common,
    // For a page without a build of its own: one file with everything in it, React included.
    entry: { dom: "src/dom/index.tsx" },
    platform: "browser",
    noExternal: [/.*/],
    minify: true,
    splitting: false,
    define: { "process.env.NODE_ENV": '"production"' },
  },
]);
