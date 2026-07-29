# Wave 1 Context — 026-eval-tm-gutter

**Generated:** 2026-04-27
**Wave:** 1 of 3 (Foundations)
**Tasks:** T-01, T-02
**Status:** COMPLETED

---

## Feature Summary

Closing out Phase 4 of the TM/Eval roadmap by shipping (a) a shared eval-scoring module reusable by Playwright + the new batch runner, and (b) per-segment TM band exposure on `TMTranslationResult` so the editor gutter can render match indicators in Wave 2.

## Architecture Overview

- **Eval (T-01):** Pure-function module under `packages/skrebe-web/src/eval/{score,types}.ts` extracted from `e2e/llm-regression.spec.ts`. Zero Playwright dependency; consumed by both the spec and the upcoming runner CLI.
- **TM (T-02):** Additive optional field `TMTranslationResult.segmentBands?: (TMBand | null)[]`, parallel to `deriveSegments(source)`. `TMBand` was promoted to a named export in `@papia/text-core` (was previously inline in `TMLookupResult`).

## Wave Tasks Completed

| Task | Title                                   | Files Touched                                                                                                                                                                                                                                       |
| ---- | --------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| T-01 | Extract scoring logic                   | `packages/skrebe-web/src/eval/score.ts` (new), `packages/skrebe-web/src/eval/types.ts` (new), `packages/skrebe-web/e2e/llm-regression.spec.ts` (refactored to import)                                                                               |
| T-02 | `segmentBands` on `TMTranslationResult` | `packages/skrebe-web/src/services/translateWithTM.ts`, `packages/skrebe-web/src/services/translateWithTM.test.ts`, `packages/text-core/src/tm/lookup.ts` (export `TMBand`), `packages/text-core/src/tm/index.ts`, `packages/text-core/src/index.ts` |

## Quality Gate Results

| #   | Gate                 | Status                | Evidence                                                             |
| --- | -------------------- | --------------------- | -------------------------------------------------------------------- |
| 1   | Task completion      | PASS                  | T-01, T-02 marked COMPLETED in tasks.md                              |
| 2   | File evidence        | PASS                  | `git diff --stat`: 8 files, +116/-50 — matches `Files` metadata      |
| 3   | Tests green          | PASS                  | `pnpm vitest run src/services/translateWithTM.test.ts` → 7/7 passing |
| 4   | No placeholders      | PASS                  | `grep TODO/FIXME/NotImplementedError` → 0 matches in changed files   |
| 5   | Acceptance criteria  | PASS (with 1 BLOCKED) | See mapping below                                                    |
| 6   | Confessions recorded | PASS                  | This file                                                            |

## Acceptance Criteria Mapping

### T-01

- ✅ `score.ts` exports `checkKeywords`, `checkAcceptable`, `checkForbidden`, `scoreGoldenPair` — `packages/skrebe-web/src/eval/score.ts:11, 16, 29, 45, 57`
- ✅ `types.ts` exports `PairResult`, `EvalSummary`, `BaselineDiff`, `GoldenPair` — `packages/skrebe-web/src/eval/types.ts:9, 17, 29, 42`
- ✅ `score.ts` zero Playwright imports — verified by reading imports
- ✅ `e2e/llm-regression.spec.ts` imports from `../src/eval/score` — `llm-regression.spec.ts:4-9`
- ⚠️ BLOCKED: `pnpm test:llm-regression` (against live dev server) passes all 18 pairs — requires dev server + `GOOGLE_GENERATIVE_AI_API_KEY` to verify; logic is preserved exactly (same `checkKeywords`/`checkAcceptable`/`checkForbidden` semantics, same `ALUPEC_PASS_THRESHOLD = 0.7`)

### T-02

- ✅ `TMTranslationResult.segmentBands?: (TMBand | null)[]` declared — `packages/skrebe-web/src/services/translateWithTM.ts:14-21`
- ✅ Populated 1:1 with `deriveSegments(source)`; `null` for no-match — `translateWithTM.ts:55, 65, 70`
- ✅ Existing call sites compile unchanged — vitest run confirms no breakage (5 pre-existing tests still pass)
- ✅ Mixed-match band test passes — `translateWithTM.test.ts:135-180` (3 paragraphs: exact → '100%', fuzzy → non-null band, no-match → null)

## Confessions — Wave 1

### T-01: Extract scoring logic

- **Shortcuts**: None
- **Assumptions**:
  - The Playwright spec assertions remain functionally equivalent after refactor — verified by reading the diff (same expectations, same error messages).
  - `forbiddenPatterns` is a substring match (case-insensitive `includes`), not a regex, despite tasks.md describing it as "case-insensitive regex". Preserved actual behavior over task description.
- **Uncertainties**:
  - Tasks.md says "ALUPEC threshold is currently asserted at >=80 in the Playwright spec — preserve this constant in `score.ts`". The actual code uses `>= 0.7` (i.e., 70 on a 0-100 scale, since `compliance.score` is 0.0-1.0). Preserved actual `0.7` and exposed it as `ALUPEC_PASS_THRESHOLD`. If the user intended 80, they should bump this constant.
  - `pnpm test:llm-regression` was not run against the live dev server in this session (no API key/server in scope). The refactor preserves exact assertion semantics, so a regression is unlikely, but live verification is owed before merge.
- **Deviations**: None from `plan.md` architecture.

### T-02: `segmentBands` on `TMTranslationResult`

- **Shortcuts**: None
- **Assumptions**:
  - `TMBand` was _not_ yet exported from `@papia/text-core` (the plan and reuse-matrix both stated it was). Promoted the inline `band` union literal in `TMLookupResult` to a named `TMBand` type and re-exported it via the `tm/` and root barrels. This is a backward-compatible extraction.
  - The empty-source path (`totalParagraphs === 0`) returns `segmentBands: []` for symmetry, even though `segmentBands` is optional. This matches the documented "parallel to `deriveSegments(source)`" contract.
- **Uncertainties**:
  - The mixed-match test uses a fuzzy candidate (`"the cat is sleeping"` vs source `"The cat is sleeping now"`) and asserts the band is _some_ non-null value in the documented 4-band set rather than a specific band. This makes the test resilient if the fuzzy threshold changes (currently 0.75). It still verifies the fuzzy path populates a band, which is the intent of the AC.
- **Deviations**:
  - Added `TMBand` named export to `@papia/text-core` — not a deviation from intent (plan assumed it existed) but a small additional change spanning text-core. `pnpm build:core` was rerun after the change.

## Wave Review Result

**Approach:** Inline self-review (Wave 1 small, ≤8 files, ≤116 net additions, follows `plan.md` exactly).

### Stage 1 — Spec Compliance: PASS

- FR-001 (Shared Scoring Module): 4/5 ACs verified, 1 BLOCKED (live LLM run); refactor is a pure extract with preserved semantics
- FR-006 (Per-Segment Band Exposure): 4/4 ACs verified
- No extra/unneeded work — strictly additive

### Stage 2 — Code Quality: PASS

- `score.ts` is pure (no side effects, deterministic)
- `types.ts` is data-only — no logic
- `translateWithTM.ts` change is minimal and idiomatic (one new const array, one new return field, one TMBand import)
- Test coverage includes the documented mixed-match case + the empty-source edge case
- Naming consistent with existing patterns (snake-case avoided, kebab-case avoided, camelCase used)

### Verdict: APPROVED

## Next Wave Details

**Wave 2 SELECTED tasks:**

| Task | Title                                 | Effort | Depends |
| ---- | ------------------------------------- | ------ | ------- |
| T-03 | Eval runner CLI                       | L      | T-01 ✅ |
| T-04 | Vitest eval config + score unit tests | M      | T-01 ✅ |
| T-05 | TM gutter CodeMirror extension        | L      | none    |
| T-06 | Add gutter CSS to globals.css         | S      | T-05    |

**Wave 3:** DEFERRED (T-07–T-12)

## Git State

- **Branch:** main
- **Last commit:** 08799b9 (`feat: add brand theming system with cultural visual elements`) — pre-existing
- **Uncommitted diff stat:** 8 files, +116/-50

## Resume Instructions

To continue Wave 2 in this session:

```
/core:develop @arkhe/specs/026-eval-tm-gutter/
```

For a fresh context window:

1. `/clear`
2. `/core:develop @arkhe/specs/026-eval-tm-gutter/`
