import { defineConfig } from "vitest/config";
import path from "path";

/**
 * Vitest config for the eval harness.
 *
 * Targets `*.eval.test.ts` so eval-only scoring tests stay isolated from
 * the main `pnpm test:web` suite (which excludes them via the `*.test.ts`
 * include pattern in `vitest.config.ts`).
 *
 * Run with: `pnpm test:eval`
 */
export default defineConfig({
  test: {
    name: "skrebe-web-eval",
    environment: "node",
    include: ["src/eval/**/*.eval.test.ts"],
  },
  esbuild: {
    jsx: "automatic",
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
});
