import { defineConfig } from "vitest/config"

export default defineConfig({
  // Relative addresses work on GitHub Pages under any repository name.
  base: "./",
  build: { target: "es2023", sourcemap: true, chunkSizeWarningLimit: 700 },
  test: { include: ["test/**/*.test.ts"], environment: "happy-dom" },
})
