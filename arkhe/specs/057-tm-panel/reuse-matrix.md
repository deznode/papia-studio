# Translation Memory Panel (G7) Component Reuse Matrix

**Spec:** 057-tm-panel
**Analysis Date:** 2026-06-18

---

## Summary

| Decision | Count | Components                                                                                                                                                   |
| -------- | ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| REUSE    | 5     | `TranslationMemoryService`, `Slider`/threshold + Export TMX (G5, shipped), TMX export, `panel-companions` machinery, dual-pane host (`renderSecondaryPanel`) |
| ENHANCE  | 6     | `types.ts` RightPanel union, `PanelIconStrip`, `panel-companions.ts`, `editor/[id]/page.tsx` (mount + badge), `MobileTabBar`, gutter/insert wiring in CM6    |
| CREATE   | 2     | `TranslationMemoryPanel` component, `useTranslationMemory` hook (Dexie live query)                                                                           |

---

## REUSE - Use Existing As-Is

### TranslationMemoryService

**Location:** `packages/skrebe-web/src/lib/storage/translation-memory.ts`
**Current Purpose:** Stateless CRUD wrapper over the Dexie `translationMemory` table.
**Why Reuse:** Already exposes every method the panel needs — `getAll()`, `getByBundle(bundleId)`, `count()`, `delete(id)`, `deleteBySegment()`, `clearAll()`. No new persistence code required.

### Fuzzy-threshold control + entry count + Export TMX (G5)

**Location:** `packages/skrebe-web/src/components/Settings/TranslationMemorySection.tsx:85-118`
**Current Purpose:** Settings rows showing live TM entry count, a 75–100% fuzzy-threshold `Slider` (persisted via `setTMFuzzyThreshold`, threaded into `translateWithTM` at `EditorView.tsx:180-186`), and an Export TMX button.
**Why Reuse:** G5 is **already shipped** (settings redesign #138, post-spike). The panel does not need to re-implement threshold control or export — it links to / complements this surface.

### TMX export

**Location:** `packages/skrebe-web/src/lib/storage/tmx-export.ts`
**Current Purpose:** TMX 1.4b import/export of TM entries.
**Why Reuse:** Bulk export already covered; the panel's per-entry management is additive, not a replacement.

### Dual-pane panel host (`renderSecondaryPanel`)

**Location:** `packages/skrebe-web/src/app/(app)/editor/[id]/page.tsx` (`renderSecondaryPanel()` switch, ~2534)
**Current Purpose:** Renders the selected `RightPanel` value into the docked panel slot, including Feature C "Open beside" dual-pane.
**Why Reuse:** A new `case "tm"` slots in; no new host machinery.

### Panel companion machinery

**Location:** `packages/skrebe-web/src/lib/editor/panel-companions.ts`
**Current Purpose:** Classifies panels as ACTION vs REFERENCE and supplies pairing rules + labels for the dual-pane chooser.
**Why Reuse:** TM is a REFERENCE panel; we add it to the existing arrays rather than building new logic.

---

## ENHANCE - Extend Existing

### RightPanel type union

**Location:** `packages/skrebe-web/src/types.ts:5-12`
**Enhancement Needed:** Add `"tm"` to the union (current: none/issues/proofread/history/glossary/wordlist/reviewlog).
**Why Enhance:** Single source of truth for panel identifiers.

### PanelIconStrip (desktop activity bar)

**Location:** `packages/skrebe-web/src/components/PanelIconStrip.tsx`
**Enhancement Needed:** Add a TM item (icon + label + shortcut) to `COMMON_ITEMS`; add `case "tm"` to `getBadge()`; add `translationMemoryCount` prop.
**Why Enhance:** Reuses the existing mode-aware strip; an unused lucide icon (`Archive` / `Database`) fits "memory store".

### panel-companions.ts

**Location:** `packages/skrebe-web/src/lib/editor/panel-companions.ts:15,47-64`
**Enhancement Needed:** Add `"tm"` to `REFERENCE_PANEL`; add `PANEL_LABELS["tm"]` + companion reason.
**Why Enhance:** Makes TM eligible for "Open beside" pairing with Issues/Proofread.

### editor/[id]/page.tsx

**Location:** `packages/skrebe-web/src/app/(app)/editor/[id]/page.tsx`
**Enhancement Needed:** Import + mount `<TranslationMemoryPanel>` in `renderSecondaryPanel()`; compute `translationMemoryCount` via `useTranslationMemory`; pass count to PanelIconStrip + MobileTabBar; wire `onInsertFromMemory` into the editor.
**Why Enhance:** Central editor host; this is where panels are wired.

### MobileTabBar

**Location:** `packages/skrebe-web/src/components/MobileTabBar.tsx`
**Enhancement Needed:** Add TM to overflow tabs + `getBadgeCount()` + `translationMemoryCount` prop.
**Why Enhance:** Mobile parity with the desktop activity strip.

### CM6 insert-from-memory wiring

**Location:** editor extension layer (`packages/skrebe-web/src/lib/editor/` + `EditorView.tsx`) — exact insertion API decided in Phase 2.
**Enhancement Needed:** Expose a way to insert a stored target translation at the active paragraph (the genuinely new interaction vs. the existing post-AI-Draft gutter dots in `tm-gutter.ts`).
**Why Enhance:** Reuses the existing CM6 editor + gutter infra rather than a new editor surface.

---

## CREATE - Build New

### TranslationMemoryPanel component

**Why New:** No browse/manage panel for TM exists today (only passive gutter dots and a settings count).
**Similar Components Considered:**

- `GlossaryPanel.tsx` — closest template (header chrome, list rows, empty state, split button); copy its structure.
- `IssuesPanel` / `ProposalRail` — confirm shared docked-panel chrome conventions.

**Proposed Design:** A docked `<aside>` panel listing TM entries (source → target, band/confidence, bundle origin) with per-row delete, a clear-all affordance, optional search/filter, and a per-paragraph "insert from memory" CTA. Scope (this-bundle vs global) decided in Phase 1.

### useTranslationMemory hook

**Why New:** Components need a reactive (Dexie live-query) view of TM entries + count; the service is imperative CRUD only.
**Similar Components Considered:**

- `useCrossRefIndex` / `useDictionaryEntries` — established `useLiveQuery` patterns to mirror.

**Proposed Design:** `useTranslationMemory(bundleId?)` returns `{ entries, count, deleteEntry, clearAll }` backed by `dexie-react-hooks` `useLiveQuery`, scoped to bundle or global per the Phase 1 decision.

---

## Integration Points

| Existing Component                        | Integration Type | Notes                                                                       |
| ----------------------------------------- | ---------------- | --------------------------------------------------------------------------- |
| `TranslationMemoryService`                | Called by        | `useTranslationMemory` wraps its CRUD                                       |
| `tmLookup` (`@papia/text-core`)           | Called by        | Context-aware "matches for this paragraph" region                           |
| `deriveSegments` (`@papia/text-core`)     | Called by        | Resolve the paragraph at the cursor for context matches                     |
| `editor/[id]/page.tsx`                    | Extends          | Mounts panel, computes count, wires insert + cursor→paragraph               |
| `PanelIconStrip` / `MobileTabBar`         | Extends          | New TM activity item + badge                                                |
| `panel-companions.ts`                     | Extends          | TM as REFERENCE panel                                                       |
| `tm-gutter.ts`                            | Adjacent         | Existing passive surface; insert-from-memory is the active complement       |
| `TranslationMemorySection.tsx` (settings) | Adjacent         | G5 already covers threshold/count/export — panel links here, no duplication |

---

## Design Context (grounding for the claude-design step)

The TM panel is **not a net-new visual language** — it MUST inherit the established
docked-panel chrome. The claude-design work should style _within_ these constraints.

**Template component:** `packages/skrebe-web/src/components/GlossaryPanel.tsx`

- Outer: `<aside class="flex shrink-0 flex-col overflow-hidden border-l border-border bg-background">` (collapses to `hidden` when not expanded).
- Header: `flex h-9 shrink-0 items-center justify-between border-b border-border px-4`.
- Section label: `text-[10px] font-bold tracking-wider text-foreground-faint uppercase` (e.g. "Translation Memory").
- `embedded` prop swaps `<aside>`→`<div>` and drops the header for mobile `BottomSheet` use.
- Reuses `PanelSplitButton` (Feature-C split affordance) and `ConfirmDialog` (destructive actions).

**Design-system tokens:** `docs/skrebe/10-product/design-system.md` — Obsidian-Light + Linear; `oklch()` semantic tokens (`--background`, `--foreground-muted`, `--border`, `--primary`, `--destructive`, `--warning`). Band/confidence indicators should map to existing semantic colors (cf. `POLICY_STYLES` in GlossaryPanel and the TM gutter bands in `tm-gutter.ts`).

**Placement:** REFERENCE panel (right activity strip, below ACTION panels Issues/Proofread). Lucide icon `Archive` or `Database` (both unused in the strip).

**Layout intent (two regions):**

1. "Matches for this paragraph" — context-aware, **bilingual only**, top of panel. Rows = source/target + band%; primary action Insert (click + shortcut).
2. "All memory" — browse/manage, **both modes**. Scope toggle (Global ↔ This document), search input, rows with per-row delete, footer clear-all.

**Reference siblings for chrome consistency:** `IssuesPanel`, `ProposalRail` (docked variant), `GlossaryPanel`. Mobile: `BottomSheet` `embedded` pattern (cf. spec 050 / 052 panels).

**Hard constraints the design must respect:**

- h-9 header height + `text-[10px]` uppercase label parity with sibling panels.
- Monolingual mode hides region 1 entirely (no source key) — design both states.
- ≥44px touch targets in the mobile `embedded` variant.
