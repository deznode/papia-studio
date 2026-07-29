# Wave 3 Context — ADR-0012 Phase 2 (vscode-papia)

**Spec:** 031-adr0012-phase2-vscode
**Wave:** 3 of 5 (Code actions + commands)
**Generated:** 2026-05-02
**Session:** completed

---

## Feature Summary

`vscode-papia` is a VS Code/Cursor extension delivering inline ALUPEC linting and quick-fix code actions to translators working in Markdown files. V0 is sideload-only (`.vsix` via GitHub Releases), with LLM-backed `suggest` actions powered by `@papia/llm-core`. Wave 3 turns the per-file diagnostics from Wave 2 into actionable surfaces: a `CodeActionProvider` that emits engine fixes + LLM suggest entries, the `alupec.fix` batch-fix command, the `alupec.suggest` LLM-backed replacement command, dialect switching (`alupec.selectDialect`), and config scaffolding (`alupec.openConfig`).

**Spec path:** `arkhe/specs/031-adr0012-phase2-vscode/`

---

## Architecture Overview

Option A (Modular Adapters), 5 waves, 23–32h total. Wave 3 lands the user-facing actions on top of Wave 2's diagnostic pipeline:

- `adapters/code-action-provider.ts` — `vscode.CodeActionProvider` reading `AlupecDiagnostic.alupecAnnotation` (stashed in T-11) to emit `Fix:` + `Suggest:` actions. Uses a per-call `isLLMSuggestEnabled()` callback so the `alupec.enableLLMSuggest` setting toggles instantly.
- `commands/fix-all.ts` — Pure `buildFixAllEdit()` + `fixAll()` runner. Builds a single `WorkspaceEdit` so the entire batch reverts in one undo step.
- `commands/suggest.ts` — Pure `runSuggest()` runner with full DI (`resolveConfig`, `callSuggest`, `showQuickPick`, `withProgress`, etc.). Wires VS Code's `CancellationToken` to an `AbortController` so cancelling the progress notification short-circuits the LLM call. API keys are scrubbed from any error message before display.
- `commands/select-dialect.ts` — Two-step QuickPick (dialect → scope), persists via `WorkspaceConfiguration.update`, then triggers `relintAll()` on the lint pipeline so all open `.md`/`.mdx` documents pick up the new dialect immediately. Workspace scope is hidden when no folder is open.
- `commands/open-config.ts` — Opens an existing `papia.config.json` or scaffolds `DEFAULT_CONFIG_TEMPLATE` after user confirmation. The template is type-checked against `PapiaConfig` and parses cleanly via the strict `papiaConfigSchema`.
- `commands/lint-active.ts` — Now returns a `LintActiveHandle` with `relintAll()` exposed for the dialect switcher and configuration-change subscriber.
- `extension.ts` — Wires all six commands + the code-action provider in `activate()`, plus an `onDidChangeConfiguration` listener that re-lints when any `alupec.*` setting changes.

---

## Completed Wave 3 Summary

### Tasks Completed

| Task | Title                                                     | Effort | Status    |
| ---- | --------------------------------------------------------- | ------ | --------- |
| T-15 | Code action provider (engine fixes + LLM suggest routing) | M      | COMPLETED |
| T-16 | `fix-all` command                                         | S      | COMPLETED |
| T-17 | `suggest` command (calls llm-core)                        | M      | COMPLETED |
| T-18 | `select-dialect` command                                  | S      | COMPLETED |
| T-19 | `open-config` command                                     | S      | COMPLETED |

### Files Changed

**New (Wave 3 only):**

```
packages/vscode-papia/src/adapters/code-action-provider.ts
packages/vscode-papia/src/adapters/__tests__/code-action-provider.test.ts
packages/vscode-papia/src/commands/fix-all.ts
packages/vscode-papia/src/commands/__tests__/fix-all.test.ts
packages/vscode-papia/src/commands/suggest.ts
packages/vscode-papia/src/commands/__tests__/suggest.test.ts
packages/vscode-papia/src/commands/select-dialect.ts
packages/vscode-papia/src/commands/__tests__/select-dialect.test.ts
packages/vscode-papia/src/commands/open-config.ts
packages/vscode-papia/src/commands/__tests__/open-config.test.ts
```

**Modified (Wave 3):**

```
packages/vscode-papia/src/__tests__/vscode.mock.ts        (added: CodeAction, CodeActionKind, WorkspaceEdit, commands.{registerCommand,executeCommand}, window.{showQuickPick,withProgress,showInformationMessage,showErrorMessage,showWarningMessage,showTextDocument,activeTextEditor}, ConfigurationTarget, ProgressLocation, CancellationTokenSource, workspace.{applyEdit,openTextDocument,fs.writeFile,fs.stat,getConfiguration.update})
packages/vscode-papia/src/commands/lint-active.ts          (LintActiveHandle: added relintAll() method)
packages/vscode-papia/src/extension.ts                     (registers code-action provider + 5 commands + onDidChangeConfiguration relint)
```

The `wave-2-context.md` file list (vscode-papia tree) is unchanged otherwise — Wave 3 only adds.

### Test Status (fresh)

- **vscode-papia:** 109/109 passing across 10 test files (was 69/69)
  - debounce: 6/6
  - markdown-parser: 33/33
  - diagnostic-adapter: 11/11
  - lint-active: 10/10
  - config/loader: 9/9
  - code-action-provider: 10/10 ✨
  - fix-all: 9/9 ✨
  - suggest: 9/9 ✨
  - select-dialect: 6/6 ✨
  - open-config: 6/6 ✨
- **text-core:** 465/465 passing (regression-free, no source changes)
- **llm-core:** 48/48 passing (regression-free, no source changes)
- **skrebe-web:** 301/301 passing (regression-free)
- **Lint:** clean (`pnpm -C packages/vscode-papia lint`)
- **Build:** clean (`pnpm -C packages/vscode-papia build`)
- **Coverage (vscode-papia, Wave 3 modules):**
  - `code-action-provider.ts`: 100% lines, 89.47% branches, 100% functions
  - `fix-all.ts`: 100% lines, 84.61% branches, 100% functions
  - `select-dialect.ts`: 100% lines, 100% branches, 100% functions
  - `open-config.ts`: 100% lines, 90% branches, 100% functions
  - `suggest.ts`: 92.1% lines, 70.58% branches, 100% functions

### Commits

No commits yet for Wave 3 — combined with Wave 1 + Wave 2's still-staged changes; all three await user-driven commit at the wave checkpoint. Recommended commit boundary: one commit per wave, in order:

1. `feat(llm-core): extract prompts + Gemini provider (Wave 1)`
2. `feat(vscode-papia): scaffold + per-file diagnostics (Wave 2)`
3. `feat(vscode-papia): code actions + commands (Wave 3)`

```
d394fdd docs(spec): align ADR-0012 Phase 2 spec with engine constraints (pre-Wave 1)
```

### Key Decisions

- **Drift guard on every engine fix.** `code-action-provider.ts` and `fix-all.ts` both check `document.getText(diagnostic.range) === annotation.data.found` BEFORE proposing/applying an edit. Without this, a stale diagnostic (typing race, undo/redo) could silently corrupt content. The guard is in two places because the action provider runs on hover/lightbulb (single diagnostic) while fix-all runs across the whole collection.
- **Single `WorkspaceEdit` per fix-all run.** Building one edit and applying it once gives a single undo step. Tested explicitly: 2 fixable diagnostics → `applyEdit` called exactly once with `edit.size === 2`.
- **`runSuggest` is a pure DI runner — no direct VS Code calls.** Every side effect (showQuickPick, applyEdit, withProgress, log, showError) is in the `SuggestRunDeps` interface. The integration cost is one wiring block in `extension.ts:90-118`; the test cost is dropping below "near-100%" coverage in branches that are hard to fake with mocks (e.g. `isAbortError` non-Error variant).
- **`AbortController` lives inside the `withProgress` callback.** The progress UI exposes a `CancellationToken`; the LLM SDK takes an `AbortSignal`. Bridging them by subscribing to `token.onCancellationRequested` and calling `controller.abort()` ensures cancel-the-notification ⇒ abort-the-fetch is wired exactly once per call (not via shared state).
- **API key scrubbing on error display.** `scrubApiKey` replaces all occurrences of the active key with `***` before any user-visible message is shown. Specifically tested with a synthetic upstream error containing the key in its message — the mock recorded ZERO output lines containing the actual value.
- **Per-call `isLLMSuggestEnabled()` callback in code-action provider.** The provider takes a function, not a boolean. This means flipping `alupec.enableLLMSuggest` in settings affects the very next lightbulb invocation, with no need to dispose/re-register the provider. Verified by the "uses fresh value each call (no caching)" test.
- **`select-dialect` skips Workspace scope when no folder is open.** Persisting to `ConfigurationTarget.Workspace` when there's no workspace is a silent no-op in VS Code — the user would think the dialect changed when it didn't. The two-pick UI hides the option entirely instead of failing later.
- **`open-config` template OMITS `dialect`.** Plan/T-19 description listed `"dialect": "general"` in the scaffold, but `papiaConfigSchema` is `.strict()` and rejects unknown keys. Adding it would create a config that fails to parse the moment the user reloads. Dialect always comes from the `alupec.dialect` VS Code setting (consistent with Wave 2's `loader.ts` design). The default template is now type-checked against `PapiaConfig` at compile time, and a runtime test asserts `parsePapiaConfig(DEFAULT_CONFIG_TEMPLATE).ok === true`.
- **`lintActive` returns `LintActiveHandle` (was `Disposable`).** The new `relintAll()` method lets `select-dialect` and the new `onDidChangeConfiguration` listener re-fire the lint pipeline without duplicating logic. Backward-compatible: `LintActiveHandle extends vscode.Disposable`.
- **`onDidChangeConfiguration` triggers a global re-lint.** Any `alupec.*` setting change (dialect, debounce, treatWarningsAsErrors, configPath) re-lints everything. Cheap with our pipeline (it just re-runs `lintText` per open doc) and avoids subtle UX bugs where toggling a setting silently leaves stale diagnostics.

### Notes

- Manual smoke for the new commands (lightbulb interaction, ProgressNotification cancellation, Quick Pick rendering, scaffolded JSON file opens in the editor) is intentionally NOT performed in this session — all of Wave 5 (T-28) is a single dedicated manual smoke pass in the Extension Development Host. The `tsc` build produces a working `dist/extension.js` today; esbuild bundling is T-24.
- The `alupec.suggest` command's first argument is a `SuggestRunArgs` object (defined in `commands/suggest.ts`). The code-action provider produces this exact shape in `code-action-provider.ts:97-104`. The two definitions are intentionally not unified into one interface (would create a circular dependency between `adapters/` and `commands/`); they're structural-typed and verified to match by the test in `code-action-provider.test.ts` ("emits a Suggest CodeAction with the alupec.suggest command…").
- `select-dialect` and `open-config` have unit tests for the deterministic logic (scope filtering, schema parse, drift guards) but their fully-fledged "user actually clicks through" UX is Wave-5-manual-smoke territory. Acceptance criteria check is split: deterministic behavior covered here; live UI confirmation deferred to T-28.

---

## Confessions — Wave 3

### T-15: Code action provider

- **Shortcuts**:
  - Did NOT add a separate test for `CodeActionContext.only` filtering. VS Code calls `provideCodeActions` with `only = QuickFix` when the user opens the lightbulb in QuickFix-only mode — our provider always emits QuickFix-kind actions, so the filter is a no-op for us. Documented as a non-issue rather than tested.
- **Assumptions**:
  - `AlupecDiagnostic.alupecAnnotation` is set on every alupec-source diagnostic produced by Wave 2. The provider drops diagnostics without it as defense-in-depth (test "skips diagnostics without an alupecAnnotation stash"), so a Wave-2 regression that drops the stash would degrade gracefully (no fixes offered) rather than crash.
  - `vscode.CodeActionKind.QuickFix` is exposed in the extension host. (Built-in since VS Code 1.0; safe.)
- **Uncertainties**: None.
- **Deviations**: None.

### T-16: fix-all command

- **Shortcuts**:
  - The `fixAll` runner does not surface what was skipped (drift, non-fixable warnings) — it just shows a generic "No fixable diagnostics" message when the edit ends up empty. A future enhancement could log the skipped count to the OutputChannel; not in scope for v0.
- **Assumptions**:
  - `vscode.workspace.applyEdit` returns `true` on success. We `await` but don't branch on the result — applyEdit returning false means VS Code rejected the edit (e.g. the file became read-only mid-flight); in that case our diagnostics still hold and the user can retry. Not currently surfaced as a toast.
- **Uncertainties**: None.
- **Deviations**: None.

### T-17: suggest command

- **Shortcuts**:
  - **`glossary` is hardcoded to `[]`.** `ResolvedSuggestConfig.glossary` is optional; `extension.ts:99-114` doesn't populate it because `papia.config.json` doesn't carry a glossary in the v0 schema (Wave 2 confession on `loader.ts`). The LLM still gets ALUPEC-aware prompts via `buildSuggestSystemPrompt`, just without per-project glossary grounding. Plumbing glossary in is a P1+ concern (likely needs a sidecar or a separate `glossary.json` file).
  - **`userWords` is undefined.** Same reason — schema doesn't carry it. Skrebe-web uses an in-memory IndexedDB store; vscode-papia doesn't have an analogous local store yet.
  - **No `withProgress` cancellation race-test for the "QuickPick already shown when cancel arrives" case.** The current cancellation tests cover "cancel during the LLM call". If the user cancels after results land but before they pick, the picker just dismisses normally; no edit is applied (covered by "does nothing when user cancels the QuickPick").
- **Assumptions**:
  - `AbortController` and `AbortSignal` are available in the extension host (Node 18+; confirmed by the lookbehind regex assumption from Wave 2 — same Node baseline).
  - `vscode.window.withProgress` resolves with the task's return value. Documented behavior; relied on in `suggest.ts:67-89`.
  - LLM-core errors that wrap a key-bearing message will be string-coerced via `Error.message`; if a provider ever throws a non-Error object containing the key, the `extractMessage` fallback returns `'unknown error'` so no leak. Tested with `throw new Error('… key=AIza…')` directly.
- **Uncertainties**:
  - `isAbortError` checks `err.name === 'AbortError'`, `err.message.includes('aborted')`, and a structural fallback. The Gemini SDK's actual abort error shape isn't observed in unit tests (we throw `DOMException('Aborted', 'AbortError')` to simulate). T-28 manual smoke should confirm a real cancel produces no error toast.
  - Coverage gap: lines 146/151-152 of `suggest.ts` are the `extractMessage` non-Error/non-string and `scrubApiKey` no-key branches. Both are defensive; covered by code reading, not by tests.
- **Deviations**:
  - `SuggestRunArgs` is duplicated between `code-action-provider.ts` (`SuggestCommandArgs`) and `suggest.ts` (`SuggestRunArgs`) — two structurally-equivalent interfaces. Plan didn't say "unify them"; consolidating now would require a new `types.ts` shared between adapters/ and commands/ and pulls a circular import risk. Left as-is; the structural match is verified in the code-action-provider test.

### T-18: select-dialect command

- **Shortcuts**: None.
- **Assumptions**:
  - `WorkspaceConfiguration.update(key, value, ConfigurationTarget.Global)` persists to user settings.json and survives a reload — standard VS Code API contract.
  - `relintAll()` running synchronously after `updateConfig` resolves is fine because `vscode.workspace.textDocuments` is up-to-date at the point we read it. We don't wait for `onDidChangeConfiguration` to propagate (which we'd see anyway via the ext.ts listener) — calling `relintAll()` directly avoids any "did the listener fire yet?" race.
- **Uncertainties**:
  - The `extension.ts` `onDidChangeConfiguration` listener AND the `select-dialect` direct `relintOpenDocuments()` call would both fire on a dialect change — two re-lint passes for one user action. Cheap (the lint pipeline handles it), but slightly wasteful. Could be deduped by removing the direct call from `select-dialect` and trusting the config listener; left as-is because a) the direct call lets the toast fire after the relint completes (vs racing the listener), and b) the listener fires on ALL `alupec.*` changes, not just dialect.
- **Deviations**: None.

### T-19: open-config command

- **Shortcuts**: None.
- **Assumptions**:
  - `vscode.workspace.fs.stat` rejects with `FileNotFound` (or similar) when a file is missing. The `fileExists` wrapper catches and returns `false` — this is the documented and observed behavior across VS Code 1.85+.
- **Uncertainties**: None.
- **Deviations**:
  - **Default template OMITS `dialect`.** Plan/T-19 description included `"dialect": "general"` in the scaffold. `papiaConfigSchema` is `.strict()` (verified at `packages/text-core/src/config/schema.ts:42`) and rejects unknown keys, so a scaffold with `dialect` would fail parse on load. The omission is documented in `open-config.ts:11-15` and verified by a unit test that round-trips the default through `parsePapiaConfig`. Dialect remains controlled by the `alupec.dialect` VS Code setting (Wave 2 design).
  - **`apiKey` shape uses `{ envVar: "..." }`** (no discriminator), per the `apiKeySourceSchema` union shape (`packages/text-core/src/config/schema.ts:18-31`). The first revision of the test asserted `{ type: 'env', envVar: ... }` — that was wrong; the schema doesn't use a `type` discriminator. Corrected before commit.

---

## Wave Review Result

**Stage 1 (Spec Compliance)**: PASS — All 5 task acceptance criteria sets verified with file:line evidence (commands run; outputs captured below).

| FR                                                 | Wave 3 implementation evidence                                                                                                   |
| -------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| FR-2 (Code Actions — engine)                       | `code-action-provider.ts:75-92` (engine fix builder), `fix-all.ts:25-46` (batch), `extension.ts:48-60` (provider registration)   |
| FR-2 (Code Actions — LLM suggest)                  | `code-action-provider.ts:94-117` (suggest action builder), `commands/suggest.ts:60-126` (runner), `extension.ts:73-118` (wiring) |
| FR-4 (Command Palette — `alupec.fix`)              | `extension.ts:73-83`, command title in `package.json:25`                                                                         |
| FR-4 (Command Palette — `alupec.suggest`)          | `extension.ts:86-118`, title `package.json:26`                                                                                   |
| FR-4 (Command Palette — `alupec.selectDialect`)    | `extension.ts:121-138`, title `package.json:27`, `select-dialect.ts:42-83`                                                       |
| FR-4 (Command Palette — `alupec.openConfig`)       | `extension.ts:141-167`, title `package.json:28`, `open-config.ts:38-62`                                                          |
| FR-5 (Configuration — `enableLLMSuggest` toggle)   | `code-action-provider.ts:48` (per-call read), `extension.ts:62-67` (callback wiring)                                             |
| FR-5 (Configuration — apiKey via env-var fallback) | `open-config.ts:18` (default template), `loader.ts:117` (resolveApiKey)                                                          |

T-15 acceptance:

- "Engine fix produces WorkspaceEdit (no LLM call)" → `code-action-provider.ts:88-91` (WorkspaceEdit.replace, no async/LLM)
- "Suggest action defers to alupec.suggest command" → `code-action-provider.ts:108-114` (action.command points at `alupec.suggest`)
- "Hidden when alupec.enableLLMSuggest: false (engine fix still shown)" → `code-action-provider.test.ts` test "hides the Suggest action when LLM suggest is disabled (engine fix still shown)"
- "Test coverage ≥80%" → 100% lines, 89.47% branches

T-16 acceptance:

- "Single undo step reverts all engine fixes" → `fix-all.ts:60-65` (one applyEdit call); test "applies a single WorkspaceEdit when fixes exist"
- "Diagnostics that are not engine-fixable are not touched" → `fix-all.ts:36-43`; tests "skips warnings without data.expected" and "skips diagnostics without an alupecAnnotation stash"
- "No-op if no fixable diagnostics exist (silent or non-fatal info message)" → `fix-all.ts:55-58` (showInfo)

T-17 acceptance:

- "User cancellation aborts the LLM call cleanly (AbortSignal)" → `suggest.ts:78-87` (AbortController + token sub); test "cancellation: aborts the in-flight call when the progress token is cancelled"
- "Empty/invalid suggestions show 'No suggestions' toast" → `suggest.ts:101-104`; test "shows info toast when llm-core returns no suggestions"
- "Mocked llm-core.suggest test covers happy path + cancel + no-key" → 9/9 tests
- "No API key value ever appears in logs/error messages" → `suggest.ts:140-145` (scrubApiKey); test "never echoes the API key in any user-facing message or log"

T-18 acceptance:

- "Dialect persists across reload" → `select-dialect.ts:73-75` (updateConfig with explicit ConfigurationTarget); tests "persists the dialect to Workspace scope" / "persists to User scope"
- "All open .md/.mdx editors re-lint on change" → `select-dialect.ts:79` + `extension.ts:135` + `lint-active.ts:120-124` (relintAll)
- "Workspace scope skipped if no workspace folder is open" → `select-dialect.ts:55-61`; test "skips Workspace option when no workspace folder is open"

T-19 acceptance:

- "Existing file opens (no overwrite)" → `open-config.ts:46-58` (exists branch skips writeFile); test "opens existing papia.config.json without prompting or writing"
- "Missing file: prompted 'Create papia.config.json?' → on yes, scaffold + open" → `open-config.ts:48-53`; tests "prompts for confirmation when no config exists" + "scaffolds and opens a fresh config when user confirms"
- "No workspace folder: show error toast" → `open-config.ts:42-45`; test "shows error and bails when no workspace folder is open"

**Stage 2 (Code Quality)**: PASS — Tests green (109/109 vscode-papia, 923/923 across all packages). Zero placeholders (`TODO`/`FIXME`/`NotImplementedError` grep returns 0 matches). Lint clean. Build clean. Coverage exceeds task acceptance for every Wave 3 module (≥92% lines on every file; 4 of 5 at 100%). API-key non-leakage verified by a dedicated test that injects the key into a synthetic upstream error.

Confessed soft items: glossary/userWords plumbing deferred (no schema fields yet); `dialect` omitted from default template (schema-driven, documented); two interfaces (`SuggestCommandArgs`/`SuggestRunArgs`) intentionally duplicated to avoid circular imports; double re-lint on dialect change (cheap, retained for toast-after-relint timing).

**Verdict**: PASS — recorded as wave-3 self-review (no separate reviewer agent dispatched per orchestrator-mode default).

**Notes — items to monitor in subsequent waves**:

1. **Wave 4 (T-21) `lint-workspace` reuses `lintText()`** — confirmed in lint-active.ts; no duplication needed.
2. **Wave 4 (T-22) status bar should subscribe to `onDidChangeDiagnostics` filtered to `alupec`** — same shape as the lint pipeline's per-doc `collection.set` callbacks.
3. **Wave 5 (T-23) `package.json` already lists all 6 commands** — only the test (`jq -e '.contributes.commands | length == 6'`) needs to run.
4. **Wave 5 (T-28) manual smoke** must specifically verify:
   - Lightbulb shows BOTH engine fix and Suggest entries when `enableLLMSuggest=true`, and ONLY engine fix when `false`.
   - Fix All produces ONE undo step on ≥2 violations.
   - Cancel during Suggest does NOT show an error toast (per `isAbortError` guard).
   - `Select Dialect` triggers a re-lint visible within 500ms.
   - `Open Config` scaffolds to `papia.config.json` AND that file passes `parsePapiaConfig` after edits.
5. **Glossary plumbing for `alupec.suggest`**: today the LLM gets `glossary: []`. P1+ should either extend the v0 schema, add a `papia.glossary.json` sidecar, or read from `text-core` user-words. Tracked here so it isn't lost between Wave 3 and a future spec.

**Fix cycles**: 0

---

## Next Wave: Wave 4 — Workspace lint + UI (DEFERRED in this session)

Wave 4 tasks T-20..T-23 remain `Status: SELECTED` from initial plan but have not been implemented this session. To activate Wave 4, run:

```bash
/core:develop @arkhe/specs/031-adr0012-phase2-vscode/
```

…and at the resume gate select Wave 4 (T-20..T-23). Tasks ready to start:

| Task | Title                                    | Effort | Dependencies Met?                                                                                           |
| ---- | ---------------------------------------- | ------ | ----------------------------------------------------------------------------------------------------------- |
| T-20 | Concurrency utility (p-limit-style)      | S      | Yes (T-08 done)                                                                                             |
| T-21 | `lint-workspace` command (FR-7)          | M      | Yes (T-10, T-11, T-13 done; needs T-20)                                                                     |
| T-22 | Status bar UI                            | S      | Yes (T-13, T-14 done)                                                                                       |
| T-23 | Wire all commands + manifest contributes | S      | Mostly done already (manifest has all 6; T-23 final pass adds T-21 lint-workspace + T-22 status-bar wiring) |

---

## Git State

- **Branch:** `feat/031-adr0012-phase2-vscode`
- **Last commit:** `d394fdd docs(spec): align ADR-0012 Phase 2 spec with engine constraints` (still pre-Wave 1)
- **Diff stat:** 13 files modified (carry-over from Wave 1) + 21 files in `packages/vscode-papia/` from Wave 2 + 10 new files in Wave 3 (5 source + 5 tests) + 3 files modified in Wave 3 (vscode.mock.ts, lint-active.ts, extension.ts). Wave 1, Wave 2, and Wave 3 changes are all staged in the working tree but **not yet committed**. Recommended commit boundary: one commit per wave, in order, before starting Wave 4.

---

## Resume Instructions

To continue (and pick up Wave 4 if desired):

```bash
/core:develop @arkhe/specs/031-adr0012-phase2-vscode/
```

The skill will detect this context file and offer to continue from Wave 4.

---

## Session Metadata

- **Waves completed:** 3 of 5
- **Total tasks completed:** 19 of 28
- **Tasks deferred:** 9 (T-20..T-28: Waves 4, 5)
- **Tasks remaining-selected:** 0 (all selected work for this session is now complete)
- **Elapsed waves (this session):** 1 (only Wave 3 ran in this session; Waves 1 & 2 were completed in prior sessions)
- **Remaining waves (this session):** 0
