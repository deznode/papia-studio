# Spec 050 — Mobile Audit (post-refactor, post-ADR-0023)

**Date:** 2026-06-03
**Branch:** `feat/050-proofread-refactor`
**Viewport:** 375×812 (iPhone-class)
**Method:** Static read + Playwright walkthrough of D1–D5 flows on `localhost:3001`.
**Screenshots:** `.claude-design/skrebe-proofread/mobile-audit-2026-06-03/`

The proofread chrome was originally landed in W5/T-26..T-30 and re-shaped by the refactor (W1–W5) and by ADR-0023. This audit re-walks the mobile surface against the current code to verify the refactor + ADR-0023 changes didn't open new gaps.

---

## TL;DR

- **No blockers.** All five smoke flows (D1–D5) succeed end-to-end on a 375 px viewport.
- **Touch-discoverability is the largest gap:** the per-paragraph `✦` gutter button and the per-span ✓/✕ mini-toolbar are CSS-revealed by `:hover`, so on real touchscreens they are functionally invisible until something else triggers a redraw. This makes FR-002 (per-paragraph Quick Polish) and the W3-refactor per-span accept feel undiscoverable on phones even though the buttons are tappable when found.
- **One feature regressed silently on mobile:** the W7 §9 Source-view (`</>`) toggle is desktop-only — `Header.tsx:757` gates it behind the desktop branch and `OverflowMenu` doesn't expose it.
- A handful of sub-44 px tap targets (mode-chip 19 px, per-span toolbar 22 px, gutter ✦ 26 px) — FR-009 tap-target acceptance criterion is not met for these surfaces.

---

## Flow results (Playwright @ 375×812)

| Flow                          | Screenshot                        | Result                                                                                                                                                                                                                                 |
| ----------------------------- | --------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| D0 — Home, start a doc        | `D0-home-mobile.png`              | ✅ "Start a document" inline section renders both `ChoiceCard`s in a single column — no modal needed at 375 px. The C2 concern (`StartChooserTrigger` is `hidden sm:inline-flex`) is moot because Home provides the inline affordance. |
| D1 — Monolingual editor opens | `D1-editor-mono-empty.png`        | ✅ Header shows `[☰][Title][Monolingual ▾][Proofread ▾][⋯]`. MobileTabBar shows `Proofread / Issues / Glossary / Dictionary / More` (5 slots).                                                                                        |
| D1b — Overflow menu           | `D1b-overflow-menu.png`           | ✅ Contains `Check my Kriolu`, `Export Markdown`, `Save Changes`, `Dialect: Sotavento/Barlavento`. ⚠ Does **not** contain Source-view.                                                                                                 |
| D1c — Proofread ▾ menu        | `D1c-proofread-menu.png`          | ✅ Menu (288 px wide) fits inside viewport (left=23, right=311). Register select + Skip-style checkbox visible inside `RUN OPTIONS`.                                                                                                   |
| D1d — Editor with text        | `D1d-editor-with-text.png`        | ✅ Three paragraphs typed; ✦ gutter buttons present (refs e200/e202/e204) and `aria-label="Quick-Polish paragraph (N)"` so screen readers find them — but `opacity: 0` until `.cm-gutterElement:hover`.                                |
| D2 — Quick Polish overlay     | `D2-quick-polish-overlay.png`     | ✅ Tap on a ✦ ref fires `/api/proofread`. Popover renders with `placement="below"`, width 367 px (clamped from `max-width: 520` to viewport), top=129 bottom=277. Accept-all + Reject buttons are 44 px tall.                          |
| D3 — Whole-doc → sheet 50 %   | `D3-proposal-sheet-50.png`        | ✅ Sheet top=406, height=406, viewport=812 → exactly 50 %. Accept/Ignore/Edit per-card all 44 px tall.                                                                                                                                 |
| D3b — Tap card → sheet 90 %   | `D3b-proposal-sheet-90.png`       | ✅ top=81, height=731 → 90 % snap fires on `selectedId`.                                                                                                                                                                               |
| D5a — Mode-chip dropdown      | `D5a-modechip-menu.png`           | ✅ `Monolingual` / `Bilingual` `menuitemradio`s render with check on current. ⚠ The chip itself is 117×19 px — sub-44px tap target.                                                                                                    |
| D5b — Mono → Bi (silent)      | `D5b-bilingual-after-convert.png` | ✅ No confirm dialog (correct — no data lost converting mono → bi). Pane-tabs `Source / Kriolu` plus their `✕ Remove …` buttons render. `AI Draft` disabled when source empty.                                                         |
| D5c — Bi → Mono (destructive) | `D5c-bi-to-mono-confirm.png`      | ✅ ConfirmDialog renders centered at 19/356/172 px — fits 375 px viewport cleanly. Body: "Source pane content will be permanently deleted."                                                                                            |

---

## Findings

### Blockers

_(none)_

### Improvements

#### M1. Source-view `</>` toggle has no mobile entry point _(W7 §9 carry-over)_

- **Where:** `packages/skrebe-web/src/components/Header.tsx:757` renders `SourceViewToggle` only inside the desktop branch. The mobile branch at `Header.tsx:590` slots in `proofreadAction` and `OverflowMenu` but never the source-view toggle.
- **Symptom:** Mobile monolingual users have **no way** to enter source view. The feature is silently desktop-only.
- **Fix:** Expose Source-view inside `OverflowMenu` (next to `Check my Kriolu` / `Export Markdown`) when `isMonolingual && onToggleSourceView`. The `</>` icon + `aria-pressed` state can be reused; mobile users get a normal menu item with `Source view` text plus the pressed-state checkmark.
- **Effort:** ~30 min — wire one prop through `Header.tsx` → `OverflowMenu`.

#### M2. Gutter `✦` is `:hover`-revealed — invisible on touch _(FR-002 mobile)_

- **Where:** `packages/skrebe-web/src/lib/editor/proofread-overlay.ts:1042–1057`. `.cm-proofread-spark { opacity: 0 }` revealed only by `.cm-proofread-gutter .cm-gutterElement:hover .cm-proofread-spark { opacity: 1 }`.
- **Symptom:** On a real touchscreen there is no persistent `:hover` state, so the ✦ button is invisible. The user has no visual cue that paragraph-level Quick Polish exists. (Buttons are still in the a11y tree and tappable if the user knows where; the discovery problem is the regression.)
- **Side issue:** Box is 26×26 px — under the 44 px tap target floor of FR-009.
- **Fix (proposed):** see "Touch-affordance proposal" below.

#### M3. Per-span ✓/✕ mini-toolbar is `:hover`-revealed — invisible on touch _(W3-refactor)_

- **Where:** `packages/skrebe-web/src/lib/editor/proofread-overlay.ts:985–1031`. `.cm-proofread-hunk-actions-inner { opacity: 0 }` revealed only by `.cm-line:hover` or self-hover.
- **Symptom:** On touch, **the entire per-span accept/reject feature is hidden**. Mobile users can only Accept all / Reject for the whole paragraph via the popover. The W3-refactor's "per-span granularity" benefit doesn't reach phones.
- **Side issue:** Buttons are 22×22 px — under the 44 px tap target floor.
- **Fix (proposed):** see "Touch-affordance proposal" below.

#### M4. Mode-chip trigger is 19 px tall _(ADR-0023 carry-over)_

- **Where:** Measured live: ModeChip rect at 96/18/213/37 → height 19 px.
- **Why:** `Header.tsx:619` puts the `ModeChip` inline in the mobile header next to the title. The chip uses the small badge style from the static variant.
- **Symptom:** The interactive chip (only present when `onConvertMode` is wired, i.e. IDB mode) is too small to tap reliably on touch. FR-009 acceptance requires ≥44 px.
- **Fix:** Wrap the interactive chip in a 44 px-tall hit area on mobile (e.g. `min-h-[44px] md:min-h-0` on the trigger, padding to push the visual chip while keeping touch zone tall). Or render the chip larger on mobile.

### Hygiene

#### H1. `ProposalSheet` has no visible ✕ close button _(intentional iOS pattern?)_

- **Where:** `packages/skrebe-web/src/components/ui/BottomSheet.tsx:107–155` — no header `✕` is rendered; close paths are backdrop tap + drag-down past 70 %. `ProposalSheet.tsx` passes Accept-all / Reject-all in the `actions` slot.
- **Why this is in the report:** the recently-shipped docked **desktop** `ProposalRail` (PR #123 follow-up #15) added a header `✕` for "conforms to shared panel chrome". The mobile sheet does not have this. The asymmetry is defensible (iOS-native sheets dismiss by drag) but worth a conscious decision rather than drift.
- **Recommendation:** keep current behavior (drag-down + backdrop is the iOS-native idiom), but document the asymmetry in `BottomSheet.tsx` doc-block so future review doesn't re-open it.

#### H2. Title input squeezes to 24 px wide when empty

- **Where:** Mobile header packs `[☰][title-flex-1][chip][⋯]`. With "Untitled Document" as placeholder and empty value, the input collapses to 24 px wide because flex distribution leaves no room.
- **Why:** Cosmetic only — once user types a title the input grows. Placeholder visibility is the cost.
- **Recommendation:** acceptable, but worth a `min-w-[80px]` so the placeholder is at least partly readable.

#### H3. Tooltips on Proofread + Source-view (`title=` attribute) don't fire on touch _(ADR-0023 carry-over)_

- **Where:** `Header.tsx:716` (Check), `ProofreadToolbar.tsx:66` (Proofread), source-view toggle.
- **Why this is in the report:** Task 9 of ADR-0023 added `title=` tooltips. Touchscreens don't fire `:hover`, so the tooltip never appears.
- **Recommendation:** Acceptable — the visible labels are self-describing. No action needed unless a longer hint is later added that mobile users would miss.

---

## Touch-affordance proposal for M2 + M3

Three options; recommendation last.

### Option A — CSS-only "always-visible at reduced opacity"

```css
/* In proofread-overlay.ts baseTheme — touch devices only */
"@media (hover: none) and (pointer: coarse)": {
  ".cm-proofread-spark": {
    opacity: "0.55",                  // discoverable; not loud
  },
  ".cm-proofread-spark:active": {
    opacity: "1",
  },
  ".cm-proofread-hunk-actions-inner": {
    opacity: "1",                     // always show per-span ✓/✕
  },
  ".cm-proofread-hunk-actions-inner > button": {
    width: "32px",                    // enlarge but stay inline-feasible
    height: "32px",
    borderRadius: "16px",
  },
}
```

- **Pro:** Zero JS, zero state machines. The exact same code path on desktop; only paint differs on coarse pointers.
- **Con:** Per-span toolbar always-on can feel "loud" on paragraphs with 4+ hunks. Spark at 55 % opacity is still a small visual element on every paragraph.
- **Reaches 44 px?** Spark stays 26 px (still fails FR-009 strictly). ✓/✕ go to 32 px (still under 44 px but acceptable for inline floating buttons against larger paragraph hit areas).

### Option B — Tap-active state

Make the gutter `✦` always visible at low opacity (0.4 → 1 on active). For per-span ✓/✕, **show on tap of the paragraph line** rather than hover: listen for `pointerdown` on `.cm-line` inside the overlay extension, set a `currentLineHasFocus` state, and key the existing CSS on that state.

- **Pro:** Matches mobile diff UIs (GitHub PR diffs on mobile work this way). Doesn't add visual noise when not engaged.
- **Con:** Requires a small ViewPlugin to track "engaged paragraph". Touch users still need to _learn_ the pattern (tap the paragraph first, then the spans appear). More code.

### Option C — Mobile uses ProposalSheet only, deprecate per-paragraph + per-span on touch

Document that on touch, the user accepts proposals via the BottomSheet (the queue + Accept-all flow) rather than via inline Quick Polish.

- **Pro:** Honest about what the chrome can support. No new code.
- **Con:** Drops a substantial part of the FR-002 contract. Spec 050 §FR-009 explicitly says "Per-paragraph ✦ trigger renders inline diff overlay in CM6 identically to desktop" — Option C breaks that.

### Recommendation: **Option A with a mobile-specific spark enlargement.**

```css
"@media (hover: none) and (pointer: coarse)": {
  ".cm-proofread-spark": {
    opacity: "0.55",
    width: "32px",                    // up from 26
    height: "32px",
    fontSize: "16px",                 // up from 14
  },
  ".cm-proofread-spark:active": {
    opacity: "1",
  },
  ".cm-proofread-hunk-actions-inner": {
    opacity: "1",
  },
  ".cm-proofread-hunk-actions-inner > button": {
    width: "32px",
    height: "32px",
    borderRadius: "16px",
  },
}
```

- Lowest cost, smallest blast radius.
- Honors the spec contract that per-paragraph + per-span ship on mobile.
- Still does not hit 44 px strictly — flag M2/M3 tap-target sizing as a known FR-009 deviation in the audit's follow-up note, separate from discoverability.
- If FR-009's 44 px floor is non-negotiable, escalate to a wider chrome change (gutter width 44 px), which is a bigger refactor and probably warrants its own spec.

---

## Recommended follow-up sequence

1. **M1 (Source-view in OverflowMenu)** — smallest, ship as a hygiene PR. ~30 min.
2. **M2 + M3 + Option A CSS** — single PR. Includes `@media (hover: none)` block in `proofread-overlay.ts`. ~1 h including test + Playwright re-verify.
3. **M4 (mode-chip tap target)** — `Header.tsx` mobile branch tweak. ~30 min.
4. **FR-009 strict-44px decision** — if needed, open a follow-up spec for "mobile tap target enforcement in proofread surfaces". Defer unless a11y review demands it.

H1, H2, H3 are explicitly **don't fix unless asked** — they're documented for completeness.

---

## What passed audit (no action needed)

- `ProposalSheet` 50 % / 90 % snap is exact (top=406 / top=81, viewport 812).
- `ProofreadPopover` viewport-width clamp works (T-28 contract): 367 px wide on a 375 px viewport, no clipping, placement=`below` selected correctly.
- `ProofreadToolbar` dropdown menu fits inside viewport at 375 px (288 px wide, anchored at right=311 — no clip).
- Mobile `OverflowMenu` covers `Check` / `Variant` / `Export` / `Save` (no regression from the W1 desktop chrome consolidation).
- `MobileTabBar` mode-invariant 5-slot layout fits 375 px (44×44 tap targets per tab + More overflow for History / Review Log / Marketplace).
- `ConfirmDialog` for bi→mono fits at 375 px (338×172, centered).
- StartChooser on Home renders inline (single-column `grid-cols-1`); no modal-vs-trigger concern at 375 px.
- Whole-document proofread end-to-end works: tap Proofread ▾ → tap "Whole document" → `/api/proofread` returns → sheet opens at 50 % with one proposal card → tap card → expands to 90 %.
- Quick-Polish end-to-end works **when the ✦ is found**: tap ✦ → `/api/proofread` returns → inline overlay paints `del`/`ins` spans → popover renders below with Accept all / Reject CTAs sized 44 px.

---

## Close-out (2026-06-03)

The mobile-parity follow-up spec ([`mobile-parity-spec.md`](./mobile-parity-spec.md)) shipped on branch `feat/050-proofread-refactor` and closes the following findings:

- **M1** — Source-view now appears in mobile `OverflowMenu` between "Check my Kriolu" and "Convert to …". Closed by FR-MP-002.
- **M2 + M3** — `@media (hover: none) and (pointer: coarse)` block in `proofread-overlay.ts` + cursor-bound `engagedLinePlugin` (wired via CM6's `gutterLineClass` facet so the `.cm-proofread-engaged` decoration reaches both the `.cm-content` line and the gutter `✦` element) reveals ✦ persistently at 40 % and per-span ✓/✕ at 100 % on the engaged paragraph. Closed by FR-MP-003.
- **M4** — Interactive ModeChip removed from mobile header; mode-convert action lives in `OverflowMenu` as a Title Case "Convert to {target}" row. Closed by FR-MP-001. The destructive bilingual → monolingual `ConfirmDialog` is now owned by `handleConvertMode` in `editor/[id]/page.tsx` (lifted out of `ModeConvertMenu` in the 2026-06-03 post-fix) so both surfaces — desktop chip dropdown and mobile `OverflowMenu` — route through the same page-level gate.

The label-consistency sweep (FR-MP-004) additionally fixed `Check`/`Export` desktop visible text, normalized `Checking...` → `Checking…`, and Title Cased `ModeConvertMenu` confirm strings.

Findings **H1 / H2 / H3** + strict-44 px gutter widening remain documented as known deviations / hygiene items.

Post-fix Playwright re-verification at 375 × 812 captured under `.claude-design/skrebe-proofread/mobile-audit-2026-06-03-postfix/`.
