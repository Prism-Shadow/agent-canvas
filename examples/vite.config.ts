import { defineConfig } from "vite";

export default defineConfig({
  base: "./",
  build: {
    target: "es2022",
    rollupOptions: {
      input: ["index.html", "plain.html", "react.html", "terminal.html", "blocks.html"],
    },
  },
});
