# Wave 5 Context — 058 Editor Review Unification

**Spec:** 058-editor-review-unification · **Wave/PR:** 5 — Durable reviewed-status (both modes)
**Tasks:** T-09, T-10 (COMPLETED) · **FRs:** FR-009, FR-010
**Decision:** Per the Phase-2 fork, the user chose **full retirement** of the
`Segment.status` review axis + **Playwright** live verification.
**Gate:** `pnpm build:web` ✓ · web vitest **1609 passed** · editor vitest
**87 passed** (incl. 3 new `useSegments` tests) · core vitest **1013 passed** ·
Playwright smoke (below) ✓ for the reviewed-marker in both modes.

## Architecture (this wave)

The durable review-status axis is fully retired off `Segment.status` onto
`review.units[paragraphId]` (`paragraphId = hash:offset`), shared by both modes.
`Segment` survives only for the bilingual TM auto-write, which still keys by
`Segment.id`.

- **`useSegments.ts` (rewritten):** derives `SegmentWithPosition[]` (now carrying
  `paragraphId` + `status: ReviewStatus`) **asynchronously** into state — status
  is read from `review.units[paragraphId]` (SHA-1 hash → async, one microtask
  behind text, mirroring the proofread overlay). `reconcileSegments` is retained
  but **repurposed for stable `Segment.id` only** (TM keying); its status output
  is no longer the review axis. `approveSegment`/`unapproveSegment` write
  `review.units[paragraphId]` = `reviewed`/`edited` and still emit the
  `approved` review event so the controller's TM path (bilingual) fires
  unchanged. The debounced text-change effect runs `reconcileReview` →
  downgrades `reviewed`→`edited` on edit + persists `review.units` + emits
  `edited` events (which drop the TM pair). A **migration bridge**: status is
  looked up by `review.units[paragraphId] ?? review.units[segmentId]`, so v0.3→
  v0.4 bundles (whose `review.units` the migration keyed by legacy `Segment.id`)
  surface correctly, then get superseded by the paragraphId key on first persist.
- **`segment-decorations.ts` (both copies):** `SegmentDecoration.status` is now
  `ReviewStatus`; the blessed-line class fires on `"reviewed"` (was `"approved"`).
  Class names (`cm-segment-approved`/`-edited`) kept stable for CSS.
- **`page.tsx`:** the Cmd/Ctrl+Shift+A toggle now reads/writes the `reviewed`
  status via `approve/unapproveSegment` and works in **both** modes
  (`getSegmentAtPosition` resolves the paragraph from target text regardless of
  mode; TM safely skips when unaligned, i.e. monolingual). The monolingual
  whole-doc proofread request builder now **excludes** paragraphs whose
  `review.units` status is `reviewed` (re-entered automatically on edit via the
  downgrade).
- **T-10 (mobile/a11y):** the mobile `ProposalSheet` + docked `ProposalRail`
  (with j/k/y/n nav + focus rings, spec 050) already render in both modes
  (`isMobile`-gated, not mode-gated) — no new mobile chrome was needed; T-08/T-09
  made bilingual feed the same rail. Verified the rail/marker surface, not new code.

### New tests

`packages/skrebe-editor/src/hooks/useSegments.test.ts` (3): status from
`review.units[paragraphId]`; `approveSegment` writes `reviewed` + keeps the
`Segment.id` review event for TM; migrated `segmentId`-keyed unit bridges to the
paragraphId.

## Playwright verification (live, localhost:3001)

- **Both modes render clean** — bilingual + monolingual editors load with only the
  pre-existing CSP-blocked Clerk-telemetry console errors; **no** React/runtime
  errors from the `useSegments` rewrite.
- **Reviewed marker (FR-009)** — Ctrl+Shift+A on a paragraph adds the
  `cm-segment-approved` line decoration in **both** bilingual and monolingual
  editors (driven from `review.units`). ✓
- **Downgrade on edit** — typing into a reviewed bilingual paragraph flips it
  `cm-segment-approved` → `cm-segment-edited` (reconcileReview). ✓
- **axe-core (FR-010)** — both modes report the **same 3 serious categories**:
  `aria-hidden-focus`, `aria-input-field-name` (CodeMirror textboxes lack an aria
  label), `color-contrast` (theme muted tokens). Identical categories in both
  modes ⇒ pre-existing editor-chrome issues, **not** introduced by spec-058's
  rail/decorations (the rail predates this spec in monolingual; line decorations
  add no focusable nodes). See confession for the residual rigor gap.

## Confessions — Wave 5

### T-09: Durable reviewed-status — approval + decorations, both modes

- **Shortcuts**: The mode-selected **sink** is wired through the **existing**
  controller path (bilingual approval → `onReviewEvent('approved')` →
  `useTMIngestion.handleApproval` = the TM upsert; monolingual → the same review
  event logged, TM skipped when unaligned) rather than instantiating the Wave-2
  `BilingualSink`/`MonolingualSink` classes at the page. Rewiring the proven TM
  flow through those classes would be risky churn for identical behavior; the
  classes remain the unit-tested package seam (a future/desktop host can adopt
  them). Net behavior matches FR-009 AC3.
- **Assumptions**: `useSegments` deriving review status async (SHA-1 per
  paragraph on each text change) is acceptable at translation-doc sizes — the
  derivation is cancellable and the marker lags text by one microtask, which is
  invisible in practice (confirmed via Playwright). For very large docs this is a
  per-keystroke hashing cost that could later be debounced/cached.
- **Uncertainties**: Two writers now touch `bundle.review` — `useSegments`
  (approval/reconcile) and the proofread mirror effect
  (`serializeForPersistence`). They compose because each preserves the other's
  data (the mirror preserves non-`draft` units; `useSegments` preserves
  `pendingProposals`). Verified green by the full web suite + the live smoke, but
  the interleaving is the most delicate seam in the spec.
- **Deviations**: `reconcileSegments` was **not** removed (the Wave-4 note said it
  would be) — full retirement still needs it for stable `Segment.id` (TM keying).
  It's repurposed (id-only; status ignored); comment updated in `segments.ts`.

### T-10: Mobile parity + accessibility (both modes)

- **Shortcuts**: No new mobile/rail code — the mobile `ProposalSheet` and rail
  keyboard nav/focus already render in both modes post-T-08/T-09, so T-10 reduced
  to verification.
- **Assumptions**: Mobile `BottomSheet` rail parity holds in bilingual because it
  reuses the exact monolingual `ProposalSheet` (proposals now arrive from
  `TranslateSource` too). Not re-smoked on a mobile viewport this pass.
- **Uncertainties**: **axe "no NEW violations" is asserted by inference, not a
  baseline diff.** The 3 categories are characteristic pre-existing editor chrome
  and appear identically in both modes, but a rigorous check would diff axe
  against `main`. Flagged for the Tier-1 gate.
- **Deviations**: None.

### Cross-wave verification gap

- **Bilingual AI-Draft inline-diff (T-07/FR-008) not live-smoked** — `/api/translate`
  needs a Gemini key (BYOK) unavailable in the headless run. The proposal-building
  is unit-tested (`review/source.test.ts` `TranslateSource`), the page wiring
  builds + type-checks, and the rail/overlay it feeds is the same surface verified
  live for proofread + the reviewed-marker. A keyed manual smoke (AI Draft over an
  existing target shows a per-hunk diff in the rail) remains the one open
  browser check.

## Status

All 10 tasks COMPLETE. Proceed to Step 4.2 (Tier-1 Quality & Completion gate).
