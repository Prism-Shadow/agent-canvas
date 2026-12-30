import { defineConfig } from "tsup";

export default defineConfig({
  entry: ["src/index.ts"],
  format: ["esm"],
  target: "es2022",
  // Runs in Node and in browsers: nothing of either is resolved or injected.
  platform: "neutral",
  dts: true,
  clean: true,
  sourcemap: true,
});
