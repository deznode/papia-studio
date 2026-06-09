import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// The harness deliberately consumes `@papia/skrebe-editor` through its package
// `exports` map (→ the built `dist/`), NOT its `src/`. That is the whole point:
// it validates the real published artifact, the exports map, and the
// styles.css drop-in the way an external embedder would.
//
// `dedupe` guards against a second React/CodeMirror copy sneaking in — react and
// the CM6 packages are PEER deps of skrebe-editor, so a duplicate would be a real
// integration bug we want this harness to surface, not hide.
export default defineConfig({
  plugins: [react()],
  resolve: {
    dedupe: ["react", "react-dom", "@codemirror/state", "@codemirror/view"],
  },
  server: { port: 5180, strictPort: true },
  preview: { port: 5180, strictPort: true },
});
