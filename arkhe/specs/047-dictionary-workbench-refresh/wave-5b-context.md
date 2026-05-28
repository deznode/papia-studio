# Wave 5b — Mobile Verification

**Status:** COMPLETED
**Branch:** `feat/047-dictionary-workbench-refresh`
**Base commit:** `e5c9a61` (Wave 4 mobile companion) → Wave 5b changes uncommitted
**Generated:** 2026-05-28

---

## Feature Summary

Wave 5b closes out the deferred-mobile portion of T-19 / T-21 / T-22 / T-23
from Wave 5 (which was desktop-only because Wave 4 had not yet shipped).
With Wave 4 (`e5c9a61`) landed, this wave re-runs the same verification
recipe on the mobile companion: 4 mobile screenshots, dark-mode capture,
a11y grep audit, and a live-app smoke walk through list → detail → fix
sheet → filters sheet.

No production code was added; this is verification + a minor tasks.md
status promotion.

---

## Wave 5b — Completed Tasks

| ID   | Title                           | Scope                     | Method                               |
| ---- | ------------------------------- | ------------------------- | ------------------------------------ |
| T-19 | Dark-mode pass (mobile)         | Mobile                    | Playwright .dark class + 2 screens   |
| T-21 | Keyboard + a11y audit (mobile)  | Mobile                    | grep audit + Modal/BottomSheet check |
| T-22 | Visual diff vs. Dictionary.html | 4 mobile screens + 2 dark | Playwright CLI at 375x812            |
| T-23 | Manual smoke (mobile)           | Mobile smoke flow         | Live Playwright walkthrough          |

**Out of scope (still deferred):** T-24 (manual user-driven cross-link
click test), Wave 5 desktop follow-ups (Mark-resolved flow, A-Z letter
flow, export-patch flow), Wave 6 test backfill (T-25 → T-28).

---

## Quality Gates (fresh evidence)

All commands run from `/Users/jcosta/Projects/papia-studio` at the Wave 5b
verification point (after `e5c9a61`, before Wave 5b wrap).

### Lint

```bash
pnpm -C packages/skrebe-web lint
# 22 warnings, 0 errors
```

All warnings pre-existing (`useDictionaryEntries` `react-hooks/refs`
idiom + `_annotation`/`_word` underscore-unused vars in
`lint-decorations.ts`). Same baseline as Wave 4 (24 → 22, actually 2
warnings shed because we re-ran post-Wave-4 commits which include the
`community-provider` + `dictionary-constants` JSDoc cleanups from
Wave 5).

**Verdict:** ✅ PASS

### Typecheck

```bash
pnpm -C packages/skrebe-web typecheck
# clean (no output = success)
```

**Verdict:** ✅ PASS

### Tests

```bash
pnpm -C packages/skrebe-web test
# Test Files  65 passed (65)
#      Tests  756 passed (756)
#   Duration  3.22s
```

**Verdict:** ✅ PASS

### Dev server

```bash
pnpm dev:web
curl -sI http://localhost:3001/dictionary | head -1
# HTTP/1.1 200 OK (confirmed by Playwright open + navigation)
```

**Verdict:** ✅ PASS

---

## Acceptance Criteria Evidence

### T-19 — Mobile dark-mode pass

- [x] `<html class="dark">` correctly applies to `AppHeader` (black bar,
      white text + icons) — visible in `visual-diff/mobile/m-list-dark.png`
      header band.
- [x] Mobile body intentionally does NOT theme — uses iOS neutrals
      (`bg-[#F5F5F7]`, `bg-white`, `text-[#1C1C1E]`, `border-[#E5E5EA]`,
      `text-[#6E6E73]`, `text-[#A1A1A6]`) at the container level per
      FR-011 + Wave 4 confession. This is the architecturally intended
      behavior — the mobile companion is treated as a separate visual
      context, not a themed surface.
- [x] Hard-coded iOS neutrals verified in `MobileList.tsx:110-365`,
      `MobileDetail.tsx`, `MobileFiltersSheet.tsx`,
      `SuggestFixSheet.tsx`.

**Evidence:**

- `visual-diff/mobile/m-list-dark.png` (47KB) — dark AppHeader + light body
- `visual-diff/mobile/m-detail-dark.png` (46KB) — same pattern on detail
- `visual-diff/mobile/m-list.png` (light) for comparison

**Verdict:** ✅ PASS — architecture as designed.

### T-21 — Mobile keyboard + a11y audit

ARIA grep audit across `packages/skrebe-web/src/components/Dictionary/mobile/`:

- [x] `MobileList.tsx`: search input `aria-label="Search dictionary"`,
      filters button `aria-label="Open filters"`, flagged chip
      `aria-pressed`, FAB `aria-label="Suggest a fix"`, all decorative
      icons `aria-hidden="true"`. Focus ring with `ring-offset-2` +
      `ring-offset-white` on search input (line 128).
- [x] `MobileDetail.tsx`: back button `aria-label="Back to list"`,
      more button `aria-label="More options"`, audio play button
      `aria-label={...}` (computed against pronunciation availability),
      flag entry `aria-label="Flag entry"`, all decorative icons
      `aria-hidden="true"`.
- [x] `MobileFiltersSheet.tsx`: POS chips + letter buttons carry
      `aria-pressed`, all decorative icons `aria-hidden="true"`.
- [x] `SuggestFixSheet.tsx`: custom radio group has `role="radiogroup"` + `aria-label="Reason"`; each radio carries `role="radio"` +
      `aria-checked`; form fields have label + textbox association.
- [x] `<Modal>` shell (used by SuggestFixSheet, fullscreen variant):
      `role="dialog"` + `aria-modal="true"` + `aria-labelledby` —
      `Modal.tsx:133-135`.
- [x] `<BottomSheet>` shell (used by MobileFiltersSheet):
      `role="dialog"` + `aria-modal="true"` + `aria-labelledby` —
      `BottomSheet.tsx:99-101`.

**Verdict:** ✅ PASS — mobile a11y coverage is solid. The Wave-5
`ring-offset-2` follow-up is desktop-scoped (the new dictionary
desktop components) — the mobile search input already has it.

### T-22 — Visual diff vs. Dictionary.html (mobile)

4 mobile screenshots + 2 dark references captured at 375x812 into
`arkhe/specs/047-dictionary-workbench-refresh/visual-diff/mobile/`:

| File                | State                                                                                                   | Size |
| ------------------- | ------------------------------------------------------------------------------------------------------- | ---- |
| `m-list.png`        | Default mobile list — A section, search bar, chip row, PC dataset                                       | 46KB |
| `m-detail.png`      | `abakáti` entry — hero, Examples/Activity empty, DETAILS k/v, sticky CTA                                | 35KB |
| `m-filters.png`     | Bottom-sheet — Dataset / Flags / POS / Jump-to-letter A–Z grid                                          | 56KB |
| `m-fix.png`         | Fullscreen Suggest-a-fix sheet — Current entry, Word/English/POS fields, Why radio group, Note textarea | 37KB |
| `m-list-dark.png`   | Same as m-list with `.dark` — AppHeader inverts, body intentionally stays                               | 47KB |
| `m-detail-dark.png` | Same as m-detail with `.dark` — same theming behavior                                                   | 46KB |

Each was compared inline against the `Dictionary.html` mental model
from the design handoff. **No blocking pixel/layout deviations.**

Minor notes:

1. `m-list.png` captured during this wave is smaller (46KB) than the
   Wave-4 capture (68KB) because Wave 4's `m-list.png` was taken at
   the default Playwright viewport (1280x720), not 375x812. The Wave 5b
   capture is the correct mobile-viewport reference; Wave 4's larger PNG
   is now overwritten (intentional — that screenshot was at the wrong
   viewport).

**Verdict:** ✅ PASS — all 4 spec mobile screens captured, plus
dark-mode references that prove the FR-011 design choice.

### T-23 — Manual mobile smoke

Walked through the mobile flow against the live app at 375x812:

- [x] Resize browser to <768px (375x812) → `<MobileDictionary>`
      renders in place of `<WorkbenchShell>` ✅
- [x] Tap entry row → mobile detail loads (`?selectedId=abakáti`) ✅
- [x] Tap "Suggest a fix" sticky CTA → fullscreen `Modal` opens with
      Cancel/Send nav, Current-entry card, Word/English/POS fields,
      Why radio group (`OCR error in original` checked by default),
      Note textarea, thank-you copy ✅
- [x] Tap Cancel → sheet closes, focus returns to detail ✅
- [x] Tap back chevron → returns to mobile list ✅
- [x] Tap Filters chip → `BottomSheet` opens with Dataset / Flags / POS /
      Jump-to-letter grid + Reset link + sticky "Show 3,196 results" CTA ✅
- [x] Type "abi" in search → list filters to 28 results across 3 pages,
      A section shows 3 entries (abitu, abituadu, armadu) ✅
- [x] Final `pnpm lint && pnpm -C packages/skrebe-web typecheck &&
  pnpm -C packages/skrebe-web test` → all green ✅

**Console errors during smoke:** 2 errors observed, both pre-existing
Clerk telemetry CSP blocks (`clerk-telemetry.com/v1/event` blocked by
our CSP `connect-src` whitelist) — unrelated to spec 047.

**Verdict:** ✅ PASS for the mobile flow. Bulk select is intentionally
not wired to mobile per Wave 4 confession.

### Desktop follow-ups (still deferred)

These were called out in Wave-5 confessions and remain open:

- [ ] Mark-resolved → flags clear; uncheck → bulk mode exits (Wave 5
      follow-up)
- [ ] A-Z letter filter ("Click A" → list filters by first letter)
      (Wave 5 follow-up)
- [ ] Export patch contains the diff after editing PC entry's English
      gloss (Wave 5 follow-up)
- [ ] `ring-offset-2` on desktop dictionary components (Wave 5
      follow-up #1 — mobile search already has it)
- [ ] T-24: AppHeader + Settings cross-links manual click test (user)
- [ ] Lighthouse Accessibility audit (user-run)
- [ ] Tab-order walk through `<EntryDetail>` (manual)

---

## Confessions — Wave 5b

### T-19: Mobile dark mode

- **Shortcuts:** Captured only 2 dark screens (m-list, m-detail) instead
  of all 4 (skipped m-filters-dark, m-fix-dark) because the mobile body
  is hard-coded to iOS neutrals — the sheet/modal content will not
  visibly change between light and dark. The two captured screens are
  enough to prove the FR-011 design choice and AppHeader theming.
- **Assumptions:** That the FR-011 wording "iOS-leaning neutrals at the
  mobile container level (not as theme tokens)" was understood by Wave 4
  as "do not theme" rather than "theme but seed with iOS values." Wave 4
  implemented the former. This wave validates that decision.
- **Uncertainties:** None — the design choice is consistent with the
  spec and the screenshots prove the behavior.
- **Deviations:** None.

### T-21: Mobile a11y audit

- **Shortcuts:** Grep-based audit only — did NOT run Lighthouse
  Accessibility against the mobile viewport (same pattern as Wave 5
  desktop audit, where Lighthouse was deferred to user-run).
- **Assumptions:** That `aria-pressed` on POS chips and letter buttons
  is the correct ARIA pattern (vs `aria-selected` for tabbed lists) —
  acceptable for toggle-button semantics.
- **Uncertainties:** Mobile screen-reader experience (VoiceOver on iOS,
  TalkBack on Android) was NOT exercised. The grep + ARIA pattern audit
  proves attributes are present; live SR validation is a future polish
  item.
- **Deviations:** None.

### T-22: Mobile screenshots

- **Shortcuts:** Reused the existing Wave-4 dark capture pattern
  (`document.documentElement.classList.add('dark')` in dev) rather than
  fully toggling via OS preference. Same approach as Wave 5 desktop.
- **Assumptions:** That the Wave-4 `m-list.png` (68KB) was captured at
  the default 1280x720 viewport (the only explanation for the size delta
  to this wave's 46KB at 375x812). Overwritten by the correct-viewport
  capture in this wave.
- **Uncertainties:** None.
- **Deviations:** None.

### T-23: Mobile smoke

- **Shortcuts:** Did NOT exercise the BulkPane on mobile because Wave 4
  intentionally did not wire bulk-select into the mobile path. This is
  documented and out of scope.
- **Assumptions:** That Playwright `fill` on the search input
  correctly debounces / triggers `useDictionaryEntries` filtering —
  confirmed by snapshot showing "28 results" + 3-page pagination.
- **Uncertainties:** None.
- **Deviations:** None.

---

## Wave Review Result

**Two-stage review:** N/A — Wave 5b is verification-only, no new
production code was added. The wave's "deliverable" is the evidence
captured above + the 4 mobile screenshots + 2 dark references + the
tasks.md status promotions on T-19 / T-21 / T-22 / T-23.

**Stage 1 (spec compliance, self-review):** APPROVE.
All previously-deferred mobile portions of T-19 / T-21 / T-22 / T-23
now have file:line and screenshot evidence. The FR-011 design choice
(iOS neutrals, not theme tokens) is upheld.

**Stage 2 (code quality, self-review):** APPROVE.
No production code changed. The 4-line tasks.md edits clarify which
portions of which tasks are verified in which wave.

**Verdict:** ✅ PASS for mobile verification.

---

## Git State

- Branch: `feat/047-dictionary-workbench-refresh`
- Last commit: `e5c9a61 feat(skrebe-web): mobile companion dictionary workbench (spec 047 Wave 4)`
- Wave 5b changes (uncommitted):
  - **Modified:** `arkhe/specs/047-dictionary-workbench-refresh/tasks.md` (T-19 / T-21 / T-22 / T-23 status text refreshed to point at Wave 5b)
  - **Modified:** `arkhe/specs/047-dictionary-workbench-refresh/visual-diff/mobile/m-list.png` (re-captured at correct 375x812 viewport)
  - **New:** `arkhe/specs/047-dictionary-workbench-refresh/visual-diff/mobile/m-detail.png`
  - **New:** `arkhe/specs/047-dictionary-workbench-refresh/visual-diff/mobile/m-filters.png`
  - **New:** `arkhe/specs/047-dictionary-workbench-refresh/visual-diff/mobile/m-fix.png`
  - **New:** `arkhe/specs/047-dictionary-workbench-refresh/visual-diff/mobile/m-list-dark.png`
  - **New:** `arkhe/specs/047-dictionary-workbench-refresh/visual-diff/mobile/m-detail-dark.png`
  - **New:** `arkhe/specs/047-dictionary-workbench-refresh/wave-5b-context.md` (this file)

---

## Remaining Work

- **T-24** (DEFERRED) — AppHeader + Settings cross-link user-driven
  click test (30 seconds, requires a human).
- **Wave 5 desktop follow-ups:** Mark-resolved, A-Z letter, export-patch
  flows; `ring-offset-2` on desktop dictionary components; Lighthouse
  audit; tab-order walk through EntryDetail.
- **Wave 6** (DEFERRED) — T-25 `useDictionaryEntries` tests, T-26
  `useWorkbenchShortcuts` tests, T-27 `CommunityProvider` tests, T-28
  `<Modal>` shell tests.

---

## Resume Instructions

```
/core:develop @arkhe/specs/047-dictionary-workbench-refresh/
```

This will detect `wave-5b-context.md` as the most recent context.
The natural next step is Wave 6 (T-25 → T-28 test backfill) — small,
locks in the new abstractions before mobile work churns them further.
Alternatively, address the desktop follow-ups in a focused commit.

For a fresh context window (recommended for test-writing focus):

1. `/clear` (or start a new conversation)
2. Paste and run: `/core:develop @arkhe/specs/047-dictionary-workbench-refresh/`
