# Wave 3 Context — Suggest-to-Save Feedback Loop

**Spec:** 059-suggest-to-save-feedback-loop
**Wave:** 3 of 3
**Generated:** 2026-07-22
**Session:** completed

---

## Feature Summary

T-06 is the manual smoke test gating FR-010's actual purpose: confirm the Phase 1 capture + aggregation pipeline works end-to-end in the real, live editor (not just unit tests), and observe whether real corrections produce recurring single-token swaps.

**Spec path:** `arkhe/specs/059-suggest-to-save-feedback-loop/`

---

## Completed Wave 3 Summary

### Tasks Completed

| Task | Title                                                  | Effort | Status    |
| ---- | ------------------------------------------------------ | ------ | --------- |
| T-06 | Manual smoke test — validate the hypothesis end-to-end | S      | COMPLETED |

### Method

No BYOK Gemini key was available, so the real `/api/proofread` LLM call couldn't be exercised. Rather than skip the smoke test, the `/api/proofread` network response was mocked (via Playwright CLI route interception) to return controlled `bo`→`bu` proposals — this tests exactly what needed testing (the app's own accept/reject/capture wiring), without depending on LLM output quality.

Steps performed against a live `pnpm dev:web` session:

1. Created a new monolingual ("Kriolu draft") document via the real UI.
2. Typed 4 paragraphs, each containing a `bo`→`bu` correction opportunity.
3. Mocked `/api/proofread` to return the 4 matching proposals (reading the real request body's paragraph IDs/text, so proposals matched exactly what the live app expected).
4. Ran "Whole document" proofread — all 4 proposals appeared correctly in the rail.
5. **Accepted proposal #1** (single-card Accept button) → tests `handleProofreadAccept`.
6. **Ignored proposal #2** (single-card Ignore button) → tests `handleProofreadIgnore` (the new capture path).
7. **Clicked "Accept all"** for the remaining 2 proposals → tests `handleProofreadAcceptAll`'s per-item emission.
8. Read `bundle.reviewLog` directly from IndexedDB (bypassing the UI, for independent verification) after each step.
9. Read the monkey-patched `console.table` capture buffer to confirm the dev-debug readout fired with correct data.
10. Screenshotted the final editor state to visually confirm no unintended side effects (specifically checking for the TM-ingestion toast the Stage 1 review had found and fixed).

### Results

**`bundle.reviewLog` accumulated exactly the expected events**, with correct shape:

- 3 `"approved"` events (paragraphs #1, #3, #4) — all correctly **omit** `segmentId` (confirms the TM-ingestion fix holds in a real browser, not just in code review)
- 1 `"rejected"` event (paragraph #2) — correctly **includes** `segmentId` (confirmed harmless)
- All 4 events carry the correct `paragraphId`/`before`/`after` in `data`

**`computeCorrectionStats` correctly aggregated real data**, captured via `console.table`:

```json
[
  {
    "key": "bo␟bu",
    "normBefore": "bo",
    "normAfter": "bu",
    "count": 3,
    "paragraphIds": ["55470f0d:0", "d60268dc:52", "83a822d9:31"],
    "docIds": ["jxvCEE2-5s3LTtArmon54"],
    "rejectedCount": 1
  }
]
```

This is the exact scenario the unit tests already prove `selectReadyCandidates` would suppress (rejectedCount > 0 permanently overrides count clearing the threshold) — now confirmed against real end-to-end data, not just synthetic fixtures.

**No unwanted side effects**: screenshot confirmed the 3 accepted paragraphs show corrected text live in the editor, the rejected paragraph stayed untouched, and no spurious "not saved to translation memory" toast appeared — closing the loop on the Stage 1 blocker fix with real browser evidence.

**Hit-rate observation** (informal, single-session, synthetic-but-realistic data): a repeated single-token correction pattern across distinct paragraphs is picked up cleanly by the reducer with zero false positives or missed events. The core mechanism works as designed. A genuine hit-rate verdict (whether _real_ usage produces this pattern often enough to justify Phase 2) still requires accumulated real-world editing sessions over time — this smoke test validates the _pipe_, not the _rate_.

### Go/No-Go for Phase 2

**Mechanism: GO.** Capture, aggregation, and suppression all work correctly end-to-end.
**Hit-rate: NOT YET DETERMINED** — requires real accumulated usage (this was Phase 1's whole point; the pipe is now built and ready to collect that data via the dev-debug readout in normal use).

---

## Confessions — Wave 3

### T-06: Manual smoke test

- **Shortcuts**: Used network-level response mocking instead of a real LLM call, since no BYOK key was available. This tests the app's own logic thoroughly but does not validate real LLM output quality or real-world proposal shapes (rationale text, category tagging) — those are exercised by the existing `/api/proofread` route tests separately, not this spec.
- **Assumptions**: The synthetic test data (repeated `bo`/`bu` across 4 short paragraphs in one document) is a stand-in for real multi-session, multi-document usage. It proves the mechanism works but cannot itself answer the hit-rate question FR-010 poses.
- **Uncertainties**: The real hit-rate question remains open, as designed — Phase 1's dev-debug readout is now live in the running app for the maintainer to observe over real usage.
- **Deviations**: None from the task's intent; the mocking approach was necessary given the missing API key, not a shortcut around the actual verification goal.

---

## Wave Review Result

**Stage 1/2 review**: Not re-run for Wave 3 — T-06 is a manual verification task with no code changes (no `Files` in tasks.md), so the two-stage code review that applied to Waves 1-2 doesn't apply here. The "review" for this wave is the smoke test itself succeeding with real evidence (IndexedDB reads, captured console output, screenshot), which it did.
**Verdict**: PASS
**Notes**: Clean pass — mechanism fully validated with real browser evidence.
**Fix cycles**: 0

---

## Git State

- **Branch:** `main`
- **Last commit:** `71c936f` — feat(proofread): capture review events for correction mining (spec 059) (#166). _(Corrected 2026-08-23: this line previously read "no new commit yet — changes are uncommitted working-tree edits", which was already false when written; the work had landed.)_
- **Diff stat:** unchanged from Wave 1-2 (T-06 produced no code changes)

---

## Session Metadata

- **Waves completed:** 3 of 3 (all waves complete)
- **Total tasks completed:** 6 of 6
- **Tasks deferred:** 0
- **Elapsed waves:** 1-3
- **Remaining waves:** none — proceed to Phase 4 Step 4.2 (Quality & Completion Gate)
