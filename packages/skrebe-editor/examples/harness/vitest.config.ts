import { defineConfig } from "vitest/config";

// The guide's pure builders (config.ts) have no DOM dependency — node env keeps
// them fast. Component tests live in the Playwright gate, not here.
export default defineConfig({
  test: {
    name: "skrebe-editor-harness",
    environment: "node",
    include: ["src/**/*.test.ts"],
  },
});
