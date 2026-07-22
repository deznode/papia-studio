# Wave 1-2 Context — Suggest-to-Save Feedback Loop

**Spec:** 059-suggest-to-save-feedback-loop
**Wave:** 1-2 of 3 (combined — implemented as one continuous pass, see Notes)
**Generated:** 2026-07-22
**Session:** completed

---

## Feature Summary

Turn accepted/rejected proofread corrections (logged as `ReviewEvent`s) into recurrence-gated, human-confirmed `prefer` glossary rules. This wave covers Phase 1 only: reject-path capture (new — didn't exist before this spec), token-swap reduction, `CorrectionStat` aggregation, and a dev-only debug readout. No end-user UI (that's Phase 2/3, future specs).

**Spec path:** `arkhe/specs/059-suggest-to-save-feedback-loop/`

---

## Architecture Overview

Minimal-changes approach (plan.md): all new logic lives in `packages/skrebe-web/src/lib/proofread/` — the package the live editor actually imports — rather than the parallel, unconsumed `packages/skrebe-editor/src/review/sink.ts` machinery from spec 058's migration. Two new pure-function modules (`token-swap.ts`, `correction-stats.ts`) plus wiring in `page.tsx` at every real accept/reject call site.

---

## Completed Wave 1-2 Summary

### Tasks Completed

| Task | Title                                                  | Effort | Status    |
| ---- | ------------------------------------------------------ | ------ | --------- |
| T-01 | `toTokenSwap()` word-boundary-snapped swap candidates  | M      | COMPLETED |
| T-02 | Accept-path `review-correction` emission               | S      | COMPLETED |
| T-03 | Reject-path `review-correction` emission (new capture) | S      | COMPLETED |
| T-04 | `computeCorrectionStats()` recurrence aggregation      | M      | COMPLETED |
| T-05 | Dev-only debug readout                                 | S      | COMPLETED |

### Files Changed

```
M  packages/skrebe-web/src/app/(app)/editor/[id]/page.tsx        (111 insertions, 10 deletions)
?? packages/skrebe-web/src/lib/proofread/token-swap.ts
?? packages/skrebe-web/src/lib/proofread/correction-stats.ts
?? packages/skrebe-web/src/lib/proofread/__tests__/token-swap.test.ts
?? packages/skrebe-web/src/lib/proofread/__tests__/correction-stats.test.ts
```

### Test Status

- **Tests added:** 22 (11 in token-swap.test.ts, 11 in correction-stats.test.ts)
- **Tests passing:** 80/80 (full `src/lib/proofread/` directory, 8 test files, including 58 pre-existing)
- **Typecheck:** clean (`tsc --noEmit`)
- **Lint:** clean (all changed/new files)

### Commits

Not yet committed — awaiting wave checkpoint approval.

### Key Decisions

- **Real call-site count exceeded the approved task scope, discovered during implementation**: T-03 named "4 reject call sites," but tracing the actual code found a 5th–8th: 3 UI `onRejectAll` props (docked rail, mobile sheet, secondary panel) and the `Escape` keyboard shortcut, all calling `proofread.rejectAll()` (→ `CLEAR_ALL`, wiping all pending proposals at once). All are now wired through a new `handleProofreadRejectAll` wrapper that emits one `"rejected"` event per pending proposal before the bulk clear — mirroring the same "don't undercount bulk actions" principle already applied to `handleProofreadAcceptAll`. Verified in Stage 1 review as within FR-001's actual intent, not scope creep.
- **`computeCorrectionStats`/`selectReadyCandidates` split**: not literally named in T-04, but cleanly separates raw aggregation from the "ready to save?" decision (threshold + permanent suppression) — verified by Stage 1 as satisfying all of T-04's acceptance criteria via the pair.
- **`tokenizeWords` instead of `UNICODE_WORD_CHAR`**: T-01's acceptance criteria named `UNICODE_WORD_CHAR` specifically; used the existing `tokenizeWords` tokenizer instead, which achieves the same Unicode-safety guarantee (never uses ASCII `\b`) via a different mechanism. Verified correct by Stage 1.

### Notes

Waves 1 and 2 were implemented as one continuous pass rather than pausing at the Wave 1→2 boundary, since Wave 2's tasks (T-04/T-05) directly depend on Wave 1's `token-swap.ts` (T-01) and there was no reason to interrupt mid-flow. This file covers both; no separate wave-2-context.md was produced.

**Known, documented gap (not a defect — confirmed in-scope-as-is by Stage 1 review):** per-hunk accept/reject (the CM6 inline-overlay's `onAcceptHunk`/`onRejectHunk` bridge, a more granular mechanism than whole-paragraph accept/ignore) is NOT instrumented. A user who rejects one specific word-swap hunk via the Two-Tab idiom's mini ✕ button while accepting the rest of the paragraph has that specific negative signal invisible to `computeCorrectionStats`. FR-001's wording describes whole-proposal-level capture, so this is within approved scope for Phase 1, but it's a real accuracy limitation for FR-003's negative-signal suppression that should be considered if Phase 2 is scoped.

**Non-blocking finding surfaced during review (out of this spec's scope, flagged for awareness):** the dead/unwired `MonolingualSink.onReviewed` in `packages/skrebe-editor/src/review/sink.ts` (spec 058 scaffolding, never instantiated anywhere in `skrebe-web`) carries the _exact same_ `segmentId`/TM-ingestion bug pattern that was found and fixed in this wave (see Wave Review Result below). Whoever eventually wires up `MonolingualSink` should fix this proactively rather than reintroducing the bug.

---

## Confessions — Wave 1-2

### T-01: `toTokenSwap()`

- **Shortcuts**: None.
- **Assumptions**: `normalizeTMKey`'s whitespace-collapse/NFC-normalize behavior is safe for 1-2 word swap keys; not stress-tested against pathological Unicode (combining marks, RTL) since Kriolu/Portuguese/English don't use those.
- **Uncertainties**: The after-side token-count guard is a self-motivated addition beyond the literal task description (guards against insertions that merge/split words past the cap) — real-world hit-rate on this guard firing is unknown until T-06's manual smoke test.
- **Deviations**: Used `tokenizeWords` instead of the named `UNICODE_WORD_CHAR` (see Key Decisions above) — verified equivalent-in-effect by Stage 1 review.

### T-02/T-03: page.tsx wiring

- **Shortcuts**: Inlined the emission logic at each call site rather than one shared helper, since each site has different local variables in scope (`proposal` vs `paragraphId`/`id`) and inlining kept each diff small. Stage 2 review confirmed no drift currently exists across the 4 emission sites.
- **Assumptions**: `proofread.state.proposals[id]` still holds the pre-mutation proposal at read time (standard React closure-over-current-render-state) — not integration-tested (see testing-wave decision below).
- **Uncertainties**: Real scope expansion beyond approved tasks.md (rejectAll/Escape sites) — see Key Decisions. Known per-hunk coverage gap — see Notes.
- **Deviations**: Expanded reject-path wiring from the described "4 sites" to 8 (4 ignore + 4 reject-all), all verified necessary by Stage 1.
- **Bug found and fixed mid-wave**: the initial accept-path emissions included `segmentId: paragraphId` on `type: "approved"` events, which unintentionally triggered `useSkrebeController`'s TM-ingestion side effect (`handleApproval`), firing a spurious "not saved to translation memory" toast on every proofread accept. Fixed by omitting `segmentId` from those two emissions (reject-path emissions correctly keep it — confirmed harmless since only `"approved"` events trigger that side effect). Caught by Stage 1 spec-compliance review, fix independently re-verified.

### T-04: `computeCorrectionStats()`

- **Shortcuts**: None.
- **Assumptions**: The two-function split (raw aggregator + `selectReadyCandidates` filter) wasn't explicitly requested but satisfies all acceptance criteria per Stage 1's verification.
- **Uncertainties**: None significant.
- **Deviations**: Added `selectReadyCandidates` as a second exported function.

### T-05: Dev-only readout

- **Shortcuts**: None.
- **Assumptions**: `bundle?.meta?.id` (not `bundle?.id`, which doesn't exist) is the correct per-document identity.
- **Uncertainties**: None.
- **Deviations**: None.
- **Bug found and fixed mid-wave**: the effect originally read `reviewLogEvents` (the type-filtered, newest-first view `useReviewLog` produces for the panel UI) instead of the raw `bundle.reviewLog`, which would silently under-report (e.g. hide all `rejected` events whenever the Review Log filter wasn't "all"), defeating the readout's purpose. Fixed to read `bundle?.reviewLog ?? []` directly. Caught by Stage 2 code-quality review.

---

## Wave Review Result

**Stage 1 (Spec Compliance)**: ISSUES (1 BLOCKER — TM-ingestion `segmentId` bug) → fixed → re-reviewed → **PASS**
**Stage 2 (Code Quality)**: ISSUES (3 Important — debug-readout data source bug, an under-specified collision test, missing after-side-guard test coverage) → all 3 fixed → **APPROVED WITH NOTES** (fixes verified via fresh test/typecheck/lint command output rather than a second full review pass, per the bounded-retry allowance — Stage 1 already consumed one full re-review cycle)
**Verdict**: APPROVED WITH NOTES
**Notes**: All 4 issues found across both stages were real, correctly identified, and fixed. The most significant was the TM-ingestion side-effect bug (Stage 1) — a genuine UX regression on the most common proofread action that would have shipped invisibly without this review. The debug-readout data-source bug (Stage 2) would have quietly undermined the entire Phase 1 hypothesis-validation goal (FR-010) by under-reporting rejected events whenever a filter was active.
**Fix cycles**: 2 (1 per stage)

---

## Next Wave: Wave 3

### Tasks

| Task | Title                                                  | Effort | Dependencies Met? |
| ---- | ------------------------------------------------------ | ------ | ----------------- |
| T-06 | Manual smoke test — validate the hypothesis end-to-end | S      | Yes               |

### Files to Modify

None — manual/browser verification only.

### Prerequisites

- Dev server running (`pnpm dev:web`)
- A test project/document to exercise accept/reject flows against

---

## Git State

- **Branch:** `main`
- **Last commit:** (no new commit yet — changes are uncommitted working-tree edits)
- **Diff stat:** 111 insertions, 10 deletions, 1 file changed (`page.tsx`) + 4 new files

---

## Resume Instructions

To continue from Wave 3:

```bash
/core:develop @arkhe/specs/059-suggest-to-save-feedback-loop/
```

---

## Session Metadata

- **Waves completed:** 2 of 3 (combined into this one context file)
- **Total tasks completed:** 5 of 6
- **Tasks deferred:** 0
- **Elapsed waves:** 1-2
- **Remaining waves:** 3
