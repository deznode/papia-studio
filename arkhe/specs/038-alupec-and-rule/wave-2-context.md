---
name: Wave 2 Context — ALUPEC "and" Conjunction Rule
spec_id: 038-alupec-and-rule
wave: 2
total_waves: 5
generated: 2026-05-13
session: completed
type: wave-context
---

# Wave 2 Context — vscode-papia integration

**Spec:** 038-alupec-and-rule
**Wave:** 2 of 5 (vscode-papia: surface `strictSpec` setting + wire it through to `createLinter`)
**Generated:** 2026-05-13

---

## Feature Summary

Add the `alupec.strictSpec` VS Code setting to the vscode-papia manifest, surface its resolved value in the config loader (with `papia.config.json` as canonical), and thread it through `lintText` so `createLinter({ strictSpec })` registers the opt-in `AND_SPEC_RULE` for both the active-editor live linter and the workspace-lint command.

**Spec path:** `arkhe/specs/038-alupec-and-rule/`

---

## Architecture Overview

The `strictSpec` flag has two surfaces with a defined precedence: `papia.config.json` (canonical) → VS Code setting `alupec.strictSpec` (fallback) → `false` (default). The loader resolves the effective value at load time and stores it on `ResolvedConfig.strictSpec`. A per-lint helper `readStrictSpec(resolved)` re-resolves fresh on every lint cycle so toggling either surface at runtime takes effect immediately (it reuses the cached `resolved.config?.alupec?.strictSpec` from disk and only re-reads the VS Code setting). The flag flows through `lintText`'s options to `createLinter({ strictSpec }).registerAll(ALL_ALUPEC_RULES)`.

---

## Completed Wave 2 Summary

### Tasks Completed

| Task | Title                                                      | Effort | Status    |
| ---- | ---------------------------------------------------------- | ------ | --------- |
| T-07 | Add `alupec.strictSpec` setting to vscode-papia manifest   | S      | COMPLETED |
| T-08 | Extend `loader.ts` to surface `strictSpec`                 | M      | COMPLETED |
| T-09 | Wire `strictSpec` through `extension.ts` to `createLinter` | S      | COMPLETED |

### Files Changed

```
packages/vscode-papia/package.json                                | +5 / -0   (new alupec.strictSpec setting)
packages/vscode-papia/src/commands/lint-active.ts                 | +14 / -3  (LintTextOptions.strictSpec, pass-through)
packages/vscode-papia/src/commands/lint-workspace.ts              | +6 / -0   (LintWorkspaceDeps.strictSpec, pass-through)
packages/vscode-papia/src/config/__tests__/loader.test.ts         | +89 / -0  (6 new precedence tests)
packages/vscode-papia/src/config/loader.ts                        | +20 / -2  (ResolvedConfig.strictSpec + resolution)
packages/vscode-papia/src/extension.ts                            | +27 / -2  (readStrictSpec helper + 2 call sites)
```

### Quality Gate Evidence

| Gate                    | Status | Evidence                                                                                       |
| ----------------------- | ------ | ---------------------------------------------------------------------------------------------- |
| 1. Task completion      | PASS   | T-07/T-08/T-09 marked COMPLETED in TaskList                                                    |
| 2. File evidence        | PASS   | `git diff --stat HEAD -- packages/vscode-papia/`: 6 files changed, 155 insertions, 6 deletions |
| 3. Tests green          | PASS   | `pnpm --filter vscode-papia test` → 201/201 pass (up from 195, +6 new precedence tests)        |
| 4. No placeholders      | PASS   | `grep TODO\|FIXME\|NotImplementedError` on changed files: 0 matches                            |
| 5. Acceptance criteria  | PASS   | T-07/T-08/T-09 AC verified — see Notes                                                         |
| 6. Confessions recorded | PASS   | See "Confessions — Wave 2" below                                                               |

Additional verification: `pnpm --filter vscode-papia typecheck` exits 0; `pnpm --filter vscode-papia build` produces `dist/extension.js` (1.0MB — within budget, dominated by wordlist JSON + Zod locales as expected).

### Commits

None yet — all changes uncommitted on `feat/038-alupec-and-rule` alongside Wave 1.

### Key Decisions

- **`papia.config.json` is canonical for `strictSpec`**: When the file specifies the value (true or false), the VS Code setting cannot override. When the file is silent (no `alupec` key, or `alupec: {}` with no `strictSpec` field), the VS Code setting fills in. Default false. Six tests cover the precedence matrix.
- **Read fresh per lint cycle** (`readStrictSpec(resolved)`): Setting changes take effect on the next lint without re-resolving the workspace config. The cached `resolved.config?.alupec?.strictSpec` is used directly when present; otherwise the VS Code setting is re-read. Same pattern as the existing `readLintOptions` for `dialect`.
- **Workspace-lint path also wired** (`lint-workspace.ts` + the `alupec.lintWorkspace` command): The plan/AC for T-09 focused on the active-editor path but the workspace sweep uses the same `lintText`. Extending it ensures `strictSpec` is consistent across all entry points.

### Notes

- **T-07 AC spot-check**: `alupec.strictSpec` property is in `contributes.configuration.properties`, default `false`, has description mentioning opt-in and config-file precedence. Listed immediately after `alupec.dialect` (`package.json:71–82`). `pnpm --filter vscode-papia build` exits 0; the setting will appear under the "ALUPEC" section in VS Code Settings UI.
- **T-08 AC spot-check**: `ResolvedConfig.strictSpec: boolean` exists (`loader.ts:13`). `loadConfig` resolves it via `config?.alupec?.strictSpec ?? settings.get('strictSpec', false)` (`loader.ts:43, 102`). Three of the AC's required tests verify the precedence; three more cover edge cases (silent file, default false, empty alupec block).
- **T-09 AC spot-check**: `createLinter({ strictSpec: options.strictSpec ?? false })` at `lint-active.ts:48`. `extension.ts:69` passes `strictSpec: readStrictSpec(resolved)` to the live linter; `extension.ts:227` passes it to the workspace lint command. The existing `onDidChangeConfiguration` listener at `extension.ts:269–281` already filters on any `alupec.*` change and triggers `lintActive.relintAll()` — no separate handler needed for `alupec.strictSpec`.
- **Required rebuild of text-core**: Because `@papia/text-core` exports through `dist/` (not source), `pnpm --filter @papia/text-core build` had to be run after Wave 1's schema change before vscode-papia tests could resolve `papiaConfigSchema` with the new `alupec` key. This will need to happen again on CI / fresh clones — `pnpm build:core` is already a project-level script.
- **Out of scope (deferred to Wave 4)**: T-07 AC says "Description mentions: opt-in spec-strict conjunction nudges; `papia.config.json` overrides this setting" — done. It also says "ADR-0013" — the ADR doesn't exist yet (Wave 4 T-11 creates it). My description references "ADR-0013" prospectively; will be a valid link after Wave 4 ships.

---

## Confessions — Wave 2

### T-07: Add `alupec.strictSpec` setting to vscode-papia manifest

- **Shortcuts**: None
- **Assumptions**: VS Code Settings UI auto-renders the new boolean property under the "ALUPEC" section without manifest reload. Standard manifest behavior.
- **Uncertainties**: None
- **Deviations**: None — direct addition after `alupec.dialect` per AC. Description references the (not-yet-written) ADR-0013 prospectively.

### T-08: Extend `loader.ts` to surface `strictSpec`

- **Shortcuts**: None
- **Assumptions**:
  - `papia.config.json` is canonical: the file's `alupec.strictSpec` (when present, either `true` or `false`) wins over the VS Code setting. Verified by 3 precedence tests.
  - `alupec: {}` (empty alupec block, no `strictSpec` field) is treated as "silent" → falls back to setting. Test covers this edge case.
- **Uncertainties**: None
- **Deviations**:
  - Threaded `fallbackStrictSpec` through `tryLoadFromPath` as a new parameter, paralleling the existing `fallbackDialect`. Direct extension; follows existing code shape.
  - Added 6 tests for the precedence matrix (the AC required 3 specific cases; I added 3 more for completeness: settings-default, default-false, empty-alupec-block).

### T-09: Wire `strictSpec` through `extension.ts` to `createLinter`

- **Shortcuts**:
  - `readStrictSpec(resolved)` reads fresh per lint cycle. Same pattern as `readLintOptions`/`readDetectionMode` for dialect/detection mode. Setting changes take effect on the next lint; config-file changes (the file itself, not the path setting) require re-activation or `alupec.configPath` toggle (pre-existing limitation, unchanged).
- **Assumptions**:
  - Existing `onDidChangeConfiguration` handler at `extension.ts:269–281` triggers `lintActive.relintAll()` for any `alupec.*` change — my `alupec.strictSpec` setting is automatically covered. Did not add a separate handler.
  - `runLintWorkspace` command invocation re-reads `strictSpec` per invocation via `readStrictSpec(resolved)` — gets a fresh value each time the user runs `ALUPEC: Lint Workspace`.
- **Uncertainties**:
  - I extended `LintWorkspaceDeps` with `strictSpec?: boolean`. The plan/AC for T-09 focuses on `extension.ts` and the active-editor path but the workspace sweep also calls `lintText` and would silently ignore the setting without this change. Treated as defensive extension; could alternately be deferred to a follow-up. Tests for `runLintWorkspace` did not previously check `strictSpec` and still pass (new field is optional with safe default).
- **Deviations**:
  - Extended `lint-workspace.ts` to consume `strictSpec` — scope creep beyond literal T-09 AC, justified above. Doesn't affect any AC outcome and is the consistent choice.
  - Did NOT touch `suggest.ts` or `fix.ts` (the `createLinter()` calls there are for `alupec.suggest`/`alupec.fix` workflows which operate on existing annotations, not on running the linter to produce new ones — the linter call in those paths is for the autofix machinery on a single annotation, not full-document linting). Verified by inspection.

## Wave Review Result

**Stage 1 (Spec Compliance, opus)**: PASS — clean, no findings
**Stage 2 (Code Quality, opus)**: PASS — 3 strengths noted, no findings
**Verdict**: PASS (clean two-stage)
**Fix cycles**: 0

**Stage 1 Notes:**

- All Wave 2 in-scope AC have file:line evidence.
- All 4 confessions verified defensible: `lint-workspace.ts` scope extension is a consistency win; `suggest.ts`/`fix-all.ts` correctly untouched (grep confirmed `createLinter` only called in `lint-active.ts:47`); 6 tests vs 3 adds value (covers asymmetric precedence + edge cases); per-lint-fresh-read is equivalent to "re-create on change" since `createLinter` is invoked every lint cycle anyway.
- No spec violations: schema version unchanged, `alupec` field stays optional + `.strict()`, no `strictSpec` leakage into LLM prompts.

**Stage 2 Strengths Noted:**

1. Precedence logic is clean and consistent across `readStrictSpec`, `loader.ts:127`, and `lint-active.ts:47` — file-canonical rule implemented identically in all three places.
2. Scope creep to `lint-workspace.ts` is the right call — prevents user-visible inconsistency between live linter and workspace sweep.
3. Test matrix is well-shaped — 6 precedence tests cover all 4 (file × setting) cells plus the `alupec: {}` edge case. Asymmetric "file=false beats setting=true" explicitly tested.

**Stage 2 Informational Note (not a finding):**

- No new test asserts `strictSpec` flows from `LintTextOptions` into `createLinter`. Acceptable because Wave 1 covered the `createLinter({strictSpec})` end-to-end at the text-core layer; Wave 2 is purely plumbing. A future regression dropping `options.strictSpec` from `lint-active.ts:47` wouldn't be caught at the vscode-papia layer specifically — but Wave 5's end-to-end smoke on `brief.mdx` would.

---

## Next Wave: Wave 3 — llm-core prompt alignment

### Tasks

| Task | Title                                              | Effort | Dependencies Met? |
| ---- | -------------------------------------------------- | ------ | ----------------- |
| T-10 | Rewrite ALUPEC rule card + 2 new few-shot examples | S      | Yes (text-only)   |

### Files to Modify

```
packages/llm-core/src/prompts/alupec-rules.ts                                  (T-10)
packages/llm-core/src/prompts/examples.ts                                      (T-10)
packages/llm-core/src/prompts/__tests__/ (if any)                              (T-10)
```

### Prerequisites

- None — Wave 3 is text-only and parallel-safe with Wave 2

---

## Git State

- **Branch:** `feat/038-alupec-and-rule`
- **Last commit:** `e110403 Merge branch 'worktree-brand-refresh' — Papia Studio brand-mark refresh`
- **Diff stat (Wave 1 + Wave 2 cumulative):** ~833 insertions, ~225 deletions, ~15 files changed
- **Wave 2 only:** 155 insertions, 6 deletions, 6 files changed (all in `packages/vscode-papia/`)

---

## Resume Instructions

To continue from Wave 3:

```bash
/core:develop @arkhe/specs/038-alupec-and-rule/
```

---

## Session Metadata

- **Waves completed:** 2 of 5
- **Total tasks completed:** 9 of 13
- **Tasks deferred:** 0
- **Elapsed waves:** 1–2
- **Remaining waves:** 3–5 (T-10..T-13)
