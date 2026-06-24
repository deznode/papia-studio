# Translation Memory Panel (G7) Implementation Plan

**Spec:** 057-tm-panel
**Status:** Architecture Approved
**Created:** 2026-06-18
**Architecture approved:** 2026-06-24

---

## Design Assets

**Source:** User-provided (Claude Design HTML prototypes)
**Location:** `.claude-design/design_handoff_tm_panel/` (`README.md` is the high-fidelity handoff; `.dc.html` files are prototype references — **not** production code)
**Status:** Ready

The panel inherits the established docked-panel chrome (`GlossaryPanel.tsx` is the structural
template); it is **not** a net-new visual language. Tokens, spacing, band/chip styling, copy, and
states are fully specified in the handoff.

---

## Selected Approach

**Minimal-change, maximum-reuse**, ratified at the Tier-1 architecture gate (2026-06-24).
The feature is local-only (IndexedDB), additive, with **no Dexie schema change, no API/route
change, and no prompt change** → no RFC trigger.

### Key decisions (with rationale)

1. **Insert API — new `replaceParagraphAtOffset()` utility (not inline dispatch).**
   There is no `editorController`; the editor exposes `targetEditorRef.current.getView()`
   (`EditorHandle.getView()` in `components/Editor.tsx`). Every existing paragraph replace
   (`applyProposalInEditor` in `lib/editor/proofread-apply.ts`, `applyCandidateInEditor` in
   `lib/editor/lint-decorations.ts`) uses `view.dispatch({ changes: { from, to, insert }, userEvent })`.
   We add a centralized, testable `replaceParagraphAtOffset(view, offset, text, { expectedHash?, userEvent? })`
   in `lib/editor/tm-insert.ts` that resolves the paragraph via `segmentParagraphs()`, optionally
   verifies a hash-prefix stale-guard (mirroring proofread), and dispatches with
   `userEvent: "tm.insert"`.

2. **Hook loads all entries; component filters in-memory.**
   `useTranslationMemory()` runs a single `useLiveQuery` over the whole `db.translationMemory`
   table (ordered `updatedAt` desc) → `{ entries, count, deleteEntry, clearAll }`. The panel holds
   the **session-local** scope state (`Global | This document`) and the search query, filtering
   `entries` in memory. This honors the spec constraint ("`getAll()` loads the whole table;
   search/filter is in-memory") and avoids re-subscribing on every scope toggle. The badge count is
   the global total.

3. **Browse-row band derived from `entry.confidence`.**
   Stored `TMEntry` carries **no band** — band/score exist only on `tmLookup` _results_. Region 1
   (matches) uses `tmLookup`'s real band. Region 2 (browse) derives a display band from
   `entry.confidence` via `confidenceToBand()` (1.0 → exact/100%; 0.85–0.99 → high; 0.75–0.84 → low).
   Approved entries (the common case) render as exact/100%. Both regions collapse `tmLookup`'s
   4-value `TMBand` (`100% | 95-99% | 85-94% | 75-84%`) into the 3 design bands using the same
   mapping as `tm-gutter.ts` `bandToClass` (95-99 + 85-94 → "high fuzzy").

4. **Keyboard insert = focus a match/row + Enter** (per the `⏎` keycap in the handoff), via
   standard focusable list rows — not a new global hotkey.

---

## Technical Architecture

### New files (CREATE)

| File                                    | Responsibility                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| --------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `components/TranslationMemoryPanel.tsx` | The panel. Outer `<aside>`/`embedded` `<div>`, h-9 header (label + count badge + `PanelSplitButton` + close), footer (`{n} entries` + Clear-all ghost→destructive), `ConfirmDialog` overlays (replace / clear-all). Region 1 (pinned tinted card, bilingual only) + Region 2 (scope segmented toggle, search input, browse rows with per-row delete). All empty/guard states (onboarding / empty-scope / no-search-results / no-paragraph-matches). |
| `hooks/useTranslationMemory.ts`         | `useLiveQuery` over `db.translationMemory` → `{ entries, count, deleteEntry, clearAll }`. Mirrors `hooks/useCrossRefIndex.ts` pattern.                                                                                                                                                                                                                                                                                                              |
| `lib/editor/tm-insert.ts`               | `replaceParagraphAtOffset(view, offset, text, opts)` + `confidenceToBand()` + `lookupBandToDisplayBand()` band helpers. Pure, unit-testable.                                                                                                                                                                                                                                                                                                        |

### Edits (ENHANCE)

| File                             | Change                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `types.ts`                       | Add `"tm"` to the `RightPanel` union.                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `lib/editor/panel-companions.ts` | Add `"tm"` to `REFERENCE_PANELS`, `PANEL_LABELS["tm"] = "Translation Memory"`, `COMPANION_REASONS["tm"]` (e.g. "Reuse a past translation").                                                                                                                                                                                                                                                                                                                                                            |
| `components/PanelIconStrip.tsx`  | Add TM item to `COMMON_ITEMS` (lucide `Database`, label, shortcut), `case "tm"` in `getBadge()`, `translationMemoryCount` prop. Active style per handoff.                                                                                                                                                                                                                                                                                                                                              |
| `components/MobileTabBar.tsx`    | Add TM overflow tab + `case "tm"` in `getBadgeCount()` + `translationMemoryCount` prop.                                                                                                                                                                                                                                                                                                                                                                                                                |
| `app/(app)/editor/[id]/page.tsx` | `const { count } = useTranslationMemory()`; pass `translationMemoryCount` to `PanelIconStrip` + `MobileTabBar`; `case "tm"` in `renderSecondaryPanel()` returning `<TranslationMemoryPanel>`; define `handleInsertFromMemory(entry)` (get target view, `paragraphAtOffset(cursor)`, confirm-replace if non-empty, `replaceParagraphAtOffset`); compute the parallel **source** paragraph (`segmentParagraphs(source)[targetIndex]`, 1:1) and pass it + `tmLookup` results into the panel for Region 1. |

### Reuse (no change)

`TranslationMemoryService` (`getAll`/`getByBundle`/`count`/`delete`/`clearAll`), `tmLookup` +
`deriveSegments`/`segmentParagraphs` (`@papia/text-core`), `ConfirmDialog`, `PanelSplitButton`,
`renderSecondaryPanel` dual-pane host, `tm-gutter.ts` band mapping, G5 threshold/count/Export TMX
(settings — link, don't duplicate).

### Data flow

```
db.translationMemory ──useLiveQuery──> useTranslationMemory() ─> { entries, count, deleteEntry, clearAll }
                                                                      │
editor/[id]/page.tsx ── count ─> PanelIconStrip / MobileTabBar (badge)│
        │                                                             ▼
        │  mode, bundleId, sourceParaText@cursor, onInsertFromMemory  TranslationMemoryPanel
        │                                                  ┌─ Region 1: tmLookup(sourcePara, entries) → bands
        │                                                  └─ Region 2: filter(scope) ∩ filter(search) → rows
        ▼
handleInsertFromMemory(entry) ─> targetEditorRef.getView() ─> paragraphAtOffset(cursor)
        ─> [confirm-replace if non-empty] ─> replaceParagraphAtOffset(view, offset, entry.targetText)
```

---

## Implementation Phases

1. **Foundation (pure logic, TDD):** `lib/editor/tm-insert.ts` (`replaceParagraphAtOffset`, band helpers) + unit tests; `hooks/useTranslationMemory.ts`.
2. **Panel UI:** `TranslationMemoryPanel.tsx` — chrome, Region 2 (scope/search/rows/delete), Region 1 (matches), empty states, dialogs, `embedded` variant.
3. **Host wiring:** `types.ts`, `panel-companions.ts`, `PanelIconStrip.tsx`, `MobileTabBar.tsx`, `editor/[id]/page.tsx` (mount, count, insert handler, source-paragraph + `tmLookup` plumbing).
4. **Polish + verify:** mobile `BottomSheet` parity (≥44px targets), a11y (focus rings, aria roles, axe-core), lint/typecheck/tests, visual check vs handoff.

---

## Dependencies & Risks

- **1:1 source↔target paragraph alignment** assumed for Region 1 (same invariant the TM gutter
  already relies on in `EditorView.tsx`). If counts mismatch, Region 1 degrades to "no matches"
  rather than mis-keying.
- **Stale offsets after edits:** `replaceParagraphAtOffset` re-segments live doc text at dispatch
  time and (optionally) hash-guards, so it's robust to intervening edits.
- **Performance:** `getAll()` loads the full table (spike G8, Low) — acceptable at current corpus
  size; no virtualization in v1.

---

## Out of scope (v1)

Inline target editing of entries; manual TM authoring; virtualization; persisting scope choice;
any change to G5 threshold/count/Export TMX surface.
