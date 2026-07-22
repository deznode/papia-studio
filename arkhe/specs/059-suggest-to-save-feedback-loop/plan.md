# Suggest-to-Save Feedback Loop Implementation Plan

**Spec:** 059-suggest-to-save-feedback-loop
**Created:** 2026-07-22
**Architecture:** Minimal-changes — build in the live skrebe-web fork, wire emissions at real call sites

---

## Overview

This implementation run targets **Phase 1 only** (FR-001–FR-004, FR-010): reject-path event capture, token-swap reduction, `CorrectionStat` aggregation, and a dev-debug readout. No end-user UI, no `papia.config.json`/`GlossaryEntryModal`/`db.userPreferences` changes — those are FR-005 through FR-009, explicitly deferred to future specs once Phase 1's hypothesis (do real corrections produce recurring single-token swaps at a useful rate?) is validated.

**Critical correction discovered during architecture design, superseding Phase 0's verification:** the codebase has two parallel copies of the proofread machinery — a newer `packages/skrebe-editor/` package (mid-migration per ADR-0029/spec 058) and the code the live editor actually runs, under `packages/skrebe-web/src/lib/` + `src/components/`. `page.tsx` imports its own local `useProofread` hook, `proofread-overlay.ts`, `ReviewLogPanel.tsx`/`ReviewEventRow.tsx` — **not** the `skrebe-editor` package versions. `MonolingualSink` (the class Phase 0 confirmed emits accept-path `ReviewEvent`s) is exported and unit-tested in `skrebe-editor` but **never instantiated in production** — grepping `packages/skrebe-web` turns up zero consumers. So today, neither the accept nor the reject path emits a single `review-correction` event into `bundle.reviewLog` from real usage. FR-001's "reject-path capture" scope is corrected to: **wire both accept and reject emissions at the real, live call sites**, using the already-live `handleReviewEvent`/`editorController.actions.onReviewEvent` path directly — not the unconsumed `MonolingualSink` class.

**Why minimal-changes over clean-architecture (the alternative seriously considered):** a clean-architecture design (new `text-core/src/corrections/` domain module) would require migrating `page.tsx`'s live proofread accept/reject/ignore flow onto `MonolingualSink` as a prerequisite — an unscoped, unverified migration of shipping, user-facing behavior (no confirmation the skrebe-editor package has full feature parity: hunk-level accept, accept-all, ignore, keyboard shortcuts). That risks regressing a working feature in service of what's supposed to be a low-risk, log-only telemetry experiment, and bundles an unrelated migration into this spec's scope. Minimal-changes builds only where code actually runs today, keeps the new logic as dependency-light pure functions (no framework coupling), and defers any `text-core` promotion to if/when the skrebe-editor migration actually happens and is verified safe.

---

## Technical Architecture

### Component Structure

```
packages/skrebe-web/src/lib/proofread/
├── token-swap.ts          (NEW) toTokenSwap(): char-hunk → word-boundary-snapped swap candidate
├── token-swap.test.ts      (NEW)
├── correction-stats.ts     (NEW) computeCorrectionStats(): pure reducer over reviewLog → CorrectionStat[]
└── correction-stats.test.ts (NEW)

packages/skrebe-web/src/app/(app)/editor/[id]/page.tsx (MODIFIED)
├── handleProofreadAccept        — add review-correction emission
├── handleProofreadAcceptAll     — add review-correction emission (per-item, in applyOne)
├── handleProofreadIgnore (NEW wrapper) — replaces 4 raw `proofread.ignoreCard` call sites
└── dev-only useEffect            — console.table(computeCorrectionStats(reviewLogEvents))

NOT TOUCHED this phase:
├── packages/skrebe-editor/src/review/sink.ts       (pre-existing unconsumed code; flagged as tech debt, not fixed here)
├── packages/skrebe-web/.../GlossaryEntryModal.tsx  (Phase 2)
├── packages/skrebe-web/.../ReviewEventRow.tsx      (Phase 2)
├── packages/text-core/src/config/schema.ts         (Phase 3 — autoWrite/threshold config)
└── packages/skrebe-web/src/lib/storage/user-preferences.ts (Phase 2/3)
```

### Data Flow

```
User clicks accept/ignore on a proofread card or hunk-popover
        │
        ▼
page.tsx: handleProofreadAccept / handleProofreadAcceptAll / handleProofreadIgnore (NEW wrapper)
        │  calls handleReviewEvent({type:"approved"|"rejected",
        │         data:{kind:"review-correction", paragraphId, before, after}})
        ▼
editorController.actions.onReviewEvent (@papia/skrebe-editor, UNCHANGED)
        │  appends event to bundle.reviewLog via updateBundle
        ▼
bundle.reviewLog: ReviewEvent[]  (persisted via existing IDB/FS adapter, UNCHANGED)
        │
        ▼ (read-only, on demand, dev-only)
computeCorrectionStats(reviewLogEvents)
        │  per event: buildHunks(before, after) → toTokenSwap(hunk, before)
        │  aggregate by (normBefore, normAfter) key; permanent reject-suppression;
        │  count >= 3 AND >= 2 distinct paragraphIds gate
        ▼
console.table(stats) — dev-only useEffect, gated on NODE_ENV !== "production"
```

### Key Files

| File                                                        | Purpose                                                                                                                                                                                                                                                                        |
| ----------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `packages/skrebe-web/src/lib/proofread/token-swap.ts`       | `toTokenSwap(hunk, paragraphText)`: snaps char-level hunk boundaries to word edges via `UNICODE_WORD_CHAR` (`@papia/text-core`); returns `null` for >2-token spans; keys via `normalizeTMKey` (NFC + casefold, diacritic-preserving)                                           |
| `packages/skrebe-web/src/lib/proofread/correction-stats.ts` | `computeCorrectionStats(reviewLog, opts?)`: pure reducer — filters `data.kind === "review-correction"`, buckets by token-swap key, tracks count/rejectedCount/distinct-paragraphs, applies permanent reject-suppression                                                        |
| `packages/skrebe-web/src/app/(app)/editor/[id]/page.tsx`    | Emission call sites: `handleProofreadAccept` (~2085), `handleProofreadAcceptAll`'s `applyOne` (~2040), new `handleProofreadIgnore` wrapper replacing 4 `onIgnore={proofread.ignoreCard}` sites (2528, 2790, 2976, 3036); dev-only readout effect near `reviewLogEvents` (~785) |

---

## Implementation Phases

### Phase 1 (this run): Capture + Reducer + Debug Readout

- Wire accept-path emission (accept single + accept-all — both call sites, not just one, to avoid undercounting "Accept All" users)
- Wire reject-path emission via new `handleProofreadIgnore` wrapper (4 call sites)
- `toTokenSwap` + unit tests (diacritic non-collapse: `mas`/`más`, `e`/`é`; >2-token exclusion; empty/no-op guard)
- `computeCorrectionStats` + unit tests (paragraphId-instability handling, permanent reject-suppression, threshold boundary at N=3)
- Dev-only `console.table` readout
- Manual smoke-test: real accept/reject session, confirm `bundle.reviewLog` actually accumulates events end-to-end

### Phase 2 (future spec, gated on Phase 1 hit-rate data): Queue UI

- `GlossaryEntryModal` `initialPolicy` prop
- Save-to-rule queue + badge in Review Log panel
- `suppressedAt` persistence (likely `db.userPreferences`, no new IDB table)

### Phase 3 (future spec): Auto-Write Setting

- `papia.config.json` `autoWrite`/`suggestToSave.threshold` fields
- `db.userPreferences["glossaryAutoWrite"]`
- `GlossaryEntry.origin` provenance marker + session summary UI

---

## Dependencies & Risks

### Dependencies

- `@papia/text-core` exports already used: `UNICODE_WORD_CHAR` (word-boundary snapping), `normalizeTMKey` (diacritic-preserving NFC normalize) — no new text-core exports needed
- Existing `buildHunks`/`ProofreadHunk` from `packages/skrebe-web/src/lib/editor/proofread-overlay.ts`

### Risks

| Risk                                                                                                                                                                              | Mitigation                                                                                                                                                      |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Bulk "Accept All" undercounts if only the single-accept call site gets the emission                                                                                               | Both `handleProofreadAccept` and `handleProofreadAcceptAll`'s `applyOne` must emit — verified in the build checklist, not optional                              |
| `ProofreadHunk` type may not be exported from `proofread-overlay.ts` (only used internally)                                                                                       | Verify export at implementation time; add a duck-typed structural param type if not exported, rather than modifying the diff module's public surface            |
| Two-fork drift: `skrebe-editor`'s `sink.ts` and this new skrebe-web logic could diverge on "what a correction event looks like" if someone later edits one copy and not the other | Explicitly flagged as pre-existing tech debt in the PR description; out of this spec's scope to reconcile                                                       |
| `normalizeTMKey` collapses whitespace/trims — a whitespace-only "correction" could normalize to `normBefore === normAfter` or an empty string, producing junk candidates          | `toTokenSwap` must guard: reject when `normBefore === normAfter` or either is empty                                                                             |
| Console-only debug readout has no audit trail across sessions                                                                                                                     | Acceptable for Phase 1's validation purpose — re-computed on demand from `reviewLog`, nothing persisted; Phase 2 needs real persistence design, not solved here |

---

## Decision Rationale

**Selected Approach:** Minimal-changes (Option A)

**Alternatives Considered:**

1. **Clean-architecture** (new `text-core/src/corrections/` domain module, wire `page.tsx` onto `MonolingualSink`) — rejected because it requires migrating live, shipping proofread behavior onto an unverified, currently-unconsumed package abstraction as a prerequisite. That risk (regressing a working feature) is disproportionate to Phase 1's actual goal (cheap telemetry validation), and the migration itself is a separate, unscoped effort.
2. **Pragmatic-balance** (new `skrebe-editor/src/review/correction-stats.ts`, add a "Wave 0" to wire `MonolingualSink` into `page.tsx` first) — same underlying risk as clean-architecture, just narrower; still bundles an editor-machinery migration into a log-only spec.

**Key Factors:**

- Phase 1's entire purpose (per FR-010) is to cheaply validate a hypothesis before investing in UI — building it on top of an unrelated, unverified migration inverts that risk profile.
- The project's own conventions explicitly discourage premature abstraction and designing for hypothetical futures (cross-package portability isn't needed until something outside skrebe-web actually consumes this).
- The corrections logic is written as dependency-light pure functions, so porting it into `text-core` later (once/if the skrebe-editor migration is real and verified) remains cheap.

---

## Research References

**Topic:** N/A — research skipped (bespoke integration of existing internal primitives, low external-pattern leverage per user decision)
**Cache:** N/A
**Source:** Skipped
