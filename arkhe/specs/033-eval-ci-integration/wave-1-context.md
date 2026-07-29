# Wave 1 Context — Eval CI Integration

**Spec:** 033-eval-ci-integration
**Wave:** 1 of 4
**Generated:** 2026-05-04
**Session:** completed

---

## Feature Summary

Wire the existing `pnpm eval` harness into GitHub Actions so prompt, wordlist, and translation regressions surface automatically against the 18-pair golden baseline. Wave 1 enables the standalone runner mode by adding `topK` parameter support to the Gemini provider — pairing `temperature: 0 + topK: 1` for variance suppression parity with the legacy HTTP `X-Eval-Run` header path.

**Spec path:** `arkhe/specs/033-eval-ci-integration/`

---

## Architecture Overview

Two surgical code changes + one workflow file:

1. **`@papia/llm-core`**: extend `GeminiProviderOptions` with `topK?: number` (Wave 1, this wave).
2. **`packages/skrebe-web/src/eval/runner.ts`**: branch on `EVAL_STANDALONE=1` to call provider directly (Wave 2).
3. **`.github/workflows/eval.yml`**: three-trigger matrix, fork guard, sticky comment (Wave 3).
4. **Smoke + closure** on a throwaway branch (Wave 4).

`baseline.ts`/`snapshot.ts` cwd-anchor handled at workflow level via `working-directory: packages/skrebe-web` (Q-4 decision).

---

## Completed Wave 1 Summary

### Tasks Completed

| Task | Title                                         | Effort | Status    |
| ---- | --------------------------------------------- | ------ | --------- |
| T-01 | Add `topK` option to `GeminiProviderOptions`  | S      | COMPLETED |
| T-02 | Unit test — `topK` reaches `generationConfig` | S      | COMPLETED |

### Files Changed

```
M  packages/llm-core/src/providers/gemini.ts                  (+3 lines)
A  packages/llm-core/src/__tests__/gemini.test.ts             (new, 81 lines)
M  arkhe/specs/033-eval-ci-integration/tasks.md               (Status updates)
A  arkhe/specs/033-eval-ci-integration/wave-1-context.md      (this file)
```

### Test Status

- **Tests added:** 5 (gemini.test.ts: topK present, topK absent, default temperature, override temperature, eval-mode combo)
- **Tests passing:** llm-core 53/53; skrebe-web 301/301
- **Coverage:** new tests exercise both branches of `topK !== undefined` conditional spread

### Quality Gate Evidence

| #   | Gate                 | Status | Evidence                                                                                                                                                               |
| --- | -------------------- | ------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Task completion      | PASS   | tasks.md: T-01, T-02 → COMPLETED                                                                                                                                       |
| 2   | File evidence        | PASS   | `git diff --stat` → `gemini.ts` +3, `gemini.test.ts` new                                                                                                               |
| 3   | Tests green          | PASS   | `pnpm -C packages/llm-core test` → 53/53; `pnpm test:web` → 301/301                                                                                                    |
| 4   | No placeholders      | PASS   | `grep -E 'TODO\|FIXME\|NotImplementedError'` on changed files → 0 matches                                                                                              |
| 5   | Acceptance criteria  | PASS   | T-01 AC mapped to gemini.ts:7-13 (interface), gemini.ts:48 (spread); T-02 AC mapped to gemini.test.ts:38-44 (present), 46-51 (absent), 53-67 (temperature back-compat) |
| 6   | Confessions recorded | PASS   | This file's `## Confessions` section                                                                                                                                   |

### Build Status

- `pnpm build:core` → exit 0
- `pnpm -C packages/llm-core build` → exit 0
- `pnpm -C packages/llm-core typecheck` → exit 0
- Verified TS declaration: `dist/providers/gemini.d.ts:7` exposes `topK?: number`

### Commits

```
(none — wave 1 work staged in working tree, awaiting wave-end commit)
```

### Key Decisions

- **Conditional spread for back-compat**: `...(options.topK !== undefined && { topK: options.topK })` mirrors the existing `maxOutputTokens` pattern. Avoids `topK: undefined` reaching the SDK and preserves identical `generationConfig` shape when `topK` is omitted.
- **Test placement**: Added to `src/__tests__/gemini.test.ts` (existing project convention) instead of `src/providers/gemini.test.ts` (T-02 acceptance suggested it as a primary location). The vitest config glob `src/**/*.test.ts` matches both; the `__tests__/` directory is the established home for `prompts.test.ts` and `suggest.test.ts`.
- **Class-form mock for `GoogleGenerativeAI`**: Used `class { ... }` rather than `vi.fn().mockImplementation(() => ({...}))` because arrow functions are not constructable. Verified once with the failing form before switching.

### Notes

- The plan.md diff snippet showed `GeminiProviderOptions` with only `temperature?` — actual file already had `maxOutputTokens?`. Insertion ordering: `temperature` → `topK` → `maxOutputTokens` (sampling-related fields grouped, length cap separate).
- No `dist/` files were committed — built artifacts are `.gitignore`d. Build verification was sufficient evidence the new field flows through to the published types.

---

## Confessions — Wave 1

### T-01: Add `topK` option to `GeminiProviderOptions`

- **Shortcuts**: None — single conditional spread, mirrors the existing `maxOutputTokens` pattern.
- **Assumptions**: `@google/generative-ai` SDK v0.24.x accepts `topK` in `generationConfig` (per Google's published API; runtime confirmation deferred to Wave 2 parity test T-04 and Wave 4 smoke run).
- **Uncertainties**: None — both branches (present + absent) are tested.
- **Deviations**: None.

### T-02: Unit test — `topK` reaches `generationConfig`

- **Shortcuts**: Used class-form mock for `GoogleGenerativeAI` after a one-shot iteration — initial arrow-function form failed because arrow functions are not constructable. The class form is unambiguous and short.
- **Assumptions**: Vitest 4.1.5 hoists `vi.mock` correctly with a class declaration that closes over a module-scope `vi.fn()`. Verified empirically: 53/53 tests pass.
- **Uncertainties**: None — 5 assertions, all deterministic.
- **Deviations**: Test file lives at `src/__tests__/gemini.test.ts` (existing project convention) instead of `src/providers/gemini.test.ts` (one of two paths suggested in T-02 acceptance criteria). Updated `tasks.md` Files field to reflect the actual path. Vitest's include glob `src/**/*.test.ts` covers both locations; no test-runner changes required.

---

## Wave Review Result

**Stage 1 (Spec Compliance)**: PASS
**Stage 2 (Code Quality)**: PASS
**Verdict**: PASS
**Notes**: Clean pass. All three confessed weak spots resolved by reviewer:

1. Class-form mock for `GoogleGenerativeAI` is sound — `vi.mock` hoisting + `beforeEach` resets correctly isolate tests.
2. `@google/generative-ai` SDK has supported `topK` in `generationConfig` since v0.1; runtime confirmation deferred to T-04/T-09 is acceptable.
3. Test placement at `src/__tests__/gemini.test.ts` matches established convention (`suggest.test.ts`, `prompts.test.ts`).
   Stage 2 also noted strengths: `not.toHaveProperty` is the stricter (correct) assertion vs checking for `undefined`, and the `temperature: 0 + topK: 1` combo test directly mirrors the eval use-case.
   **Fix cycles**: 0

---

## Next Wave: Wave 2

### Tasks

| Task | Title                                                          | Effort | Dependencies Met?                    |
| ---- | -------------------------------------------------------------- | ------ | ------------------------------------ |
| T-03 | `runner.ts` `callStandalone` branch + `EVAL_STANDALONE` gating | M      | Yes (T-01 ✓)                         |
| T-04 | Standalone vs HTTP parity test (3 golden pairs)                | M      | Yes (T-01 ✓, T-02 ✓, T-03 → in-wave) |

### Files to Modify

```
packages/skrebe-web/src/eval/runner.ts                    (refactor + add callStandalone)
packages/skrebe-web/src/eval/runner.eval.test.ts          (new — opt-in eval-mode test)
```

### Prerequisites

- `@papia/llm-core` exports `createGeminiProvider` from package root (verified — `index.ts:18-22`)
- `buildTranslateSystemPrompt`, `buildTranslateUserPrompt` exported from package root (verified — `index.ts:5-9`)
- `PAPIA_API_KEY` available in env for any local parity test runs (operator only — Claude won't read it)

---

## Git State

- **Branch:** `main`
- **Last commit:** `29a47bf chore(release): prep umbrella v0.8.0 — CHANGELOG bump + Theme 1 archival`
- **Diff stat:** `1 file changed, 3 insertions(+)` (gemini.ts only — gemini.test.ts is untracked)

---

## Resume Instructions

To continue from Wave 2:

```bash
/core:develop @arkhe/specs/033-eval-ci-integration/
```

The skill will auto-detect this context file and offer to continue from Wave 2.

---

## Session Metadata

- **Waves completed:** 1 of 4
- **Total tasks completed:** 2 of 10
- **Tasks deferred:** 0
- **Elapsed waves:** 1
- **Remaining waves:** 2-4
