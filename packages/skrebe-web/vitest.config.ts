import { defineConfig } from "vitest/config";
import path from "path";

export default defineConfig({
  test: {
    name: "skrebe-web",
    environment: "node",
    include: ["src/**/*.test.{ts,tsx}"],
    exclude: ["**/node_modules/**", "**/*.eval.test.{ts,tsx}"],
    setupFiles: ["src/test/setup-dom.ts"],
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
