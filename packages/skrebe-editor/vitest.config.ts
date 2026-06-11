import { defineConfig } from "vitest/config";

// W1 tests (glossary merge, AI adapters) and pure W3 helpers (view-state)
// run under node via a per-file `// @vitest-environment node` docblock where
// they opt out. The default is jsdom now that W3 adds component + controller
// tests (`*.test.tsx`) that mount real React trees (CodeMirror, panels).
export default defineConfig({
  test: {
    name: "skrebe-editor",
    environment: "jsdom",
    setupFiles: ["./vitest.setup.ts"],
    include: ["src/**/*.test.ts", "src/**/*.test.tsx"],
    coverage: {
      provider: "v8",
      reporter: ["text", "html", "lcov"],
      include: ["src/**/*.{ts,tsx}"],
      exclude: ["src/**/*.test.{ts,tsx}", "src/**/*.d.ts", "src/index.ts"],
    },
  },
});
