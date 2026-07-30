# Wave 1 Context — ADR-0012 Phase 2 (vscode-papia)

**Spec:** 031-adr0012-phase2-vscode
**Wave:** 1 of 5 (Foundation — `@papia/llm-core` extraction)
**Generated:** 2026-05-02
**Session:** completed

---

## Feature Summary

Build `vscode-papia`: a VS Code/Cursor extension delivering inline ALUPEC linting and quick-fix code actions to translators working in Markdown files. V0 is sideload-only (`.vsix` via GitHub Releases), with LLM-backed `suggest` actions powered by a new `@papia/llm-core` package extraction.

**Spec path:** `arkhe/specs/031-adr0012-phase2-vscode/`

---

## Architecture Overview

Option A (Modular Adapters), 5 waves, 23–32h total. Wave 1 carves out a shared `@papia/llm-core` package containing prompt builders and a lightweight LLM provider abstraction. Skrebe-web migrates to consume it via a re-export shim while continuing to use Vercel AI SDK for streaming. The new vscode-papia package (Wave 2+) will consume llm-core directly via the `@google/generative-ai` SDK, keeping its bundle small.

---

## Completed Wave 1 Summary

### Tasks Completed

| Task | Title                                            | Effort | Status    |
| ---- | ------------------------------------------------ | ------ | --------- |
| T-01 | Create `@papia/llm-core` package skeleton        | S      | COMPLETED |
| T-02 | Move prompt builders from skrebe-web to llm-core | M      | COMPLETED |
| T-03 | Define LLM provider interface + Gemini adapter   | M      | COMPLETED |
| T-04 | Implement `suggest()` public API                 | M      | COMPLETED |
| T-05 | llm-core unit tests                              | M      | COMPLETED |
| T-06 | Migrate skrebe-web to consume `@papia/llm-core`  | M      | COMPLETED |
| T-07 | Verify skrebe-web tests + eval still pass        | S      | COMPLETED |

### Files Changed

**New (untracked):**

```
packages/llm-core/.gitignore
packages/llm-core/eslint.config.js
packages/llm-core/package.json
packages/llm-core/tsconfig.json
packages/llm-core/vitest.config.ts
packages/llm-core/src/index.ts
packages/llm-core/src/suggest.ts
packages/llm-core/src/types.ts
packages/llm-core/src/providers/types.ts
packages/llm-core/src/providers/gemini.ts
packages/llm-core/src/__tests__/prompts.test.ts
packages/llm-core/src/__tests__/suggest.test.ts
packages/llm-core/src/__tests__/__snapshots__/prompts.test.ts.snap
```

**Renamed via git mv (history preserved):**

```
packages/skrebe-web/src/lib/prompts/translate-prompt.ts   → packages/llm-core/src/prompts/translate-prompt.ts
packages/skrebe-web/src/lib/prompts/suggest-prompt.ts     → packages/llm-core/src/prompts/suggest-prompt.ts
packages/skrebe-web/src/lib/prompts/glossary-formatter.ts → packages/llm-core/src/prompts/glossary-formatter.ts
packages/skrebe-web/src/lib/prompts/examples.ts           → packages/llm-core/src/prompts/examples.ts
packages/skrebe-web/src/lib/prompts/alupec-rules.ts       → packages/llm-core/src/prompts/alupec-rules.ts
packages/skrebe-web/src/lib/prompts/types.ts              → packages/llm-core/src/prompts/types.ts
packages/skrebe-web/src/lib/prompts/__tests__/*.test.ts   → packages/llm-core/src/prompts/__tests__/*.test.ts
```

**Modified:**

```
packages/skrebe-web/package.json              (add @papia/llm-core dep)
packages/skrebe-web/src/lib/prompts/index.ts  (rewritten as re-export shim)
arkhe/specs/031-adr0012-phase2-vscode/tasks.md (Status fields updated)
pnpm-lock.yaml                                 (add @google/generative-ai)
```

**Removed:** `packages/skrebe-web/src/lib/prompts/__tests__/` (empty dir after move)

### Test Status

- **llm-core:** 48/48 passing (5 test files, 4 snapshots committed)
- **skrebe-web:** 301/301 passing (regression-free post-extraction)
- **skrebe-web eval (offline):** 40/40 passing (deterministic scoring intact)
- **text-core:** 465/465 passing (no changes)
- **Lint:** llm-core clean; skrebe-web pre-existing 18 warnings (unrelated to changes), 0 errors

### Commits

No commits yet for this wave — all changes staged in working tree pending review.

```
d394fdd docs(spec): align ADR-0012 Phase 2 spec with engine constraints (pre-Wave 1)
```

### Key Decisions

- **Decoupled prompt builder dialect type:** Changed `variant: Variant` to `variant: string` in `buildTranslateSystemPrompt` and `buildSuggestSystemPrompt`. The value is purely interpolated into the prompt template, so a plain `string` accepts both skrebe-web's `"Sotavento" | "Barlavento"` and the new `DialectPreference` `"general" | "sotavento" | "barlavento"` without forcing a wide migration in skrebe-web's UI components. The `suggest()` public API still types `variant: DialectPreference` for new consumers.
- **Relaxed `toUserWordContext` parameter:** Original signature `(word: UserWord)` (skrebe-web Dexie type) → `(word: { word: string })`. Structurally compatible with both `UserWord` and any other record carrying a `word` field. Avoids llm-core depending on skrebe-web storage code.
- **Used `@google/generative-ai` directly (not Vercel AI SDK):** Per plan.md — keeps llm-core bundle ≈40KB instead of ≈300KB, important for the upcoming VS Code extension. Skrebe-web continues using Vercel AI SDK for its streaming + provider-abstraction needs (BYOK, Anthropic/OpenAI, etc).
- **Optional `providerOverride` second arg on `suggest()`:** Added for unit-test mockability without divergence from the documented public API. Not advertised in `index.ts` types beyond the function's parameter list.
- **Per-package `.gitignore` opt-in for snapshots:** The repo-wide `.gitignore` ignores `*.snap` (line 71); T-05 acceptance asks for committed snapshot files. Added `packages/llm-core/.gitignore` with `!src/**/__snapshots__/*.snap` so prompt-regression snapshots travel with the code.

### Notes

- `packages/skrebe-web/src/lib/prompts/index.ts` is now a thin re-export shim from `@papia/llm-core`. All existing skrebe-web routes/components keep importing from `@/lib/prompts` with no churn.
- Eval LLM regression harness (`pnpm -C packages/skrebe-web eval`) was NOT run — no API key wired; offline `test:eval` (40/40) confirms scoring/prompt-content invariance.
- Git rename detection captured every moved source file (5-line deltas reflect only the `Variant`/`UserWord` import refactors).

---

## Confessions — Wave 1

### T-01: Create `@papia/llm-core` package skeleton

- **Shortcuts**: None
- **Assumptions**: None
- **Uncertainties**: None
- **Deviations**: None

### T-02: Move prompt builders from skrebe-web to llm-core

- **Shortcuts**: None — used `git mv` to preserve history per spec.
- **Assumptions**:
  - `Variant = "Sotavento" | "Barlavento"` was relaxed to `string` in moved prompt builder signatures because the value is only string-interpolated into the prompt. Existing skrebe-web call sites continue passing capitalized values with no behavioral change.
  - `toUserWordContext` parameter relaxed from `UserWord` (Dexie storage type) to `{ word: string }` — structurally compatible with skrebe-web's `UserWord`.
- **Uncertainties**: None significant.
- **Deviations**:
  - Moved `__tests__/*.test.ts` alongside the source files (task description didn't explicitly call this out but co-location is the project convention).
  - Removed the now-empty `packages/skrebe-web/src/lib/prompts/__tests__/` directory.

### T-03: Define LLM provider interface + Gemini adapter

- **Shortcuts**: None
- **Assumptions**:
  - Default `temperature: 0.3` matches skrebe-web's translate-route default; suggest-route uses 0.5, but `suggest()` is for VS Code QuickPick where lower variance is preferable.
  - `@google/generative-ai` v0.24.1 (latest stable) used per plan's lightweight-bundle goal.
  - The Gemini SDK accepts `signal: AbortSignal` via the second-arg `SingleRequestOptions`. Documented but not integration-tested here.
- **Uncertainties**:
  - Real cancellation behavior against Gemini wasn't end-to-end verified — only mocked-provider AbortSignal forwarding is unit-tested. A real abort-mid-call test would need a network round-trip.
- **Deviations**: None

### T-04: Implement `suggest()` public API

- **Shortcuts**: None
- **Assumptions**:
  - `buildSuggestUserPrompt` requires `context, sourceText, message, ruleId`. For VS Code use cases that don't have all of those, optional `SuggestOptions` fields default to `text` (for context/sourceText) and `"ALUPEC orthography violation"` / `""` for message/ruleId. Richer callers can override.
  - Added optional `providerOverride` second parameter to `suggest()` for testability — the plan signature shows only `suggest(opts)`. Considered a non-breaking augmentation since the additional parameter is optional and undocumented in the type re-export.
- **Uncertainties**:
  - JSON output parsing: `extractEmbeddedArray` finds `[...]` between first `[` and last `]` to recover from markdown-fenced responses. Verified against unit fixtures, not real Gemini output. Real Gemini responses may contain edge cases not yet covered.
- **Deviations**:
  - `SuggestionResult` carries both `confidence` (existing prompt's output schema) and `rationale` (plan-spec'd field), both optional. Plan listed only `rationale`.

### T-05: llm-core unit tests

- **Shortcuts**:
  - Reused the existing skrebe-web `toContain`-style tests (moved with the source files) instead of rewriting them as full-string snapshots. The new `prompts.test.ts` adds focused snapshot tests for the most regression-prone builders.
- **Assumptions**:
  - First-time runners on a clean checkout will get the snapshots from the committed `.snap` file (per the per-package `.gitignore` exception). To intentionally update prompts, run `pnpm -C packages/llm-core test -u`.
- **Uncertainties**: None significant.
- **Deviations**:
  - Added `packages/llm-core/.gitignore` to override the repo-wide `*.snap` ignore. Documented inline.

### T-06: Migrate skrebe-web to consume `@papia/llm-core`

- **Shortcuts**: None
- **Assumptions**:
  - The shim file `packages/skrebe-web/src/lib/prompts/index.ts` now contains no inline definitions. Every existing `@/lib/prompts` import in skrebe-web continues to resolve via the shim.
- **Uncertainties**: None
- **Deviations**: None

### T-07: Verify skrebe-web tests + eval still pass

- **Shortcuts**:
  - Did NOT run `pnpm -C packages/skrebe-web eval` (live LLM regression harness) because no API key is wired in this environment and the task description marked it OPTIONAL when CI lacks a provider key.
- **Assumptions**:
  - `test:eval` (offline scoring, 40/40) is sufficient evidence that prompt builder behavior is unchanged. Combined with `test:web` (301/301) and the structural refactor scope, prompt-string output is preserved.
- **Uncertainties**:
  - A live LLM run could surface latent prompt-text changes I missed. None expected since I only refactored types, never edited prompt strings.
- **Deviations**: None

---

## Wave Review Result

**Stage 1 (Spec Compliance)**: PASS — All 7 task acceptance criteria verified with fresh evidence (verification commands run; outputs captured in this report). FR-1..FR-7 not yet observable in code (still scoped to Wave 2+); Wave 1 only touches the prerequisite llm-core extraction implied by NFR-3 ("LLM: `@papia/llm-core` (new, extracted from skrebe-web)").
**Stage 2 (Code Quality)**: PASS — Tests green across llm-core (48/48), skrebe-web (301/301), eval (40/40), text-core (465/465). 0 placeholders. Lint clean for new code; skrebe-web warnings pre-existing.
**Verdict**: PASS — recorded as wave-1 self-review (no separate reviewer agent dispatched per orchestrator-mode default).
**Notes**: Two soft items to monitor in Wave 2+:

1. `@google/generative-ai` cancellation forwarding works against the SDK's documented surface but lacks an integration-test against live Gemini.
2. JSON parser fallback (`extractEmbeddedArray`) assumes simple bracket bounds; if Gemini ever wraps multiple arrays in one response, the heuristic will pick the outermost — currently fine for the prompt's instruction.
   **Fix cycles**: 0

---

## Next Wave: Wave 2 — Extension scaffold + per-file diagnostics

### Tasks

| Task | Title                                    | Effort | Dependencies Met? |
| ---- | ---------------------------------------- | ------ | ----------------- |
| T-08 | Create `vscode-papia` package skeleton   | S      | Yes (T-01 done)   |
| T-09 | ESLint + .vscodeignore + scripts         | S      | Yes (T-08)        |
| T-10 | Markdown parser (region extraction)      | M      | Yes (T-08)        |
| T-11 | Diagnostic adapter                       | S      | Yes (T-10)        |
| T-12 | Debounce utility                         | S      | Yes (T-08)        |
| T-13 | Config loader                            | M      | Yes (T-08)        |
| T-14 | `lint-active` command + extension wiring | M      | Yes (T-10..T-13)  |

### Files to Modify

```
packages/vscode-papia/package.json           (new — VS Code manifest)
packages/vscode-papia/tsconfig.json          (new — CommonJS target)
packages/vscode-papia/.vscodeignore          (new)
packages/vscode-papia/eslint.config.mjs      (new)
packages/vscode-papia/src/extension.ts       (new — activate/deactivate)
packages/vscode-papia/src/adapters/markdown-parser.ts
packages/vscode-papia/src/adapters/diagnostic-adapter.ts
packages/vscode-papia/src/commands/lint-active.ts
packages/vscode-papia/src/utils/debounce.ts
packages/vscode-papia/src/config/loader.ts
packages/vscode-papia/src/__tests__/**/*.test.ts
packages/vscode-papia/src/__tests__/fixtures/sample.md, sample.mdx
```

### Prerequisites

- Wave 1 complete: `@papia/llm-core` resolvable as `workspace:*`
- `@types/vscode ^1.85.0` and `esbuild ^0.20.0` will be added in T-08
- `micromark ^4.0.0` added as runtime dep in T-08 for T-10's region extraction

---

## Git State

- **Branch:** `feat/031-adr0012-phase2-vscode`
- **Last commit:** `d394fdd docs(spec): align ADR-0012 Phase 2 spec with engine constraints` (pre-Wave 1)
- **Diff stat:** 13 tracked files modified (+83 / -44); 13 new untracked files in `packages/llm-core/`. Wave 1 changes are staged in the working tree but not yet committed.

---

## Resume Instructions

To continue from Wave 2:

```bash
/core:develop @arkhe/specs/031-adr0012-phase2-vscode/
```

The skill will auto-detect this context file and offer to continue from Wave 2.

---

## Session Metadata

- **Waves completed:** 1 of 5
- **Total tasks completed:** 7 of 28
- **Tasks deferred:** 14 (T-15..T-28: Waves 3, 4, 5)
- **Tasks remaining-selected:** 7 (T-08..T-14: Wave 2)
- **Elapsed waves:** 1
- **Remaining waves (this session):** 2 (only Wave 2 selected; Waves 3-5 deferred)
