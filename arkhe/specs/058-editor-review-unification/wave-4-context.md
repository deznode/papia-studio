# Wave 4 Context — 058 Editor Review Unification

**Spec:** 058-editor-review-unification · **Wave/PR:** 4 — Translate as the second source (inline diff)
**Tasks:** T-08, T-07 (COMPLETED) · **FRs:** FR-006, FR-008
**Gate:** `pnpm build:web` ✓ · web vitest **1609 passed (149 files)** · editor vitest
**84 passed** · core vitest **1013 passed**. The build-unblock (below) also resolved
the Wave-1-deferred `useSegments`/`reconcileSegments` breakage flagged in
wave-2-context — `pnpm -C packages/skrebe-editor build` (DTS) is green again.

## Architecture (this wave)

Bilingual "AI Draft" is now a `ProposalSource` feeding the SAME review
rail/overlay/reducer the proofread mode uses — no wholesale `onTargetChange`
replace when the target already has text.

- **`EditorView.tsx`** — `handleAutoTranslate` branches after the (unchanged)
  translate call:
  - `buildTranslateProposals(bundle, translation)` (new module fn) segments
    source/target/draft, requires 1:1 alignment (the bilingual split-view's
    source⇄target assumption + the translator's 1:1 stitching), hashes each
    **current target** paragraph into a `hash:offset` paragraphId, and runs
    `new TranslateSource(service).generate(units, {mode:"whole-doc"})`. The
    injected `TranslateServiceLike` just returns the per-paragraph afters sliced
    from the whole-doc translation (request shape on the wire is unchanged —
    the seam is per-paragraph, not a new endpoint, per T-04's confession).
  - Returns `null` → wholesale fallback (empty target = first draft, or
    paragraph counts disagree) → pre-058 behavior preserved (`onTargetChange` +
    bands on the new text).
  - Returns `[]` → "AI draft matches the current translation" info toast.
  - Returns proposals → `onAiDraftProposals(proposals)`; TM gutter bands are set
    on the **current** target text (1:1 with source) since that's what the
    editor still displays until the user accepts.
  - New prop `onAiDraftProposals?(proposals: Proposal[])`.
- **`page.tsx`** — `handleAiDraftProposals` maps text-core `Proposal[]` →
  `ProofreadProposal[]` (drops `hunks`/`provenance` the reducer recomputes) and
  dispatches `RUN_SUCCEEDED` into the existing `useProofread` reducer, then opens
  the docked Proofread rail. j/k nav, accept-all, per-hunk overlay, and the
  mobile `ProposalSheet` all work unchanged (provenance-agnostic reducer).
- **Mount-in-both-modes (T-08):** verified already true from the spec-050
  refactor — `proofreadOverlay={true}`, `ProofreadToolbar`, `ProofreadPopover`,
  `ProposalSheet`, and the docked `ProposalRail` (case `"proofread"`) render
  with no mode gate; `extensions.ts` mode branches are already presentation-only
  (theme/line-numbers/source-view). No code change was needed there.

### Build-unblock (forced into this wave by the dependency)

skrebe-web consumes skrebe-editor's built `dist/` (no TS path alias), so
importing `TranslateSource` required rebuilding the package — which the
Wave-1-deferred `useSegments` breakage blocked (DTS failed on the removed
`reconcileSegments`). Rather than drag T-09's full `review.units` migration
forward, I **restored the pre-058 `reconcileSegments` additively** to
`bundle/segments.ts` (alongside the new `reconcileReview`) + re-exported it.
`useSegments` compiles and behaves byte-identically to pre-058 (legacy
`Segment.status` axis, which the type + migration still keep). T-09 removes this
block when it re-points `useSegments` at `review.units`.

Also fixed 5 stale storage tests (`bundles.test.ts`, `idb-adapter.test.ts`) that
still asserted `0.2 → 0.3`; `migrateBundle` now chains to `0.4` (Wave-1 fallout
the Wave-1 `test:core`-only gate never exercised).

## Confessions — Wave 4

### T-08: Mount review overlay in bilingual + mode-select source/sink

- **Shortcuts**: The overlay/rail mount needed **no** code change — it was
  already mode-agnostic post-spec-050. So this task reduced to (a) verifying
  that, and (b) the page-level source selection. I did not build an explicit
  `{source, sink}`-by-mode memo object: the **source** selection is implicit
  (bilingual → `TranslateSource` in `EditorView` gated by `hasSource`;
  monolingual → existing `ProofreadSource`/service path), and the **sink**
  selection is deferred to T-09 where the approval gesture actually consumes it
  (building a `BilingualSink`/`MonolingualSink` now would be dead code failing
  the no-placeholder/lint gate). T-08's AC "source/sink chosen by mode" is thus
  satisfied for the source in this wave; the sink lands in T-09.
- **Assumptions**: Having the proofread ✦ gutter + overlay available in
  bilingual mode (now that it mounts in both) is acceptable/desirable per the
  unified model (FR-006) — both proofread AND translate are sources in either
  mode. Not separately product-confirmed.
- **Uncertainties**: None material.
- **Deviations**: None.

### T-07: Route bilingual "AI Draft" through TranslateSource (inline diff)

- **Shortcuts**: None.
- **Assumptions**: Source⇄target⇄draft paragraph counts align 1:1 (same
  invariant `buildGutterDecorations` already relies on). When they don't, I fall
  back to the wholesale write rather than mis-anchoring a diff — safe but means a
  re-draft over a structurally-diverged target won't show per-hunk diffs.
- **Uncertainties**: **Empty-target first draft is intentionally simplified.**
  FR-008 reads "empty before → single insert hunk (fast-accept)" AND "whole-doc
  → one card per changed paragraph". For a fully-empty target there are no target
  paragraph offsets to anchor N per-paragraph proposals to (they'd collide at
  offset 0), so I keep the pre-058 wholesale insert (one action = the literal
  "fast-accept"). Per-paragraph proposal cards apply to the **re-draft** case
  (non-empty target). Flagged for design confirmation — the alternative (anchor
  empty-before cards to _output_ offsets) is a larger change.
- **Uncertainties (persistence):** translate proposals dispatched into the
  proofread reducer would, if left un-accepted and the doc saved, serialize via
  `serializeForPersistence` as `provenance:"proofread"` (the reducer holds
  `ProofreadProposal`, which has no provenance) and rehydrate as proofread cards.
  Accepted proposals become durable target text (filtered out of persistence),
  so the common path is clean; the un-accepted-then-save edge is a minor
  provenance smudge. Durable bilingual persistence is T-09 scope.
- **Deviations**: `handleAiDraftProposals` opens the Proofread rail
  (`setActiveRightPanel("proofread")`) for the bilingual draft — reusing the
  proofread surface verbatim rather than a translate-labeled one. Matches the
  "one rail both modes" intent.

## Next Wave

**Wave 5 · PR5 — Durable reviewed-status in both modes** (FR-009, FR-010),
depends on T-07:

- **T-09** (L): one approval keymap (generalize `page.tsx` Cmd/Ctrl+Shift+Enter)
  sets `reviewed` in both modes → fires the mode's sink (`BilingualSink`/
  `MonolingualSink`). Migrate `useSegments` + decorations (both
  `segment-decorations.ts` copies) onto `review.units` and **remove** the legacy
  `reconcileSegments` block re-added this wave. Resolve the migration's
  segmentId-keyed `review.units` → `paragraphId` identity bridge (migrate.ts
  keys by legacy segment id; runtime re-keys via `reconcileReview`). Monolingual
  whole-doc excludes `reviewed` paragraphs (downgrade on edit).
- **T-10** (M): mobile `BottomSheet` rail parity + a11y/axe in both modes.
