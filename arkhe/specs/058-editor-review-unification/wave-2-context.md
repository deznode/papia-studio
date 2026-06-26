# Wave 2 Context — 058 Editor Review Unification

**Spec:** 058-editor-review-unification · **Wave/PR:** 2 — Source/Sink seams
**Tasks:** T-04, T-05 (COMPLETED) · **FRs:** FR-004, FR-005
**Gate:** new `src/review/*` vitest → **12 passed (2 files)**. (Full skrebe-editor
suite still red on the Wave-1-deferred `useSegments`/`reconcileSegments` breakage —
resolved in Wave 5 T-09.)

## Architecture (this wave)

- `src/review/source.ts` — `ProposalSource.generate(units, ctx) → Proposal[]`.
  - `ProofreadSource` wraps the injected `ProofreadServiceLike`; maps each
    `ProofreadProposal` → `Proposal` (adds `provenance:"proofread"` + derived
    `hunks` via `buildHunks`; categories/ruleIds/before/after verbatim).
  - `TranslateSource` wraps an injected `TranslateServiceLike` (per-paragraph
    `/api/translate`); `before` = current target paragraph, `after` = AI Kriolu;
    empty `before` → single insert hunk; no-op (after===before) paragraphs and
    source-less units are skipped; `provenance:"translate"`, `categories:["translation"]`.
- `src/review/sink.ts` — `ApprovalSink.onReviewed(unit, before, after)` (+ optional
  `onUnreviewed`).
  - `BilingualSink` = TM upsert (conf 1.0, `approved:true`, English-keyed) with the
    alignment/keying guard preserved (no `sourceText`/`segmentId` → skip); unapprove
    deletes by segment key.
  - `MonolingualSink` = emits an `approved` `ReviewEvent` with a structured
    `{kind:"review-correction", paragraphId, before, after}` `data` payload; zero TM /
    prompt / API effect (ADR-0021 invariance preserved).
- Barrel exports added to `skrebe-editor/src/index.ts`.

## Confessions — Wave 2

### T-04: ProposalSource + TranslateSource + ProofreadSource

- **Shortcuts**: None.
- **Assumptions**: `TranslateServiceLike` is a NEW per-paragraph contract (units →
  translated afters). The host (T-07) will implement it over the existing
  `/api/translate` endpoint — request shape unchanged at the wire, but the
  package-side seam is per-paragraph rather than whole-doc-string. This is the
  intended "translate becomes a source" reshaping (spec §Domain Model #4), not a
  new endpoint.
- **Uncertainties**: `ProofreadSource` adds a `hunks` field the pre-058 proofread
  proposal did not persist (it was always computed on demand via `buildHunks` in the
  reducer/overlay). The values are identical to what the reducer recomputes, so
  there is no behavioral drift; flagged because the AC says "identical modulo
  provenance" and this is a second additive field.
- **Deviations**: `TranslateSource` skips paragraphs whose AI output equals the
  current target (no-op) and units without `sourceText`. Pre-058 translate did an
  unconditional whole-doc replace; the source model only emits proposals for
  paragraphs that actually change (mirrors proofread). Surfaced for T-07 wiring.

### T-05: ApprovalSink + BilingualSink + MonolingualSink

- **Shortcuts**: None.
- **Assumptions**: The alignment guard is enforced as a keying precondition inside
  `BilingualSink` (skip when `sourceText`/`segmentId` absent) rather than the
  hook-level paragraph-count comparison in `useTMIngestion.ts:149`. The page wiring
  (T-09) is responsible for only passing an aligned `sourceText` — i.e. it supplies
  the per-index source paragraph exactly as `useTMIngestion` does today. Equivalent
  net behavior; the count comparison moves up to the caller.
- **Uncertainties**: `ReviewedUnit` carries `segmentId` for TM dedup parity with
  today's segment-keyed entries. T-09 must supply a stable segment id (the existing
  `Segment.id`) so TM dedup/delete still keys identically across the migration.
- **Deviations**: Added an optional `onUnreviewed` to the `ApprovalSink` interface
  (spec lists only `onReviewed`) to preserve the FR-005 unapprove/delete-by-key
  path; `MonolingualSink` intentionally does not implement it (append-only log).

## Next Wave

**Wave 3 · PR3 — Re-point proofread onto the unified pipeline (parity)** (FR-007),
depends on T-04 + T-05:

- **T-06** (L): route monolingual proofread through `ProofreadSource` +
  `MonolingualSink`; re-point persistence bridge to `review.pendingProposals`; delete
  the old `PersistedProofread`-specific path. Gate: web vitest + `eval:proofread` parity.
