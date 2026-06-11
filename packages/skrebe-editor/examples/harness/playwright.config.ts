import { defineConfig, devices } from "@playwright/test";

/**
 * Embeddable-contract gate for `@papia/skrebe-editor`.
 *
 * `webServer` first rebuilds the package (`build:pkg`) so the harness always
 * serves the CURRENT `dist/`, then starts Vite. The gate therefore tests the
 * published artifact + exports map + styles.css, not the source tree.
 */
export default defineConfig({
  testDir: "./tests",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? "github" : "list",
  use: {
    baseURL: "http://localhost:5180",
    trace: "on-first-retry",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: "pnpm run e2e:serve",
    url: "http://localhost:5180",
    reuseExistingServer: !process.env.CI,
    // build:pkg (tsup) + first Vite start; generous on shared CI runners.
    timeout: 120_000,
  },
});
