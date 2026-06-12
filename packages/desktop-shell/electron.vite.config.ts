import { defineConfig, externalizeDepsPlugin } from "electron-vite";

// ADR-0027 Phase 1: the shell loads the *hosted* web app via loadURL(), so there
// is NO renderer entry here (unlike the old packages/desktop scaffold). Only the
// main + preload bundles are built.
export default defineConfig({
  main: {
    plugins: [externalizeDepsPlugin()],
  },
  preload: {
    plugins: [externalizeDepsPlugin()],
  },
});
