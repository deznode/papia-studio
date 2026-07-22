# Suggest-to-Save Feedback Loop Tasks

**Spec:** 059-suggest-to-save-feedback-loop
**Total Tasks:** 6
**Estimated Effort:** ~11-16 hours

---

## Wave 1 (Parallel - No Dependencies)

### T-01: `toTokenSwap()` — word-boundary-snapped, diacritic-sensitive token swap candidates

**Type**: feature
**Priority**: P1
**Effort**: M (2-4h)
**Status**: COMPLETED
**Dependencies**: none
**Wave**: 1
**Files**: `packages/skrebe-web/src/lib/proofread/token-swap.ts`, `packages/skrebe-web/src/lib/proofread/__tests__/token-swap.test.ts`

#### Description

New pure function `toTokenSwap(hunk, paragraphText)` that takes a char-level `ProofreadHunk` (from the existing `buildHunks` in `packages/skrebe-web/src/lib/editor/proofread-overlay.ts`) and snaps its boundaries outward to whole-word edges using `UNICODE_WORD_CHAR` (`@papia/text-core`). Returns `null` when the snapped span covers more than 2 whitespace-delimited tokens (structural rephrase, not a spelling variant — FR-002). Produces a `TokenSwapCandidate { key, normBefore, normAfter }` using `normalizeTMKey` (`@papia/text-core`, NFC + casefold, diacritic-preserving) for the normalized forms.

#### Acceptance Criteria

- [ ] `mas`/`más` and `e`/`é` normalize to **distinct** keys (diacritics never collapse)
- [ ] A hunk whose snapped span covers >2 tokens returns `null`
- [ ] A whitespace-only or no-op change (`normBefore === normAfter`, or either empty) returns `null`
- [ ] Boundary snapping uses `UNICODE_WORD_CHAR`, not ASCII `\b` (known project gotcha — `/\bsa\b/.test("saúdi")` is `true` with ASCII `\b`)
- [ ] `ProofreadHunk` type confirmed exported from `proofread-overlay.ts` before import (add export there if it's currently local-only)

#### Technical Notes

Confirm exact export surface of `buildHunks`/`ProofreadHunk` in `packages/skrebe-web/src/lib/editor/proofread-overlay.ts` before writing the import — architecture review flagged this as unverified. If `ProofreadHunk` isn't exported, either add the export or use a structurally duck-typed local interface (`{beforeStart, beforeEnd, insText}`) to avoid modifying the diff module's public surface unnecessarily.

#### Verification

```bash
pnpm -C packages/skrebe-web exec vitest run src/lib/proofread/token-swap.test.ts
```

**Expected:** All tests pass, including explicit diacritic-pair and >2-token-exclusion cases.

---

### T-02: Wire accept-path `review-correction` emission (single + bulk accept)

**Type**: feature
**Priority**: P1
**Effort**: S (1-2h)
**Status**: COMPLETED
**Dependencies**: none
**Wave**: 1
**Files**: `packages/skrebe-web/src/app/(app)/editor/[id]/page.tsx`

#### Description

In `handleProofreadAccept` (~line 2085) and `handleProofreadAcceptAll`'s per-item `applyOne` callback (~line 2040), call `handleReviewEvent({ type: "approved", segmentId: paragraphId, data: { kind: "review-correction", paragraphId, before: proposal.before, after: proposal.after } })` before or after the existing `proofread.acceptCard(paragraphId)` call. **Both** call sites must get the emission — accept-all is not optional, or Phase 1's hit-rate data will systematically undercount "Accept All" users.

#### Acceptance Criteria

- [ ] Accepting a single proofread card appends a `type: "approved"` event with `data.kind === "review-correction"` to `bundle.reviewLog`
- [ ] Using "Accept All" appends one such event **per accepted item**, not just one for the batch
- [ ] No change to existing accept behavior/UX — this is additive logging only
- [ ] Confirm exact current line numbers before editing (architecture estimates ~2040/~2085 — verify against current `page.tsx`, which may have shifted)

#### Technical Notes

`handleReviewEvent` is already in scope in `page.tsx` (threaded from `editorController.actions.onReviewEvent`) — no new import or DI seam needed. Do NOT introduce `MonolingualSink` from `@papia/skrebe-editor`; it is unconsumed elsewhere in the app and out of scope for this spec (see plan.md Decision Rationale).

#### Verification

```bash
grep -n 'kind: "review-correction"' "packages/skrebe-web/src/app/(app)/editor/[id]/page.tsx"
```

**Expected:** At least 2 occurrences (one in `handleProofreadAccept`, one in `handleProofreadAcceptAll`'s `applyOne`).

---

### T-03: Wire reject-path `review-correction` emission (new capture — FR-001)

**Type**: feature
**Priority**: P1
**Effort**: S (1-2h)
**Status**: COMPLETED
**Dependencies**: none
**Wave**: 1
**Files**: `packages/skrebe-web/src/app/(app)/editor/[id]/page.tsx`

#### Description

Add a `handleProofreadIgnore` wrapper function that emits `handleReviewEvent({ type: "rejected", segmentId: id, data: { kind: "review-correction", paragraphId: id, before: proposal.before, after: proposal.after } })` before calling the existing `proofread.ignoreCard(id)`. Replace all 4 current direct references to `proofread.ignoreCard` (the `onIgnore={proofread.ignoreCard}` prop at ~lines 2790/2976/3036, and the keyboard shortcut handler at ~line 2528) with `handleProofreadIgnore`. This is the core new capture this spec was scoped around — no reject-path emission exists anywhere in the app today.

#### Acceptance Criteria

- [ ] Rejecting/ignoring a proofread card via any of the 4 entry points (2 UI card variants, keyboard shortcut, and any bulk-reject path if one exists) appends a `type: "rejected"` event with `data.kind === "review-correction"` to `bundle.reviewLog`
- [ ] All 4 call sites are updated — grep for `proofread.ignoreCard` should show zero remaining direct references outside the new wrapper's own body
- [ ] No change to existing ignore/reject UX — additive logging only
- [ ] Confirm exact current line numbers before editing (architecture estimates 2528/2790/2976/3036 — verify against current `page.tsx`)

#### Technical Notes

Do not touch `packages/skrebe-editor/src/review/sink.ts` (pre-existing, unconsumed `MonolingualSink`/`onRejected` machinery) — flagged as separate tech debt, out of scope per plan.md.

#### Verification

```bash
grep -n "proofread.ignoreCard" "packages/skrebe-web/src/app/(app)/editor/[id]/page.tsx"
```

**Expected:** Only the definition inside `handleProofreadIgnore` itself references `proofread.ignoreCard`; no other direct call sites remain.

---

## Wave 2 (Depends on Wave 1)

### T-04: `computeCorrectionStats()` — recurrence aggregation with permanent reject-suppression

**Type**: feature
**Priority**: P1
**Effort**: M (2-4h)
**Status**: COMPLETED
**Dependencies**: [T-01]
**Wave**: 2
**Files**: `packages/skrebe-web/src/lib/proofread/correction-stats.ts`, `packages/skrebe-web/src/lib/proofread/__tests__/correction-stats.test.ts`

#### Description

Pure reducer `computeCorrectionStats(reviewLog: ReviewEvent[], opts?: { threshold?: number }): CorrectionStat[]`. Filters `reviewLog` to events where `data?.kind === "review-correction"`; for each, re-derives hunks via `buildHunks(before, after)` and reduces each hunk through `toTokenSwap` (T-01), dropping `null`s. Aggregates by token-swap key: `count` (approved occurrences), `rejectedCount` (rejected occurrences — any value >0 permanently suppresses the key from any "ready" view regardless of `count`), `paragraphIds` (for the ≥2-distinct-paragraph gate — **never** dedupe on raw `paragraphId` alone since it's unstable across edits per Phase 0's confirmed `hash:offset` finding), `firstSeen`/`lastSeen`. Default threshold `N=3` as a local constant (`DEFAULT_THRESHOLD = 3`), overridable via `opts.threshold` — do not wire `papia.config.json` in this phase.

#### Acceptance Criteria

- [ ] A key with ≥3 accepted occurrences across ≥2 distinct paragraphs is included in the output as "ready"
- [ ] A key with any rejected occurrence is excluded regardless of accept count (permanent suppression)
- [ ] Repeatedly editing and re-accepting the _same_ paragraph does not inflate `count` past what distinct-paragraph gating would allow (paragraphId-instability test)
- [ ] `CorrectionStat` includes `suppressedAt?`/`savedAsRuleAt?` as always-`undefined` optional fields in Phase 1 (no persistence wired yet — reserved for Phase 2)
- [ ] Function is pure — no IDB/fs access, callable with a plain in-memory `ReviewEvent[]`

#### Technical Notes

`CorrectionStat` shape per plan.md: `{ normBefore, normAfter, count, paragraphIds, docIds, firstSeen, lastSeen, rejectedCount, suppressedAt?, savedAsRuleAt? }`. `docIds` may be a single-element array (current document only) in Phase 1 — cross-document aggregation is deferred; do not build multi-bundle iteration in this task.

#### Verification

```bash
pnpm -C packages/skrebe-web exec vitest run src/lib/proofread/correction-stats.test.ts
```

**Expected:** All tests pass, including the permanent-suppression and paragraphId-instability cases.

---

### T-05: Dev-only debug readout (FR-010 Phase 1 deliverable)

**Type**: task
**Priority**: P2
**Effort**: S (1-2h)
**Status**: COMPLETED
**Dependencies**: [T-02, T-03, T-04]
**Wave**: 2
**Files**: `packages/skrebe-web/src/app/(app)/editor/[id]/page.tsx`

#### Description

Add a `useEffect` near where `reviewLogEvents` is already destructured (~line 785), gated on `process.env.NODE_ENV !== "production"`, that calls `computeCorrectionStats(reviewLogEvents)` and `console.table`s the result whenever the log changes and the result is non-empty. No new component, no new route, nothing shipped to end users — this satisfies FR-010's "surfaced via a dev/debug readout, no end-user UI" literally, and is trivially deleted/promoted once Phase 2 is scoped.

#### Acceptance Criteria

- [ ] Effect only runs when `NODE_ENV !== "production"`
- [ ] `console.table` fires only when `computeCorrectionStats` returns a non-empty array
- [ ] No new UI component, no change to any user-visible surface

#### Verification

```bash
grep -n "computeCorrectionStats" "packages/skrebe-web/src/app/(app)/editor/[id]/page.tsx"
```

**Expected:** One call site inside a `NODE_ENV`-gated `useEffect`.

---

## Wave 3 (Depends on Wave 2)

### T-06: Manual smoke test — validate the hypothesis end-to-end

**Type**: task
**Priority**: P1
**Effort**: S (1-2h)
**Status**: COMPLETED
**Dependencies**: [T-05]
**Wave**: 3
**Files**: none (manual verification)

#### Description

Run the dev server and exercise a real monolingual-proofread editing session: accept and reject a mix of proofread suggestions repeatedly (including some intentionally-repeated corrections) across one project. Confirm `bundle.reviewLog` actually accumulates `review-correction` events end-to-end (not just in unit tests), and read the `console.table` output to sanity-check whether real corrections produce recurring single-token swaps at a rate that would justify Phase 2. This is the actual gate FR-010 exists for — a code deliverable alone doesn't satisfy it.

#### Acceptance Criteria

- [ ] `pnpm dev:web` session confirms `bundle.reviewLog` grows on both accept and reject actions
- [ ] `console.table` output observed at least once with real (non-synthetic) data
- [ ] A go/no-go judgment recorded (even informally) on whether the observed hit rate justifies scoping Phase 2

#### Technical Notes

No automated verification command — this is a manual UX/data-validation step. Record findings in the spec.md or as a follow-up note for whoever scopes Phase 2.

#### Verification

```
Manual: pnpm dev:web, exercise accept/reject flows, inspect browser console and IndexedDB bundle.reviewLog
```

**Expected:** Observable `reviewLog` growth and at least one non-empty `console.table` printout.

---

## Dependency Diagram

```mermaid
graph TD
    subgraph Wave1[Wave 1 - No Dependencies]
        T01[T-01: toTokenSwap]
        T02[T-02: Accept-path emission]
        T03[T-03: Reject-path emission]
    end

    subgraph Wave2[Wave 2]
        T04[T-04: computeCorrectionStats]
        T05[T-05: Dev-only readout]
    end

    subgraph Wave3[Wave 3]
        T06[T-06: Manual smoke test]
    end

    T01 --> T04
    T02 --> T05
    T03 --> T05
    T04 --> T05
    T05 --> T06
```

**Legend:**

- Tasks in same subgraph can run in parallel
- Arrows show blocking dependencies
- Critical path: T-01/T-02/T-03 → T-04 → T-05 → T-06

---

## Summary

| Wave      | Tasks            | Effort       | Dependencies     |
| --------- | ---------------- | ------------ | ---------------- |
| 1         | T-01, T-02, T-03 | M, S, S      | none             |
| 2         | T-04, T-05       | M, S         | T-01, T-02, T-03 |
| 3         | T-06             | S            | T-05             |
| **Total** | 6                | ~11-16 hours |                  |
