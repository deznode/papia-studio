# Editor Review Unification — Implementation Plan

**Spec:** 058-editor-review-unification
**Status:** In Progress
**Created:** 2026-06-25
**ADR:** [ADR-0029](../../../docs/adr/0029-unified-review-model.md)

---

## Selected Approach

**Unify-first, landed as 5 dependency-ordered PRs.** One mode-agnostic review pipeline; both
modes become configurations of it. Proofread is migrated onto the shared pipeline _within_ this
body of work (PR 3 of 5), so a second parallel system never exists. Rejected alternatives
(piecemeal port, throwaway experiment slice, single mega-PR) per the brainstorming session and
the Phase-2 architecture gate.

## Architecture

Five mode-agnostic concepts (normative names), each with a single home:

```
                 ┌─────────────────────────────────────────────┐
   English seed ─┤ TranslateSource ─┐                           │
                 │                  ├─►  Proposal[]  ──► overlay │ (one CM6 overlay,
   Kriolu seed ──┤ ProofreadSource ─┘   (ephemeral)     + rail  │  both modes)
                 └───────────────────────────────┬──────────────┘
                                                  │ accept hunks → apply text
                                                  ▼
                                         ReviewStatus = "edited"
                                                  │ approve gesture
                                                  ▼
                 ┌─────────────────────────────────────────────┐
                 │ ReviewStatus = "reviewed" (durable, review.units[pid])
                 │            │
                 │            ├─ bilingual ─► BilingualSink  → TMEntry (English-keyed, conf 1.0)
                 │            └─ monolingual ► MonolingualSink → ReviewEvent.data log
                 └─────────────────────────────────────────────┘
```

- **`Proposal` / `ProposalHunk` / `ProposalCategory`** — `@papia/text-core` (generalize the
  proofread shapes; add `provenance: "translate" | "proofread"`).
- **`ReviewStatus` (`draft|edited|reviewed`) + `ReviewRecord`** — `@papia/text-core`, keyed by
  `paragraphId`. Replaces `Segment.status` (review axis) and `PersistedProofread`.
- **`ProposalSource`** — `@papia/skrebe-editor`. `ProofreadSource` wraps today's `/api/proofread`
  service; `TranslateSource` wraps `/api/translate` and diffs current target vs AI output.
- **`ApprovalSink`** — `@papia/skrebe-editor`. `BilingualSink` = the existing TM upsert (+
  alignment guard); `MonolingualSink` = append `{paragraphId, before, after}` to `ReviewEvent.data`.
- **UI** — one CM6 review overlay (`extensions.ts` mounts it in both modes), one
  `ProposalRail`/`Card`/`Popover`/`Toolbar` (already presentational), one approval keymap.

### Data model (bundle v0.3 → v0.4)

```ts
interface ReviewRecord {
  lastRunAt?: string;
  units: Record<
    string /* paragraphId */,
    { status: ReviewStatus; ignored?: boolean }
  >;
  pendingProposals: Proposal[];
}
// DocumentBundle: + review?: ReviewRecord ; − proofread? ; Segment loses the review axis
```

- `BUNDLE_VERSION` `'0.3' → '0.4'` (`bundle/constants.ts:6`).
- `migrateV03toV04` in `bundle/migrate.ts` (mirror `migrateV02toV03`): fold
  `target.segments[].status` → `review.units[pid].status` (`approved`→`reviewed`),
  `proofread.proposals` → `review.pendingProposals` (+`provenance:"proofread"`),
  `proofread.ignored[]` → `review.units[pid].ignored`, `proofread.lastRunAt` → `review.lastRunAt`.
- Hand-written `validateBundle` (`bundle/validate.ts:24-70`) accepts v0.4; `review` optional.
- **No Dexie bump** (blob-stored; lazy upgrade in `idb-adapter.load()`). **IDB-only** persistence
  (FS sidecar excludes it today; FS `review` persistence deferred — see spec Non-Goals).

## Implementation Phases (= the 5 PRs / waves)

**PR 1 — text-core domain + schema migration** (FR-001, FR-002, FR-003)
`bundle/types.ts` (add `Proposal`/`ReviewStatus`/`ReviewRecord`, add `review?`, remove
`proofread?`, drop status from `Segment` review axis), `constants.ts` (v0.4),
`migrate.ts`+`migrate.test.ts` (`migrateV03toV04` + inline-factory tests for bilingual-approvals
and monolingual-proofread v0.3 bundles), `validate.ts`+`validate.test.ts`, `segments.ts`
(`reconcileSegments`/`SegmentTransition` re-key to `review.units`)+`segments.test.ts`, package
`index.ts` exports. **Gate: text-core build + vitest green.**

**PR 2 — Source/Sink seams** (FR-004, FR-005)
`skrebe-editor`: `ProposalSource` interface + `ProofreadSource` (wrap existing service) +
`TranslateSource` (diff current target vs `/api/translate` output → `Proposal[]`, empty `before`
→ single insert hunk); `ApprovalSink` interface + `BilingualSink` (TM upsert + alignment guard
from `useTMIngestion.ts:149-155`) + `MonolingualSink` (`ReviewEvent.data` append). Unit tests for
both sources (proposal-shape parity) and both sinks. **Gate: skrebe-editor build + vitest green.**

**PR 3 — Re-point proofread onto the unified pipeline** (FR-007) — _parity, zero behavior change_
Route monolingual proofread through `ProofreadSource` + `MonolingualSink`; persistence bridge
(`skrebe-web/lib/proofread/types.ts:189-238` + `useProofread.ts` HYDRATE + `page.tsx:460-461,
877-879`) reads/writes `review.pendingProposals` instead of `bundle.proofread`. **Delete** the
old `PersistedProofread`-specific path. **Gate: `eval:proofread` + web vitest unchanged; whole-doc
and ✦ single-paragraph runs byte-identical to pre-058.**

**PR 4 — Translate as the second source (inline diff)** (FR-006, FR-008)
`EditorView.tsx:178-231` routes "AI Draft" through `TranslateSource`; non-empty target paragraph
→ hunked overlay, empty → single insert hunk; whole-doc populates the rail. Mount the review
overlay in bilingual (`extensions.ts:56,76-83,99-211` → presentation-only branches); page wiring
(`page.tsx:2121-2369`) selects source/sink by mode. Preserve TM gutter bands. Accepting hunks sets
`ReviewStatus="edited"` (does NOT auto-approve). **Gate: web build + vitest; manual bilingual smoke.**

**PR 5 — Durable reviewed-status in both modes** (FR-009, FR-010)
One approval keymap (generalize `page.tsx:2543-2560` Cmd/Ctrl+Shift+Enter) sets `reviewed` in both
modes → fires the mode's sink. Monolingual whole-doc excludes `reviewed` paragraphs (downgrade
`reviewed`→`edited` on edit). Both `segment-decorations.ts` copies drive line classes from
`review.units`. Mobile `BottomSheet` + a11y pass in both modes. **Gate: web build + vitest + axe;
monolingual no longer re-checks reviewed paragraphs.**

## Test Strategy

- **text-core (PR 1):** migration round-trip (both v0.3 shapes → v0.4, no loss); `reconcileSegments`
  status transitions; `validateBundle` accepts v0.4 / reads v0.3.
- **seams (PR 2):** `ProofreadSource` proposal parity vs current; `TranslateSource` empty-vs-nonempty
  hunking; `BilingualSink` TM upsert + alignment guard; `MonolingualSink` ReviewEvent payload.
- **regression (PR 3):** `eval:proofread` harness unchanged; proofread persistence test re-pointed.
- **integration (PR 4-5):** bilingual inline-diff accept/reject; reviewed-status exclusion on
  monolingual re-run; axe-core both modes.
- **No hard wall-clock budgets** (CLAUDE.md); gate perf guards on `process.env.CI`.

## Risks

1. **`paragraphId` hash-stability** across whitespace-only edits, splits, merges → status must
   downgrade `reviewed`→`edited` correctly. _Lead risk; resolve in PR 1 with explicit tests._
2. **Approval discoverability** — current bilingual approve is keyboard-only; a visible affordance
   may be wanted (defer to design, non-blocking).
3. **Duplicated `segment-decorations.ts`** (skrebe-editor + skrebe-web) must change together.

## References

See `spec.md` (requirements) and `reuse-matrix.md` (file:line REUSE/ENHANCE/CREATE + integration
audit). ADR-0029 records the decision.
