# Tasks — 058 Editor Review Unification

**Spec:** 058-editor-review-unification · **Plan:** [plan.md](plan.md) · **ADR:** [0029](../../../docs/adr/0029-unified-review-model.md)

Waves = the 5 dependency-ordered PRs. Tests are embedded per task (each wave's gate is vitest
green / `eval:proofread` unchanged) — no separate testing wave.

## Dependency Diagram

```mermaid
graph LR
  subgraph W1[Wave 1 · PR1 text-core domain + migration]
    T01[T-01: domain types]
    T02[T-02: schema v0.4 + migration]
    T03[T-03: reconcile re-key]
  end
  subgraph W2[Wave 2 · PR2 Source/Sink seams]
    T04[T-04: ProposalSource ×2]
    T05[T-05: ApprovalSink ×2]
  end
  subgraph W3[Wave 3 · PR3 re-point proofread]
    T06[T-06: proofread → unified]
  end
  subgraph W4[Wave 4 · PR4 translate inline-diff]
    T08[T-08: mount overlay + mode wiring]
    T07[T-07: TranslateSource in AI Draft]
  end
  subgraph W5[Wave 5 · PR5 durable reviewed-status]
    T09[T-09: approval + status decorations]
    T10[T-10: mobile + a11y]
  end
  T01 --> T02
  T01 --> T03
  T02 --> T04
  T03 --> T04
  T02 --> T05
  T04 --> T06
  T05 --> T06
  T06 --> T08
  T08 --> T07
  T07 --> T09
  T09 --> T10
```

## Summary

| Task | Wave/PR | Type     | Effort | Deps      | Files (lead)                                                |
| ---- | ------- | -------- | ------ | --------- | ----------------------------------------------------------- |
| T-01 | 1       | feature  | M      | —         | text-core `bundle/types.ts`, `index.ts`                     |
| T-02 | 1       | feature  | L      | T-01      | `bundle/constants.ts`, `migrate.ts`, `validate.ts` (+tests) |
| T-03 | 1       | refactor | M      | T-01      | `bundle/segments.ts` (+test)                                |
| T-04 | 2       | feature  | L      | T-02,T-03 | skrebe-editor `ProposalSource`/`Translate`/`Proofread`      |
| T-05 | 2       | feature  | M      | T-02      | skrebe-editor `ApprovalSink`/`Bilingual`/`Monolingual`      |
| T-06 | 3       | refactor | L      | T-04,T-05 | skrebe-web proofread bridge + `page.tsx`                    |
| T-08 | 4       | feature  | M      | T-06      | `extensions.ts`, `page.tsx` wiring                          |
| T-07 | 4       | feature  | L      | T-08      | `EditorView.tsx`                                            |
| T-09 | 5       | feature  | L      | T-07      | approval keymap, both `segment-decorations.ts`              |
| T-10 | 5       | feature  | M      | T-09      | mobile `BottomSheet`, a11y                                  |

**Total: 10 tasks · ~34–44h.**

---

## T-01: Unified Proposal + ReviewStatus domain types

**Type**: feature · **Priority**: P0 · **Effort**: M · **Dependencies**: none · **Wave**: 1 · **Status**: COMPLETED
**Files**: `packages/text-core/src/bundle/types.ts`, `packages/text-core/src/bundle/index.ts`, `packages/text-core/src/index.ts`

### Description

Add the mode-agnostic domain types: `Proposal`, `ProposalHunk`, `ProposalCategory` (generalize the
proofread shapes; add `provenance: "translate" | "proofread"`), `ReviewStatus` (`draft|edited|reviewed`),
and `ReviewRecord` (`{lastRunAt?, units: Record<pid,{status,ignored?}>, pendingProposals: Proposal[]}`).
Export from both index barrels. Do NOT yet remove `proofread`/`Segment.status` (T-02/T-03 do that).

### Acceptance Criteria

- [x] `Proposal`/`ProposalHunk`/`ProposalCategory`/`ReviewStatus`/`ReviewRecord` exported from text-core root.
- [x] `provenance` required on `Proposal`.
- [x] `ProposalCategory` superset of `PersistedProofreadCategory` + `"translation"`.
- [x] text-core builds; no consumer breakage yet.

### Verification

```bash
pnpm build:core && pnpm test:core
```

**Expected:** build + vitest pass.

---

## T-02: Bundle schema v0.4 + migration + validation

**Type**: feature · **Priority**: P0 · **Effort**: L · **Dependencies**: T-01 · **Wave**: 1 · **Status**: COMPLETED
**Files**: `bundle/constants.ts`, `bundle/migrate.ts`, `bundle/migrate.test.ts`, `bundle/validate.ts`, `bundle/validate.test.ts`, `bundle/types.ts`

### Description

Add `review?: ReviewRecord` to `DocumentBundle`; remove `proofread?`. Bump `BUNDLE_VERSION` `0.3→0.4`.
Add `migrateV03toV04` folding `target.segments[].status`→`review.units` (`approved`→`reviewed`),
`proofread.proposals`→`review.pendingProposals` (+`provenance:"proofread"`), `proofread.ignored[]`→
`units[pid].ignored`, `proofread.lastRunAt`→`review.lastRunAt`. Hand-written `validateBundle` accepts v0.4.

### Acceptance Criteria

- [x] `migrateV03toV04` is lossless for both a bilingual-with-approvals and a monolingual-with-proofread v0.3 fixture (inline factories, mirror `v02Bundle()`).
- [x] `approved`→`reviewed`, `ignored` set, and `lastRunAt` all preserved.
- [x] `validateBundle` accepts v0.4 (optional `review`) and still reads v0.3 via migration.
- [x] **Lead-risk test:** `paragraphId` hash stability — whitespace-only edit keeps id; content edit changes it (status must be re-derivable).

### Verification

```bash
pnpm test:core -- bundle/migrate bundle/validate
```

**Expected:** migration + validation tests pass.

---

## T-03: Re-key segment reconciliation to review.units

**Type**: refactor · **Priority**: P0 · **Effort**: M · **Dependencies**: T-01 · **Wave**: 1 · **Status**: COMPLETED
**Files**: `bundle/segments.ts`, `bundle/segments.test.ts`

### Description

`reconcileSegments`/`SegmentTransition` currently read/write `Segment.status`. Re-point the review
axis to `review.units[paragraphId]` (status assignment on new/changed/matched paragraphs). `Segment`
keeps `start/end/confidence` for ASR.

### Acceptance Criteria

- [x] New paragraph → `draft`; exact match retains status; positional/content change → `edited`; downgrades `reviewed`→`edited` on edit.
- [x] No `Segment.status` write remains in `segments.ts`.
- [x] `segments.test.ts` updated to assert `review.units` transitions.

### Verification

```bash
pnpm test:core -- bundle/segments
```

**Expected:** pass.

---

## T-04: ProposalSource interface + TranslateSource + ProofreadSource

**Type**: feature · **Priority**: P0 · **Effort**: L · **Dependencies**: T-02, T-03 · **Wave**: 2 · **Status**: COMPLETED
**Files**: `packages/skrebe-editor/src/review/source.ts` (+ impls + tests)

### Description

`ProposalSource.generate(units, ctx) → Proposal[]`. `ProofreadSource` wraps the existing
`/api/proofread` service (output identical modulo `provenance`). `TranslateSource` wraps
`/api/translate`, diffing current target vs AI output per paragraph into `Proposal` (empty `before`
→ single insert hunk). Neither reads global mode.

### Acceptance Criteria

- [x] `ProofreadSource` proposal shape parity with pre-058 proofread proposals.
- [x] `TranslateSource`: empty target → 1 insert hunk; non-empty → multi-hunk diff via `buildHunks`.
- [x] Both pure `(units, ctx) → Proposal[]`; unit-tested.

### Verification

```bash
pnpm -C packages/skrebe-editor test -- review/source
```

**Expected:** pass.

---

## T-05: ApprovalSink interface + BilingualSink + MonolingualSink

**Type**: feature · **Priority**: P0 · **Effort**: M · **Dependencies**: T-02 · **Wave**: 2 · **Status**: COMPLETED
**Files**: `packages/skrebe-editor/src/review/sink.ts` (+ impls + tests)

### Description

`ApprovalSink.onReviewed(unit, before, after)`. `BilingualSink` = TM upsert (conf 1.0, `approved:true`,
segment-keyed dedup) preserving the alignment guard (`useTMIngestion.ts:149-155`). `MonolingualSink`
appends `{paragraphId, before, after}` to a `ReviewEvent.data` entry (no glossary/dict write — Step 3).

### Acceptance Criteria

- [x] `BilingualSink` reproduces today's TM auto-write incl. alignment guard + unapprove delete-by-key.
- [x] `MonolingualSink` writes a structured `ReviewEvent.data` payload; zero prompt/API effect.
- [x] Unit-tested.

### Verification

```bash
pnpm -C packages/skrebe-editor test -- review/sink
```

**Expected:** pass.

---

## T-06: Re-point proofread onto the unified pipeline (parity)

**Type**: refactor · **Priority**: P0 · **Effort**: L · **Dependencies**: T-04, T-05 · **Wave**: 3 · **Status**: COMPLETED
**Files**: `skrebe-web/src/lib/proofread/types.ts`, `hooks/useProofread.ts`, `app/(app)/editor/[id]/page.tsx`, `lib/proofread/__tests__/persistence.test.ts`

### Description

Route monolingual proofread through `ProofreadSource` + `MonolingualSink`. Re-point the persistence
bridge (`serializeForPersistence`/`proofreadSnapshotsEqual`/HYDRATE + `page.tsx` load/save) to
`review.pendingProposals`. **Delete** the old `PersistedProofread`-specific path — no dormant second path.

### Acceptance Criteria

- [x] Whole-doc + ✦ single-paragraph proofread byte-identical to pre-058 (UX + proposals).
- [x] `eval:proofread` regression unchanged.
- [x] Persistence test re-pointed to `review.pendingProposals`; `bundle.proofread` no longer referenced.

### Verification

```bash
pnpm -C packages/skrebe-web test && pnpm -C packages/skrebe-web eval:proofread
```

**Expected:** vitest green; eval:proofread parity.

---

## T-08: Mount review overlay in bilingual + mode-select source/sink

**Type**: feature · **Priority**: P1 · **Effort**: M · **Dependencies**: T-06 · **Wave**: 4 · **Status**: COMPLETED
**Files**: `packages/skrebe-editor/src/editor/extensions.ts`, `skrebe-web/src/app/(app)/editor/[id]/page.tsx`

### Description

Mount the one review overlay in both modes; collapse `extensions.ts:56,76-83,99-211` mode branches to
presentation-only (theme/line-numbers). Page wiring selects `ProposalSource`/`ApprovalSink` by mode;
reducer/overlay/rail shared.

### Acceptance Criteria

- [x] Overlay + rail render in bilingual (no monolingual-only gating left except presentation).
- [x] Source/sink chosen by `bundle.mode`.
- [x] Monolingual unchanged (parity preserved from T-06).

### Verification

```bash
pnpm build:web && pnpm -C packages/skrebe-web test
```

**Expected:** pass.

---

## T-07: Route bilingual "AI Draft" through TranslateSource (inline diff)

**Type**: feature · **Priority**: P1 · **Effort**: L · **Dependencies**: T-08 · **Wave**: 4 · **Status**: COMPLETED
**Files**: `packages/skrebe-web/src/components/EditorView.tsx`

### Description

Replace the wholesale `onTargetChange(result.translation)` (`EditorView.tsx:178-231`) with a
`TranslateSource`-driven proposal flow: non-empty target paragraph → hunked overlay; empty → single
insert hunk; whole-doc populates the rail. Accepting hunks applies text + sets `ReviewStatus="edited"`
(NOT auto-approve). Preserve TM gutter bands (`segmentBands`/`segmentMatches`).

### Acceptance Criteria

- [x] Non-empty target → reviewable hunked diff; empty → fast single-insert.
- [x] Whole-doc run → one proposal per changed paragraph in the rail.
- [x] TM gutter bands still render; no auto-approve on hunk accept.

### Verification

```bash
pnpm build:web && pnpm -C packages/skrebe-web test
```

**Expected:** pass; manual bilingual smoke (AI Draft over existing target shows diff).

---

## T-09: Durable reviewed-status — approval + decorations, both modes

**Type**: feature · **Priority**: P1 · **Effort**: L · **Dependencies**: T-07 · **Wave**: 5 · **Status**: COMPLETED
**Files**: `app/(app)/editor/[id]/page.tsx` (keymap), `packages/skrebe-editor/src/hooks/useSegments.ts`, `packages/skrebe-editor/src/editor/segment-decorations.ts`, `packages/skrebe-web/src/lib/editor/segment-decorations.ts`

### Description

One approval keymap (generalize `page.tsx:2543-2560` Cmd/Ctrl+Shift+Enter) sets `reviewed` in both modes
→ fires the mode's sink. Monolingual whole-doc **excludes** `reviewed` paragraphs (downgrade on edit).
Both `segment-decorations.ts` copies drive line classes from `review.units`.

### Acceptance Criteria

- [x] Approval sets `reviewed` + fires `BilingualSink`/`MonolingualSink` by mode.
- [x] Monolingual re-run skips `reviewed` paragraphs unless edited.
- [x] Reviewed marker renders in both modes from `review.units` (both decoration copies in sync).

### Verification

```bash
pnpm -C packages/skrebe-web test && pnpm -C packages/skrebe-editor test
```

**Expected:** pass.

---

## T-10: Mobile parity + accessibility (both modes)

**Type**: feature · **Priority**: P2 · **Effort**: M · **Dependencies**: T-09 · **Wave**: 5 · **Status**: COMPLETED
**Files**: `skrebe-web` rail/BottomSheet wiring, editor a11y

### Description

Rail renders in the mobile `BottomSheet` in both modes; keyboard nav + focus rings for hunk
accept/reject + approval; axe-core clean in each mode.

### Acceptance Criteria

- [x] Rail in mobile BottomSheet (both modes), tap targets ≥44px.
- [x] Keyboard-navigable hunk + approval actions, visible focus.
- [x] axe-core scan: no new violations in either mode.

### Verification

```bash
pnpm -C packages/skrebe-web test
```

**Expected:** pass (incl. axe assertions).
