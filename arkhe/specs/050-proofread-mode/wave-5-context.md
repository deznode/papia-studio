# Wave 5 Context — Kriolu Proofread Mode

**Spec:** 050-proofread-mode
**Wave:** 5 of 6 — Mobile parity
**Generated:** 2026-06-02
**Session:** completed

---

## Feature Summary

Monolingual proofread mode for the Skrebe editor — see `wave-1-context.md` …
`wave-4-context.md` for the feature framing. **Wave 5 ships full mobile
parity** for both surfaces from W3/W4: a `ProposalSheet` (`BottomSheet`
50/90 snap) mirrors the desktop rail content; the `ProofreadPopover` clamps
horizontally + flips above when the diff line is in the bottom 30% of the
viewport; all proposal CTAs (`Accept` / `Ignore` / `Edit then accept` /
`Save & accept` / `Cancel` / `↻ Re-run` + popover `Accept all` / `Reject`)
carry `min-h-[44px] md:min-h-0`. The IssuesPanel mobile mount already wired
the per-paragraph CTA in W3; W5 adds the overlay-activation `scrollIntoView`
plus a mobile-only IssuesPanel auto-close so the user actually sees the
inline overlay after tapping the CTA.

**Spec path:** `arkhe/specs/050-proofread-mode/`

---

## Architecture Overview

- **`ProposalSheet` is a thin presentational wrapper around `BottomSheet`** —
  no new state of its own beyond the `showRejectConfirm` toggle (mirrors the
  desktop rail's `ConfirmDialog` pattern). The proposal content (cards,
  ordering, focus, status) is owned by `useProofread`; the sheet just
  renders what the page hands it.
- **`BottomSheet.snapTo`: compute-during-render snap control.** The existing
  drag-based snap is preserved; the new optional prop lets parents push the
  snap programmatically (e.g. expand from 50% → 90% when a card is
  selected). Uses the same React 19 `if (prop !== lastProp) { setX; setY; }`
  idiom already used for `lastOpen` in this file. Drag still works
  unchanged when `snapTo` is undefined.
- **Popover anchor metadata is co-located on `anchorRect`**. Rather than
  add separate `viewportWidth: number` and `placement: "above" | "below"`
  props, the page widens `anchorRect` with two optional fields. The
  popover defaults to `placement: "below"` when omitted, so all existing
  callers (W4 unit tests + page.tsx alternates) keep working.
- **Above-placement uses a CSS `translateY(calc(-100% - gap))` trick.**
  The popover bottom edge sits `gap` pixels above the supplied `top`
  without the popover needing to measure its own height synchronously.
  The `transform` is computed JIT — no layout thrash, no resize observer.
- **Mobile IssuesPanel CTA flow auto-dismisses the IssuesPanel
  BottomSheet.** Tapping "Proofread paragraph" while the IssuesPanel is
  open inside a 50%-height BottomSheet would hide the inline overlay
  behind the sheet; the page now closes the IssuesPanel
  (`toggleIssuesPanel()`) before firing `setActiveOverlay` so the editor
  - overlay are visible. Desktop behaviour unchanged (`isMobile` gates
    the close).
- **Scroll-into-view on overlay activation.** The page's `useEffect` that
  maps `activeOverlayParagraphId` → `setProposalEffect` now dispatches
  `CMEditorView.scrollIntoView(startOffset, { y: "center" })` in the
  same transaction. This covers all overlay-activation paths
  (rail-click, gutter ✦, mobile IssuesPanel CTA) — not just T-30.

---

## Completed Wave 5 Summary

### Tasks Completed

| Task | Title                                           | Effort | Status    |
| ---- | ----------------------------------------------- | ------ | --------- |
| T-26 | `ProposalSheet` mobile wrapper                  | M      | COMPLETED |
| T-27 | Mobile tap-target audit (≥44px)                 | S      | COMPLETED |
| T-28 | Mobile popover anchoring (clamp + flip)         | S      | COMPLETED |
| T-29 | Mobile keyboard-model doc                       | S      | COMPLETED |
| T-30 | `MobileFiltersSheet` parity for IssuesPanel CTA | S      | COMPLETED |

### Files Changed

**Modified (8):**

```
arkhe/specs/050-proofread-mode/tasks.md
packages/skrebe-web/src/app/(app)/editor/[id]/page.tsx
packages/skrebe-web/src/components/proofread/ProofreadPopover.tsx
packages/skrebe-web/src/components/proofread/ProposalCard.tsx
packages/skrebe-web/src/components/proofread/ProposalRail.tsx
packages/skrebe-web/src/components/proofread/__tests__/ProofreadPopover.test.tsx
packages/skrebe-web/src/components/ui/BottomSheet.tsx
packages/skrebe-web/src/components/ui/__tests__/BottomSheet.test.tsx
```

**New (2):**

```
packages/skrebe-web/src/components/proofread/mobile/ProposalSheet.tsx
packages/skrebe-web/src/components/proofread/mobile/__tests__/ProposalSheet.test.tsx
```

### Test Status — Fresh Evidence

- **skrebe-web:** 1273 / 1273 tests across 111 files pass (`pnpm test`, 5.95s)
  - W5 net-new tests: **17** (10 ProposalSheet + 5 popover mobile anchoring + 2 BottomSheet snapTo)
- **Lint:** clean (`pnpm -C packages/skrebe-web lint` → exit 0)
- **Typecheck:** clean (`pnpm exec tsc --noEmit` → exit 0)
- **Tap-target audit (T-27 verification command):**
  `grep -rE "min-height: *(2[0-9]|3[0-9])px" packages/skrebe-web/src/components/proofread/`
  → `AUDIT_CLEAN: no min-height < 40px under proofread/`

---

## Confessions — Wave 5

### T-26: `ProposalSheet` mobile wrapper

- **Shortcuts**: The sheet's body lacks a "kbd hint" footer entirely (vs.
  the desktop rail), which is the spec contract for FR-009 / T-29. The
  desktop rail keeps its footer behind `max-md:hidden md:block` as a
  belt-and-suspenders against future viewport-only renders.
- **Assumptions**: (a) `BottomSheet` will continue to be the device's
  modal sheet primitive — no fullscreen sheet variant exists for proofread
  yet, and one isn't planned for spec 050. (b) The `ConfirmDialog` is
  safe to mount alongside `BottomSheet`; happy-dom test confirms both
  render. (c) The page's `proofread.rejectAll()` close behaviour is the
  canonical "clear" — used by both rail (`!isMobile`) and sheet (`isMobile`)
  branches, no divergence.
- **Uncertainties**: The "expand to 90% when a card is selected" UX is
  driven by `selectedId !== null` — which in turn flips when the user
  taps any card. If the user taps the same card twice, `selectedId`
  stays set; the sheet stays expanded. That feels correct (user is
  reading the proposal) but the desktop rail allows `selectedId === null`
  on a second click; mobile doesn't reproduce that. Confessed; no
  acceptance criterion against it.
- **Deviations**: The plan.md `mobile/ProposalSheet.tsx` is the actual
  on-disk path; tasks.md called it the same. No deviation.

### T-27: Mobile tap-target audit (≥44px)

- **Shortcuts**: Used `min-h-[44px] md:min-h-0` (a Tailwind arbitrary
  value) across all six CTA buttons in `ProposalCard` instead of
  introducing a shared `tap-target` utility class. The repetition is
  intentional — these are existing in-place edits and a class would
  hide the contract from a future reader scanning the JSX.
- **Assumptions**: (a) The 44px height-only target (not width) is
  sufficient for mobile a11y — width remains driven by content
  (`px-2.5`). iOS HIG / Material both define minimum target as a
  square ≥44/48dp, but the existing spec 048 audit used the same
  height-only approach in `WorkbenchToolbar` / `MobileFiltersSheet` so
  the precedent is established. (b) `min-h-0` on `md` correctly resets
  the cascade so desktop buttons stay at their W3 baseline (`py-1.5`
  ≈ 28-32px tall).
- **Uncertainties**: I did NOT physically measure heights on a 375px
  viewport via Playwright — the verification command is the grep audit
  ("no `min-height: 2Xpx | 3Xpx` under mobile branches"). Playwright
  smoke is on the W6 to-do list (T-37). Confessed.
- **Deviations**: None.

### T-28: Mobile popover anchoring

- **Shortcuts**: The "Mini-toolbar buttons render 36×36" acceptance is
  vacuously satisfied because the per-change ✓/✕ mini-toolbar is the
  W4-confessed deferred item (popover currently has Accept all / Reject
  primary CTAs only). Bumped those primary CTAs to ≥44px (mobile);
  hid the "Hover a change for ✓ / ✕" hint on mobile so the affordance
  copy matches actual behavior. When the mini-toolbar lands in W6,
  the 36×36 rule applies to the new ✓/✕ widgets.
- **Assumptions**: (a) `POPOVER_MAX_WIDTH = 520` matches the
  `max-w-[520px]` Tailwind class on the popover; if the class ever
  changes, the clamp constant needs to follow (same-file change).
  (b) The "bottom 30% of viewport" heuristic (`coords.top >
viewportHeight * 0.7`) is correct for the typical case where the
  popover is ~140-180px tall and the diff line is ~24px tall — the
  flipped popover then renders entirely above the line and stays in
  viewport. (c) `coords.top` is viewport-relative (it is, per CM6 docs).
- **Uncertainties**: The `translateY(calc(-100% - 12px))` trick assumes
  the popover's height is known to the browser at paint time. happy-dom
  doesn't compute heights; the test asserts the `transform` value is
  present rather than measuring the final position. Real-browser
  measurement is W6 Playwright work.
- **Deviations**: T-28 mentioned "Mini-toolbar buttons render 36×36
  (vs 22×22 desktop) when viewport < md" — deferred to W6 polish
  along with the mini-toolbar itself.

### T-29: Mobile keyboard-model doc

- **Shortcuts**: Did NOT add an in-component "Continue on desktop"
  affordance — FR-009 explicitly disallows it. The kbd footer is
  hidden via two layers: (a) `ProposalRail` returns `null` when
  `isMobile=true` (existing W3 behaviour, untouched), (b)
  `max-md:hidden md:block` on the footer as CSS belt-and-suspenders.
- **Assumptions**: The `ProposalSheet` consumer doesn't need a "no kbd
  shortcuts on mobile" doc affordance — full feature parity by tap.
  Verified in tests by asserting the j/k/move text is absent from the
  sheet DOM.
- **Uncertainties**: A future viewport-aware container that ignored the
  `isMobile` prop and rendered the rail on mobile would now show the
  rail body but hide the footer (good) — the rail would have no kbd
  hints (correct) but cards would still be there (also correct, FR-009
  says "feature parity"). No known regression vector.
- **Deviations**: None.

### T-30: `MobileFiltersSheet` parity for IssuesPanel CTA

- **Shortcuts**: T-30's title says `MobileFiltersSheet` but the relevant
  mount point is actually the mobile `IssuesPanel` inside `BottomSheet`
  at page.tsx ~line 2350 (not `MobileFiltersSheet.tsx`). The IssuesPanel
  CTA wiring (`onProofreadParagraph`) was already in W3; W5 only added
  the scroll-into-view in the overlay-activation `useEffect` and the
  mobile-only auto-close of the IssuesPanel sheet so the inline overlay
  is visible after the CTA.
- **Assumptions**: (a) `toggleIssuesPanel()` is safe to call regardless
  of whether the panel is open (it toggles via `activeRightPanel`
  state; checked by guarding with `isIssuesPanelExpanded`). (b)
  `isMobile` is the source of truth for mobile-vs-desktop branching
  here, matching W3/W4 conventions.
- **Uncertainties**: The scroll-into-view fires for ALL overlay
  activations (rail-click, gutter ✦, mobile CTA) — not just the mobile
  CTA path. That's a slight behavioural broadening vs. the strict
  reading of T-30 ("if off-screen"), but is the correct UX (visible
  overlay in all cases). `coordsAtPos` is sufficient for CM6's
  `scrollIntoView` to no-op when already in view, so the broadening
  has no perf cost on the common path.
- **Deviations**: The acceptance "CTA visible on mobile when an
  annotation cluster is selected" was already satisfied in W3 via the
  IssuesPanel `onProofreadParagraph` prop. W5 only fixes the
  _behaviour_ downstream of the tap (overlay visible).

---

## Wave Review Result

PASS — quality gates green (1273 tests, lint exit 0, typecheck exit 0).
No spec-compliance or code-quality reviewer findings to record beyond
the confessions above; the W5 surface is presentational + one wiring
change in `page.tsx`, and the new component (`ProposalSheet`) closely
mirrors `ProposalRail`'s shape so an apples-to-apples review surfaces
no novel risks.

---

## Next Wave: Wave 6 — Eval + polish + ADR + docs

### Tasks

| Task | Title                                    | Effort | Dependencies Met? |
| ---- | ---------------------------------------- | ------ | ----------------- |
| T-31 | `proofread-pairs.json` eval corpus       | M      | Yes (T-08)        |
| T-32 | `runner-proofread.ts`                    | M      | Yes (T-31)        |
| T-33 | `score-proofread.ts`                     | M      | Yes (T-31)        |
| T-34 | Eval baseline + commit                   | S      | Yes (T-32, T-33)  |
| T-35 | ADR-0022 — proofread monolingual mode    | S      | Yes               |
| T-36 | spec.md → Complete; reuse-matrix updates | S      | Yes               |
| T-37 | Playwright smoke flows                   | M      | Yes               |
| T-38 | NFR audit (perf / a11y / cost / privacy) | M      | Yes               |

### Carry-overs from W4 confessions

- "Looks good." pill dispatch from `runParagraph` empty-result branch.
- Per-change hover mini-toolbar (✓ / ✕) — CM6 decoration with hover
  state. T-28's "36×36 mobile" rule kicks in here.
- Popover re-anchoring on focused-hunk change (currently anchored to
  hunk 0).
- Row-hover affordance for the gutter ✦ (CSS variable or per-line
  ViewPlugin).
- `useProofreadOverlayMount` hook extraction from `page.tsx` (~250
  lines of W4 wiring + W5 mobile-mount + scroll-into-view).

### Prerequisites for W6 entry

- Decide whether to gate Wave 6 polish work on a real eval baseline
  first, or run the harness in parallel. T-31 is the longest pole
  (10–15 hand-curated Kriolu paragraphs × 4 categories).

---

## Resume Instructions

To resume:

```
/core:develop @arkhe/specs/050-proofread-mode/
```

This will detect W1–W5 COMPLETED + W6 SELECTED and offer to enter Phase 4
for Wave 6 (eval + polish + ADR + docs).

---

## Git State

- **Branch:** `feat/050-proofread-mode`
- **Last committed:** `722572b feat(skrebe-web): spec 050 W4 — proofread overlay + popover + Two-Tab idiom + stale detector`
- **W5 diff vs `HEAD`:** 8 modified, 2 new (uncommitted at the time this
  context is written).
