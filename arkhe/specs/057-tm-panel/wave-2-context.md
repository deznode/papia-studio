# Wave 2 Context — TM Panel (057)

**Completed:** T-04, T-05, T-06 (Panel UI + activity strip + mobile tab)
**Date:** 2026-06-24

## What shipped

- `components/TranslationMemoryPanel.tsx` — full panel: chrome (`<aside>`/`embedded`), Region 1 (matches, bilingual), Region 2 (scope toggle + search + browse rows + per-row delete), onboarding/empty-scope/no-results states, confirm-replace + confirm-clear dialogs (reusing `ConfirmDialog`).
- `PanelIconStrip.tsx` — TM item (lucide `Database`, `⌘⇧T`), `getBadge` case, `translationMemoryCount` prop.
- `MobileTabBar.tsx` — TM overflow tab + `getBadgeCount` case + prop.
- `OpenBesideChooser.tsx` — `tm` entry in the icon map (forced by the `RightPanel` union change).
- Updated existing `PanelIconStrip.test.tsx` (6→7 strip items) + `MobileTabBar.test.tsx` (new required prop).

## Quality gates

- tsc: clean except the 2 expected `page.tsx` call-site errors (resolved in Wave 3).
- Tests: `PanelIconStrip` + `MobileTabBar` suites pass (27/27) after updating the item-count + label assertions for the new TM entry.

## Confessions — Wave 2

### T-04: TranslationMemoryPanel

- **Shortcuts**: Reused `ConfirmDialog` (Modal-centered) instead of the handoff's panel-local `position:absolute inset-0` overlay — a deliberate reuse-matrix call; behavior identical, chrome consistent with siblings.
- **Assumptions**: Browse rows have no real band (stored entries carry `confidence`), so the chip shows `Math.round(confidence*100)%` and the bar color comes from `confidenceToBand`. Approved entries → exact/100%. The confirm-replace dialog lives in the panel but is _driven_ by the host's `activeTargetHasText` flag.
- **Uncertainties**: `<li role="button">` rows mean the list children aren't `listitem`s; chose interactive-row semantics (announced as buttons) over nesting a button inside each `<li>`. axe not run (no dep) — see T-08.
- **Deviations**: Segmented scope toggle uses the handoff's pill spec, not the codebase Dictionary panel's border-bottom tab (handoff is high-fidelity and explicit).

### T-05: PanelIconStrip

- **Shortcuts/Assumptions/Deviations**: None. Shortcut `⌘⇧T` chosen (unused). Also patched `OpenBesideChooser`'s `Record<PanelKey,ReactNode>` icon map (union-forced).

### T-06: MobileTabBar

- **Shortcuts/Assumptions/Deviations**: None. TM placed in the overflow ("More") group, not the 4 primary tabs — space-constrained at 375px, matching the History/Review-Log overflow convention.

## Next wave (Wave 3)

- T-07 host wiring (mount, count, insert handler, Region 1 plumbing, cursor tracking).
- T-08 a11y + mobile parity + verification.
