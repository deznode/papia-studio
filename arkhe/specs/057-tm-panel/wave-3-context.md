# Wave 3 Context — TM Panel (057)

**Completed:** T-07 (host wiring), T-08 (a11y + mobile + verification)
**Date:** 2026-06-24

## What shipped

- `editor/[id]/page.tsx` — `useTranslationMemory()`; `case "tm"` in `renderSecondaryPanel`; docked `<TranslationMemoryPanel>` mount; mobile `BottomSheet` (embedded); `translationMemoryCount` threaded to `PanelIconStrip` + `MobileTabBar`; `toggleTMPanel`; `handleInsertFromMemory` (segment/line dispatch via `replaceParagraphAtOffset` + line fallback); `tmMatchContext` (Region 1: `getSegmentAtPosition` → `deriveSegments(source)[idx]` → `tmLookup(normalizeTMKey(...))`); cursor seeding effect.
- New selection-callback thread: `Editor.tsx` (`onSelectionChange` fired on `selectionSet`/`docChanged`) → `SplitView.tsx` (`onTargetSelectionChange`) → `EditorView.tsx` → page (`isTMVisible ? setTMCursor : undefined`).
- T-08: mobile delete button bumped to 44×44 in `embedded`; focus rings + aria roles/names throughout; `TranslationMemoryPanel.test.tsx` (10 RTL a11y + behavior tests).

## Quality gates (fresh evidence)

- **tsc:** `pnpm tsc --noEmit` → 0 errors.
- **lint:** `pnpm lint` → clean (exit 0).
- **tests:** `pnpm test` → 149 files, **1606 passed** (was 1596 pre-spec; +10 panel tests + updated companion/strip suites). 0 failures.
- **placeholders:** 0 in new/changed code.

## Confessions — Wave 3

### T-07: Editor host wiring

- **Shortcuts**: Skipped the optional review-log event on TM insert (FR-006 doesn't require it; avoided guessing the `ReviewEventType` enum). Deferred — see follow-ups.
- **Assumptions**: Bilingual source↔target alignment is 1:1 by `deriveSegments` index (the same assumption the TM gutter makes). `getSegmentAtPosition` returns the target segment; the parallel source paragraph is `deriveSegments(bundle.source.text)[seg.paragraphIndex]`. On a length/index mismatch, Region 1 degrades to "no matches" rather than mis-keying.
- **Uncertainties**: Region 1 keys off the target segment at the cursor, which requires a **non-blank** target paragraph (blank targets yield no segment). The headline "insert into an empty target" still works via the all-memory rows + the cursor-line fallback in `handleInsertFromMemory`, but the live "Matches for this paragraph" region only populates once the cursor is in a reconciled segment. Documented as a v1 boundary (matches the existing TM-gutter limitation).
- **Deviations**: Added an `onSelectionChange`/`onTargetSelectionChange` prop to `Editor`/`SplitView`/`EditorView` (not in the reuse-matrix) to track the cursor reactively — wired only while TM is visible to avoid re-rendering the editor host on every caret move when TM is closed.

### T-08: A11y, mobile, verification

- **Shortcuts**: Full axe-core scan not run — `jest-axe`/`@axe-core` is not a project dependency and adding one unsolicited was out of scope. Substituted a Testing-Library a11y contract test (roles, accessible names, focusable rows, dialog scoping). Recommend wiring axe in CI.
- **Assumptions**: ≥44px touch targets met via tall tappable rows + a 44×44 delete button in `embedded`; the whole match/browse row is the primary insert target (Enter/Space + click).
- **Uncertainties**: Live in-browser visual parity vs the handoff not yet eyeballed (offer "VERIFY UI" at the gate).
- **Deviations**: None.

## Wave Review Result (independent code-reviewer)

- **Critical (fixed):** `onSelectionChange` was missing from the two _bilingual_ target `<Editor>` instances in `SplitView` (mobile + desktop) — cursor tracking was dead in bilingual mode (the core TM case), pinning Region 1 to paragraph 0. Wired into all three target-editor instances.
- **Important (fixed):** `handleInsertFromMemory` read the live CM6 caret instead of `tmCursor`; could diverge from the matched paragraph after keyboard nav. Now inserts at `tmCursor` (clamped to doc length), matching the offset the panel + confirm guard rendered against.
- Re-verified after fixes: tsc 0, lint clean, 1606 tests pass. All other areas (hook reactivity, dedup, dialog flow, listener cleanup, no render loop) reviewed clean.

## Follow-ups (not blocking v1)

- Review-log event on TM insert (pick the right `ReviewEventType`).
- Wire `jest-axe`/`@axe-core` into CI for the axe scan named in FR-009.
- `bundleNames` map for richer origin tags (currently "This document" / "Other document").
- Optional unit tests for `useTranslationMemory` (fake-indexeddb).
