import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    name: "text-cli",
    environment: "node",
    include: ["src/**/*.test.ts"],
    exclude: ["src/__smoke__/**"],
    coverage: {
      provider: "v8",
      reporter: ["text", "html", "lcov"],
      include: ["src/**/*.ts"],
      exclude: [
        "src/**/*.test.ts",
        "src/**/*.d.ts",
        "src/**/index.ts",
        "src/__smoke__/**",
      ],
    },
  },
});
