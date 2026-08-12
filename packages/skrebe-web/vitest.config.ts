import { defineConfig } from "vitest/config";
import path from "path";

export default defineConfig({
  test: {
    name: "skrebe-web",
    environment: "node",
    include: ["src/**/*.test.{ts,tsx}"],
    exclude: ["**/node_modules/**", "**/*.eval.test.{ts,tsx}"],
    setupFiles: ["src/test/setup-dom.ts"],
    server: {
      deps: {
        // next-intl's client navigation imports `next/navigation`
        // extensionlessly, and `next` ships no `exports` map — so Node's strict
        // ESM resolver rejects it when the package is externalised. Inlining
        // hands it to Vite's resolver, which resolves the extension.
        inline: ["next-intl"],
      },
    },
    coverage: {
      provider: "v8",
      reporter: ["text", "html", "lcov"],
      include: ["src/**/*.{ts,tsx}"],
      exclude: [
        "src/**/*.test.{ts,tsx}",
        "src/**/*.eval.test.{ts,tsx}",
        "src/test/**",
        "src/eval/**",
        "src/**/*.d.ts",
      ],
    },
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
