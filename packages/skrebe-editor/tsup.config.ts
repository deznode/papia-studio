import { defineConfig } from "tsup";

// Two entry points keep heavy deps out of the root import graph (NFR-1):
//   - `.`    (index.ts)        → @papia/text-core only, never @papia/llm-core
//   - `/ai`  (adapters/ai.ts)  → the ONLY entry that pulls in @papia/llm-core
//
// `external` keeps React, CodeMirror, and workspace packages unbundled so the
// host dedupes them and the emitted code imports them by name (build-graph
// inspection for NFR-1 stays meaningful).
export default defineConfig({
  entry: {
    index: "src/index.ts",
    "adapters/ai": "src/adapters/ai.ts",
  },
  format: ["esm"],
  target: "es2022",
  outDir: "dist",
  clean: true,
  sourcemap: true,
  splitting: false,
  dts: true,
  treeshake: true,
  external: ["react", "react-dom", /^@codemirror\//, /^@papia\//],
  // Self-contained, root-class-scoped styles are authored in src/styles.css
  // (filled in W2/T-12). Copy verbatim so `./styles.css` resolves from dist.
  onSuccess: "cp src/styles.css dist/styles.css",
});
