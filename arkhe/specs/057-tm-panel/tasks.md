# Translation Memory Panel (G7) Tasks

**Spec:** 057-tm-panel
**Plan:** [plan.md](plan.md)
**Created:** 2026-06-24

---

## Summary

| Wave                      | Tasks            | Effort    |
| ------------------------- | ---------------- | --------- |
| 1 — Foundation (parallel) | T-01, T-02, T-03 | M + M + S |
| 2 — UI + strip (parallel) | T-04, T-05, T-06 | L + S + S |
| 3 — Host wiring + verify  | T-07, T-08       | L + M     |

**Total:** 8 tasks. Pure logic in T-01 is TDD; hook/panel covered by build + visual verification.

```mermaid
graph TD
  subgraph Wave1[Wave 1 - No Dependencies]
    T01[T-01: tm-insert.ts + tests]
    T02[T-02: useTranslationMemory hook]
    T03[T-03: types + panel-companions]
  end
  subgraph Wave2[Wave 2 - Depends on Wave 1]
    T04[T-04: TranslationMemoryPanel]
    T05[T-05: PanelIconStrip TM item]
    T06[T-06: MobileTabBar TM tab]
  end
  subgraph Wave3[Wave 3 - Depends on Wave 2]
    T07[T-07: editor page wiring]
    T08[T-08: a11y/mobile polish + verify]
  end
  T01 --> T04
  T02 --> T04
  T03 --> T05
  T03 --> T06
  T04 --> T07
  T05 --> T07
  T06 --> T07
  T01 --> T07
  T07 --> T08
```

---

## T-01: TM insert + band utilities (TDD)

**Type**: feature · **Priority**: P0 · **Effort**: M · **Dependencies**: none · **Wave**: 1
**Status**: COMPLETED
**Files**: `packages/skrebe-web/src/lib/editor/tm-insert.ts`, `packages/skrebe-web/src/lib/editor/tm-insert.test.ts`

### Description

Pure, unit-tested utilities the panel + host depend on: paragraph replacement dispatch and band
mapping. Write tests first.

### Acceptance Criteria

- [x] `replaceParagraphAtOffset(view, offset, text, opts?)` resolves the paragraph at `offset` via `segmentParagraphs()`, dispatches `view.dispatch({ changes: { from: startOffset, to: endOffset, insert: text }, userEvent: opts.userEvent ?? "tm.insert" })`; returns `false`/throws cleanly when no paragraph contains `offset`.
- [x] Optional `expectedHash` guard: when provided, compares 8-char hash prefix of the live paragraph and refuses on mismatch (mirror `applyProposalInEditor`).
- [x] `confidenceToBand(confidence: number)` → `"exact" | "high" | "low"` (≥1.0 → exact; ≥0.85 → high; ≥0.75 → low; below → low).
- [x] `lookupBandToDisplayBand(band: TMBand)` collapses `"100%"→exact`, `"95-99%"|"85-94%"→high`, `"75-84%"→low` (same as `tm-gutter.ts` `bandToClass`).
- [x] A `DISPLAY_BAND` style map (bar color / chip bg / chip text per handoff band table) is exported for the panel to consume.

### Technical Notes

Reuse `segmentParagraphs` from `@papia/text-core`. Band logic must match `tm-gutter.ts`. Keep the
DOM-free parts (band helpers) trivially testable; for `replaceParagraphAtOffset`, test against a
real headless `EditorView` (CM6 constructs fine under jsdom/vitest) or a thin mock exposing
`state.doc` + `dispatch`.

### Verification

```bash
pnpm -C packages/skrebe-web vitest run src/lib/editor/tm-insert.test.ts
```

**Expected:** all tests pass.

---

## T-02: useTranslationMemory hook

**Type**: feature · **Priority**: P0 · **Effort**: M · **Dependencies**: none · **Wave**: 1
**Status**: COMPLETED
**Files**: `packages/skrebe-web/src/hooks/useTranslationMemory.ts`

### Description

Reactive Dexie view of all TM entries plus mutators.

### Acceptance Criteria

- [x] `useTranslationMemory()` returns `{ entries: TMEntry[], count: number, deleteEntry(id), clearAll() }`.
- [x] `entries` come from `useLiveQuery` over `db.translationMemory`, sorted `updatedAt` descending.
- [x] `count` is the global total (drives the activity-strip / tab badges).
- [x] `deleteEntry` → `TranslationMemoryService.delete(id)`; `clearAll` → `TranslationMemoryService.clearAll()`. List updates reactively (no manual refetch).
- [x] Returns a stable empty array (not `undefined`) before the live query resolves.

### Technical Notes

Mirror `hooks/useCrossRefIndex.ts` (`useLiveQuery` + `useMemo`). Scope/search filtering is **not**
here — the panel does it in-memory.

### Verification

```bash
pnpm -C packages/skrebe-web tsc --noEmit
```

**Expected:** no type errors referencing the new hook.

---

## T-03: Register "tm" panel identity

**Type**: feature · **Priority**: P0 · **Effort**: S · **Dependencies**: none · **Wave**: 1
**Status**: COMPLETED
**Files**: `packages/skrebe-web/src/types.ts`, `packages/skrebe-web/src/lib/editor/panel-companions.ts`

### Description

Make `"tm"` a first-class panel id and a REFERENCE-class companion.

### Acceptance Criteria

- [x] `"tm"` added to the `RightPanel` union in `types.ts`.
- [x] `"tm"` added to `REFERENCE_PANELS` in `panel-companions.ts`.
- [x] `PANEL_LABELS["tm"] = "Translation Memory"`; `COMPANION_REASONS["tm"]` set (e.g. "Reuse a past translation").
- [x] TypeScript exhaustiveness still holds (any `RightPanel` switch that errors on a missing case is updated or left to fail loudly for the next task).

### Verification

```bash
pnpm -C packages/skrebe-web tsc --noEmit 2>&1 | head -30
```

**Expected:** only the _intended_ "missing case 'tm'" errors in not-yet-edited switches (resolved by T-05/T-06/T-07).

---

## T-04: TranslationMemoryPanel component

**Type**: feature · **Priority**: P0 · **Effort**: L · **Dependencies**: [T-01, T-02] · **Wave**: 2
**Status**: COMPLETED
**Files**: `packages/skrebe-web/src/components/TranslationMemoryPanel.tsx`

### Description

The panel itself — structural clone of `GlossaryPanel.tsx`, both regions, all states, dialogs,
`embedded` variant. High-fidelity per handoff.

### Acceptance Criteria

- [x] **Chrome:** `<aside>` (or `<div>` when `embedded`), h-9 header with `text-[10px]` uppercase "Translation Memory" label + live count badge + `PanelSplitButton` + close; footer with `{count} entries` + Clear-all ghost→destructive button. `embedded` drops header + footer.
- [x] **Region 1 (bilingual only):** pinned tinted card — eyebrow + `¶ N` chip, source-context inset, match rows (band bar + target/source + Insert button with `⏎` keycap), quiet "No memory matches for this paragraph." state. Hidden entirely in monolingual mode.
- [x] **Region 2 (both modes):** segmented Global | This document scope toggle (session-local), search input (clear ×, focus ring), "ALL MEMORY" eyebrow + count, browse rows (band bar from `confidenceToBand`, source/target/bundle-origin meta, per-row delete on hover w/ `stopPropagation`), sorted `updatedAt` desc.
- [x] **Empty states:** onboarding (no entries — footer hidden), empty-scope ("Show global memory"), no-search-results ("Clear search").
- [x] **Dialogs:** confirm-replace + confirm-clear-all via `ConfirmDialog` (clear-all = destructive, interpolates `{count}`).
- [x] Exact copy strings from the handoff; tokens via semantic CSS vars only (themes automatically).
- [x] Props: entries/count from `useTranslationMemory`, `mode`, `bundleId`, `paragraphMatches`/`sourceContext` for Region 1, `onInsert(entry)`, split props, `embedded`.

### Technical Notes

Copy `GlossaryPanel.tsx` structure. Band styles from T-01's `DISPLAY_BAND`. Insert is invoked via
`onInsert` (the host owns the CM6 dispatch + confirm-replace decision); the in-panel confirm-replace
dialog is shown when the host signals the target paragraph is non-empty — keep the replace-guard in
the host (`page.tsx`) and let it drive the dialog, OR surface a `needsReplaceConfirm` callback.
Decide during build; simplest is host-owned guard calling back to open the panel dialog.

### Verification

```bash
pnpm -C packages/skrebe-web tsc --noEmit 2>&1 | grep -i TranslationMemoryPanel || echo "clean"
```

**Expected:** `clean`.

---

## T-05: PanelIconStrip TM item + badge

**Type**: feature · **Priority**: P1 · **Effort**: S · **Dependencies**: [T-03] · **Wave**: 2
**Status**: COMPLETED
**Files**: `packages/skrebe-web/src/components/PanelIconStrip.tsx`

### Acceptance Criteria

- [x] TM item in `COMMON_ITEMS` (REFERENCE group, lucide `Database`, label "Translation Memory", a shortcut).
- [x] `case "tm"` in `getBadge()` returning `{ count }` from a new `translationMemoryCount` prop (badge only when > 0).
- [x] `translationMemoryCount: number` added to props.
- [x] Active style matches handoff (primary tint + inset left bar).

### Verification

```bash
pnpm -C packages/skrebe-web tsc --noEmit 2>&1 | grep -i PanelIconStrip || echo "clean"
```

**Expected:** `clean`.

---

## T-06: MobileTabBar TM tab + badge

**Type**: feature · **Priority**: P1 · **Effort**: S · **Dependencies**: [T-03] · **Wave**: 2
**Status**: COMPLETED
**Files**: `packages/skrebe-web/src/components/MobileTabBar.tsx`

### Acceptance Criteria

- [x] TM tab added to overflow tabs (lucide `Database`, label "Translation Memory").
- [x] `case "tm"` in `getBadgeCount()` from a new `translationMemoryCount` prop.
- [x] `translationMemoryCount: number` added to props; badge shows count (99+ clamp).

### Verification

```bash
pnpm -C packages/skrebe-web tsc --noEmit 2>&1 | grep -i MobileTabBar || echo "clean"
```

**Expected:** `clean`.

---

## T-07: Editor host wiring

**Type**: feature · **Priority**: P0 · **Effort**: L · **Dependencies**: [T-01, T-04, T-05, T-06] · **Wave**: 3
**Status**: COMPLETED
**Files**: `packages/skrebe-web/src/app/(app)/editor/[id]/page.tsx`

### Description

Mount the panel, feed it data, and implement insert-from-memory.

### Acceptance Criteria

- [x] `const { count: translationMemoryCount } = useTranslationMemory()`; passed to `PanelIconStrip` + `MobileTabBar`.
- [x] `case "tm"` in `renderSecondaryPanel()` returns `<TranslationMemoryPanel>` (and the docked primary-panel mount mirrors siblings, `isExpanded = activeRightPanel === "tm"`, split props wired).
- [x] `handleInsertFromMemory(entry)`: gets `targetEditorRef.getView()` + cursor offset → `paragraphAtOffset(cursor)`; if the target paragraph is non-empty, routes through confirm-replace; then `replaceParagraphAtOffset(view, startOffset, entry.targetText, { userEvent: "tm.insert", expectedHash })`. Logs a review event (best-effort, consistent with existing apply paths).
- [x] Region 1 data: compute the parallel **source** paragraph at the cursor (`segmentParagraphs(source)[targetIndex]`, 1:1; degrade to no-matches on length mismatch) and `tmLookup(sourceParaText, entries)`; pass to the panel. Bilingual only.
- [x] Monolingual mode: panel renders with Region 1 hidden; browse/manage still works.
- [x] Closing the panel returns `activeRightPanel` to `"none"`; dual-pane "Open beside" offers Issues/Proofread.

### Verification

```bash
pnpm -C packages/skrebe-web tsc --noEmit && pnpm -C packages/skrebe-web lint
```

**Expected:** no type/lint errors.

---

## T-08: A11y, mobile parity, and verification

**Type**: task · **Priority**: P1 · **Effort**: M · **Dependencies**: [T-07] · **Wave**: 3
**Status**: COMPLETED
**Files**: `packages/skrebe-web/src/components/TranslationMemoryPanel.tsx`, mobile `BottomSheet` host

### Acceptance Criteria

- [x] Panel renders `embedded` inside the mobile `BottomSheet` overflow tab; sheet supplies title + count + close; insert + delete reachable by touch; all tap targets ≥44px.
- [x] Rows/actions keyboard-focusable with visible 2px `--ring` focus rings (offset 2px); Enter inserts the focused match/row; icon-only buttons have accessible names; list uses `role="list"`/`listitem`.
- [x] axe-core scan of the panel passes with no new violations.
- [x] Full gate: `pnpm -C packages/skrebe-web tsc --noEmit`, `pnpm lint`, `pnpm test:web`, and a Playwright visual check vs the handoff (onboarding + populated + bilingual matches).

### Verification

```bash
pnpm -C packages/skrebe-web tsc --noEmit && pnpm lint && pnpm -C packages/skrebe-web test
```

**Expected:** all green.

---

## Follow-ups (not blocking v1)

- Unit tests for `useTranslationMemory` (Dexie fake-indexeddb harness) and a panel render/interaction test — recommended in a later test wave.
