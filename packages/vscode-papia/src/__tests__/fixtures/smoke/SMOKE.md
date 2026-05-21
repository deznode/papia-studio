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
11. **Toggle LLM** — set `papia.alupec.enableLLMSuggest: false` in Settings. The
    `Suggest replacement…` action disappears; engine fixes still appear.
12. **Select Dialect** — `ALUPEC: Select Dialect`. Pick a different dialect.
    Squiggles re-evaluate within 500 ms.
13. **Status bar value** — bottom-right shows e.g.
    `Papia $(error) 3 $(warning) 2` (compact text only — counts are reflected in
    the tooltip, which mentions both `Papia` brand and the underlying
    `ALUPEC orthography lint`). On a clean file the text is `Papia $(check)`.
14. **Status bar click** — click the status bar item; the Problems panel opens.
15. **Hide on non-md** — open a `.json` file; the status bar item disappears.
16. **Reappear on .md** — switch back to a `.md` file; the status bar item returns.
17. **DevTools console clean** — `Help → Toggle Developer Tools`. Exercise steps
    5–9 again with the console open. No `Error`/`Uncaught` lines emitted.
18. **50-file workspace perf** — duplicate `sample.md` 49 times into a temp
    folder, run `ALUPEC: Lint Workspace` with default
    `lintWorkspaceConcurrency = 4`. Completes in < 10 s end-to-end.

### v0.3.0 — cSpell setup prompt & vocabulary CodeAction

> **Prereq:** Install the `streetsidesoftware.code-spell-checker` extension in the host window before running these steps.

19. **Setup prompt fires** — Open a `.kea.md` file in a fresh workspace folder
    with NO `.cspell.json`. Within ~1s, a notification appears:
    _"Silence cSpell false positives on Kriolu words? Wire @papia/cspell-kea
    into your workspace's .cspell.json."_ with `[Set up]`, `[Not now]`,
    `[Don't show in this workspace]` buttons.
20. **Setup runs end-to-end** — Click `[Set up]`. Verify in order:
    (a) A progress notification: _"Papia: Installing @papia/cspell-kea via pnpm/yarn/npm…"_
    (b) `.cspell.json` is created/patched at the workspace root with an
    `import` array entry for `@papia/cspell-kea/cspell-ext.json`.
    (c) `@papia/cspell-kea` appears in workspace `package.json` devDependencies.
    (d) A "Reload?" toast appears. Click `[Reload]` and verify cSpell now
    ignores known Kriolu words on the file.
21. **Setup is idempotent** — Re-run `ALUPEC: Set Up cSpell for CLI/CI` from
    the command palette. Expected: info toast _"cspell-kea was already wired"_,
    no duplicate entries in `.cspell.json`.
22. **Setup prompt opt-out** — Open another fresh workspace with a `.kea.md` file.
    Click `[Don't show in this workspace]`. Reload window; reopen the file.
    Verify the notification does NOT re-fire.
23. **Vocabulary CodeAction — Add** — In a Kriolu file with cSpell installed,
    find a flagged word (e.g., `Sintaxi` not in the dictionary). Place cursor on
    the word, `Cmd/Ctrl+.`. Verify 3 actions appear:
    _"Add 'Sintaxi' to project vocabulary"_, _"Suggest 'Sintaxi' for Kriolu
    dictionary"_, _"Ignore here only: 'Sintaxi'"_. Click the first.
    Verify: (a) `papia.vocabulary.txt` is created at workspace root with the
    banner + the word; (b) the cSpell squiggle on `Sintaxi` clears immediately
    (no reload needed).
24. **Vocabulary file is sorted** — Repeat step 23 with a word that sorts
    alphabetically BEFORE the previous one (e.g., `Algoritmu`). Open
    `papia.vocabulary.txt`; verify the new word is inserted in the correct
    sorted position (pt collator, case-insensitive).
25. **Vocabulary CodeAction — Suggest upstream** — Click _"Suggest … for Kriolu
    dictionary"_ on a flagged word. Verify: (a) browser opens at a prefilled
    GitHub Issue URL targeting `deznode/papia-studio/issues/new` with the word,
    surrounding sentence, file path, and reviewer checklist in the body;
    (b) the word is ALSO added to local `papia.vocabulary.txt` (so the editor
    diagnostic clears).

## Run B — Clean install of the `.vsix`

> Replace `<VERSION>` with the version under test (e.g. `0.2.0`). Read it from
> `packages/vscode-papia/package.json#version`.

1. Build the package:
   ```sh
   pnpm -C packages/vscode-papia package
   ```
2. Install into a fresh profile:
   ```sh
   code --user-data-dir /tmp/vscode-papia-smoke \
        --install-extension packages/vscode-papia/vscode-papia-<VERSION>.vsix
   ```
3. Launch the fresh profile and open the smoke fixture folder. Repeat steps
   5–18 from Run A.

## Run C — Cursor compatibility

1. `cursor --install-extension packages/vscode-papia/vscode-papia-<VERSION>.vsix`.
2. Repeat steps 5–18. Note any Cursor-specific divergences in
   `wave-5-context.md`.

## Acceptance

- All steps in Runs A, B, C pass.
