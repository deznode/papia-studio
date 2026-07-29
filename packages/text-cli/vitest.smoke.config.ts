import { defineConfig } from "vitest/config";

// Smoke tests spawn the built CLI binary via execa. They are excluded from the
// default `vitest run` and `vitest --watch` flows (see vitest.config.ts) and
// run only via `pnpm test:smoke` to avoid slowing the inner-loop test suite.
export default defineConfig({
  test: {
    name: "text-cli-smoke",
    environment: "node",
    include: ["src/__smoke__/**/*.test.ts"],
    testTimeout: 60_000,
  },
});
