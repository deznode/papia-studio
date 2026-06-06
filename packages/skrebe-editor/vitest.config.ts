import { defineConfig } from "vitest/config";

// W1 tests (glossary merge, AI adapters) are pure and run under node.
// W2/W3 add component tests (*.test.tsx) — switch to jsdom there.
export default defineConfig({
  test: {
    name: "skrebe-editor",
    environment: "node",
    include: ["src/**/*.test.ts", "src/**/*.test.tsx"],
    coverage: {
      provider: "v8",
      reporter: ["text", "html", "lcov"],
      include: ["src/**/*.{ts,tsx}"],
      exclude: ["src/**/*.test.{ts,tsx}", "src/**/*.d.ts", "src/index.ts"],
    },
  },
});
