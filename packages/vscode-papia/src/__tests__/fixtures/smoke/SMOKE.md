# Manual Smoke Checklist (T-28)

This walkthrough verifies the v0 extension end-to-end inside an Extension
Development Host (and again from the packaged `.vsix`). Run it once before
cutting the first release tag.

## Prep

1. From the repo root: `pnpm install`.
2. Build the extension:
   ```sh
   pnpm -C packages/vscode-papia build
   ```
3. (Optional) Set the LLM key so step 5 works:
   ```sh
   export GOOGLE_GENERATIVE_AI_API_KEY=...
   ```

## Run A — Extension Development Host (source)

1. Open `packages/vscode-papia/` in VS Code.
2. Press `F5` (or `pnpm -C packages/vscode-papia dev:host`). A second VS Code
   window opens with the extension loaded.
3. In the host window, open this folder:
   `packages/vscode-papia/src/__tests__/fixtures/smoke/`.
4. Open `sample.md`.
5. **Squiggle latency** — within 500 ms, squiggles appear under the violations
   listed in `sample.md`.
6. **Hover** — a squiggle tooltip shows the rule message and an `ALUPEC_*` code.
7. **Lightbulb** — `Cmd/Ctrl+.` on a squiggle. With the API key set, both
   `Fix: …` (engine) and `Suggest replacement…` (LLM) appear. Without a key,
   only `Fix: …` appears.
8. **Apply engine fix** — pick `Fix: …`. The text updates and the squiggle
   clears.
9. **Suggest** — pick `Suggest replacement…`. A QuickPick of suggestions
   appears; cancelling mid-call does not throw.
10. **Lint Workspace** — Command Palette → `ALUPEC: Lint Workspace`. Open the
    Problems panel; entries from every `*.md` in the smoke fixture folder
    appear. Cancel mid-run: no error toast, no orphan diagnostics.
11. **Toggle LLM** — set `alupec.enableLLMSuggest: false` in Settings. The
    `Suggest replacement…` action disappears; engine fixes still appear.
12. **Select Dialect** — `ALUPEC: Select Dialect`. Pick a different dialect.
    Squiggles re-evaluate within 500 ms.
13. **Status bar** — bottom-right shows e.g.
    `$(error) ALUPEC: 3 errors, 2 warnings · general · papia.config.json`.
    Click → Problems panel opens.
14. **Hide on non-md** — open a `.json` file. The status bar item disappears.
    Switch back to a `.md` file; it returns.

## Run B — Clean install of the `.vsix`

1. Build the package:
   ```sh
   pnpm -C packages/vscode-papia package
   ```
2. Install into a fresh profile:
   ```sh
   code --user-data-dir /tmp/vscode-papia-smoke \
        --install-extension packages/vscode-papia/vscode-papia-0.1.0.vsix
   ```
3. Launch the fresh profile and open the smoke fixture folder. Repeat steps
   5–14 from Run A.

## Run C — Cursor compatibility

1. `cursor --install-extension packages/vscode-papia/vscode-papia-0.1.0.vsix`.
2. Repeat steps 5–14. Note any Cursor-specific divergences in
   `wave-5-context.md`.

## Acceptance

- All steps in Runs A, B, C pass.
- No errors in VS Code Developer Tools console (`Help → Toggle Developer Tools`)
  during normal use.
- Workspace lint of a 50-file folder completes in < 10 s with default
  `lintWorkspaceConcurrency = 4`.
