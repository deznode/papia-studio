# Dictionary Workbench Refresh — Component Reuse Matrix

**Spec:** 047-dictionary-workbench-refresh
**Analysis Date:** 2026-05-28
**Source handoff:** `.claude-design/design_handoff_dictionary/README.md`

---

## Summary

| Decision | Count | Components                                                                                                                                                                                                              |
| -------- | ----- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| REUSE    | 9     | DictionaryRegistry, PeaceCorpsProvider, WordCorrectionService, DictionaryExport, BottomSheet, useIsMobile, AppHeader, DictEntry types, dictionary-constants                                                             |
| ENHANCE  | 6     | useDictionaryEntries, DictionaryEntryRow, DictionarySourceSelector, DictionaryFilters, DictionaryPagination, ConfirmDialog (extract Modal)                                                                              |
| CREATE   | 11    | WorkbenchToolbar, DictionarySidebar, DictionaryList, EntryDetail, BulkPane, AddWordModal, MobileList, MobileDetail, MobileFiltersSheet, SuggestFixSheet, Lopes da Silva + Community provider stubs, audio playback hook |

---

## REUSE — Use Existing As-Is

### `DictionaryRegistry` + `createDefaultRegistry()`

**Location:** `packages/text-core/src/dictionary/registry.ts`
**Current Purpose:** Multi-source fan-out + dedup across registered providers.
**Why Reuse:** New providers (Lopes da Silva, Community) plug in via `register()`; no API change needed.

### `PeaceCorpsProvider`

**Location:** `packages/text-core/src/dictionary/peace-corps-provider.ts`
**Current Purpose:** Wraps 3,240-entry PC wordlist as a `DictionaryProvider`.
**Why Reuse:** Untouched by this refresh.

### `WordCorrectionService`

**Location:** `packages/skrebe-web/src/lib/storage/word-corrections.ts`
**Current Purpose:** CRUD for `WordCorrection` (Dexie), `exportPatch()`, `importPatch()`.
**Why Reuse:** Save/load semantics identical in the new detail pane. No schema change for v1.

### `DictionaryExport`

**Location:** `packages/skrebe-web/src/components/Dictionary/DictionaryExport.tsx`
**Current Purpose:** Ghost export button → triggers `exportPatch()` JSON download.
**Why Reuse:** Drops directly into `<WorkbenchToolbar>` as the Export ghost button.

### `BottomSheet`

**Location:** `packages/skrebe-web/src/components/ui/BottomSheet.tsx`
**Current Purpose:** Mobile drawer with grabber, snap points, `useBodyScrollLock`, Escape close.
**Why Reuse:** Direct container for `MobileFiltersSheet` and `SuggestFixSheet` — no new sheet primitive needed.

### `useIsMobile`

**Location:** `packages/skrebe-web/src/hooks/useIsMobile.ts`
**Current Purpose:** SSR-safe media query hook (default breakpoint 768px).
**Why Reuse:** Drives workbench ↔ mobile layout swap.

### `AppHeader`

**Location:** `packages/skrebe-web/src/components/AppHeader.tsx`
**Current Purpose:** Sticky app header, brand + nav + ⌘K + avatar.
**Why Reuse:** Handoff calls for the existing header verbatim.

### `DictEntry` / `DictMeta` / `DictionaryProvider` / `DialectTag` types

**Location:** `packages/text-core/src/dictionary/types.ts`
**Current Purpose:** Shared dictionary type system.
**Why Reuse:** Type shape sufficient for the new UI (data-model gaps noted below are content gaps, not type gaps).

### `dictionary-constants.ts`

**Location:** `packages/skrebe-web/src/lib/dictionary-constants.ts`
**Current Purpose:** `POS_LABELS`, `POS_OPTIONS`, `FLAG_OPTIONS`.
**Why Reuse:** Labels surface in the new sidebar filter sections and correction form.

---

## ENHANCE — Extend Existing

### `useDictionaryEntries` hook

**Location:** `packages/skrebe-web/src/hooks/useDictionaryEntries.ts:55-203`
**Current Purpose:** Provider, filters, pagination, correction overlay logic for the page.
**Enhancement Needed:**

- Add `selectedId: string | null` (drives right pane).
- Add `checkedIds: Set<string>` (bulk-mode trigger when non-empty).
- Split `flagsOnly: boolean` into `flagFilter: { review, ocr, nonalupec }` to match handoff facets.
- Optional: expose `progress` ({clean, needsReview}) for the toolbar progress bar.
  **Why Enhance:** Filter/pagination/correction overlay already work; only selection + bulk + facet-shape extensions are new.

### `DictionaryEntryRow`

**Location:** `packages/skrebe-web/src/components/Dictionary/DictionaryEntryRow.tsx`
**Current Purpose:** Inline row + expand-to-edit form.
**Enhancement Needed:** Strip expand behavior; row becomes selectable (sets `selectedId`); inline `DictionaryEditForm` migrates to `<EntryDetail>`. Add hidden-on-hover checkbox + selected/checked tints.
**Why Enhance:** Row layout (word, POS, flag dot, english) maps closely to handoff list row.

### `DictionarySourceSelector`

**Location:** `packages/skrebe-web/src/components/Dictionary/DictionarySourceSelector.tsx`
**Current Purpose:** Tab buttons across providers.
**Enhancement Needed:** Re-render as left-pane "Datasets" nav section: colored dot per provider, mono count, elevated active card.
**Why Enhance:** Active-provider state + provider list already correct; only presentation changes.

### `DictionaryFilters` (FilterRow)

**Location:** `packages/skrebe-web/src/components/Dictionary/DictionaryFilters.tsx`
**Current Purpose:** POS + dialect selects, flagsOnly checkbox.
**Enhancement Needed:** Move into `<DictionarySidebar>` sections (Flags checkboxes with dots, POS nav items, Jump-to-letter grid). Replace dialect select with dataset/dialect selector inside the entry detail form.
**Why Enhance:** Filter semantics survive; rendering is per-section.

### `DictionaryPagination`

**Location:** `packages/skrebe-web/src/components/Dictionary/DictionaryPagination.tsx`
**Current Purpose:** Numbered pagination with ellipsis.
**Enhancement Needed:** Simplify to prev/next-only footer variant (24×22 chevrons, "page X of Y" left).
**Why Enhance:** Handoff list footer is intentionally minimal; ellipsis logic can be removed for v1.

### `ConfirmDialog` → extract headless `<Modal>`

**Location:** `packages/skrebe-web/src/components/ui/ConfirmDialog.tsx`
**Current Purpose:** Confirmation dialog with overlay + Escape close.
**Enhancement Needed:** Extract the overlay/card/Escape/focus-trap pattern into a reusable `<Modal>` (or `<DialogShell>`) primitive. `ConfirmDialog` keeps its current API; `AddWordModal` consumes the shell.
**Why Enhance:** Pattern is already correct; deduplicating before adding the third modal (`AddWordModal`) prevents drift.

---

## CREATE — Build New

### `<WorkbenchToolbar>` (with `bulkMode` variant)

**Why New:** No existing 44px workbench toolbar pattern; bulk-mode swap to primary-tinted bar is a unique interaction.
**Similar Considered:** `AppHeader` (different scale + responsibility).
**Proposed Design:** Composite layout — left cluster (dataset pill, breadcrumb, progress bar), right cluster (Export, +Add). `bulkMode={true}` swaps the entire bar to primary tint with bulk actions.

### `<DictionarySidebar>` (236px left pane)

**Why New:** Five-section eyebrow-titled filter pane has no analogue today.
**Proposed Design:** `bg-background-secondary` column, scrollable; sections — Datasets, Flags, Part of speech, Jump to letter (A–Z grid), Tip card.

### `<DictionaryList>` (360px middle pane)

**Why New:** Search-bar zone + meta row + new row layout (with checkbox, selected/checked tints, flag dot) + minimal footer. Existing row component is enhanced; the surrounding scroll container + search bar + meta + footer + empty state are new.
**Proposed Design:** Sticky search bar (border switches to primary on active query, clear-X), meta row ("25 of 3,196 · A" or "N results"), virtualization unnecessary at 3K entries, prev/next footer.

### `<EntryDetail>` (right pane, flex-1)

**Why New:** Always-on detail/editor with hero, flag callout, two-column correction form, flag chips, notes, examples, activity, sticky save footer — no existing component covers this composition.
**Proposed Design:** Component owns no state; reads `selectedEntry` + `correctionFor(selectedEntry)` from the hook, calls `onSave(originalWord, formData)` upward.

### `<BulkPane>` (replaces `<EntryDetail>` when `checkedIds.size > 0`)

**Why New:** No existing bulk-action pattern in the app.
**Proposed Design:** Selection summary card + 2×2 action grid + destructive Delete row.

### `<AddWordModal>`

**Why New:** No existing modal-with-form pattern.
**Proposed Design:** 560px card built on the extracted `<Modal>` shell. Two-column form (Word/English/POS/Dialect), optional Example, info card explaining `needs-review` default landing. `⌘⏎` to save.

### Mobile: `<MobileList>` / `<MobileDetail>` / `<MobileFiltersSheet>` / `<SuggestFixSheet>`

**Why New:** Distinct mobile-first layouts (iOS-leaning neutrals); none currently exist for dictionary.
**Proposed Design:** Native scroll + sheet container (`BottomSheet` reused). FAB for add. "Suggest a fix" is the primary CTA, not direct edit.

### Provider stubs: `LopesDaSilvaProvider`, `CommunityProvider`

**Why New:** Only `PeaceCorpsProvider` is implemented today; sidebar shows both in the handoff.
**Proposed Design:** v1 stubs returning empty entry list (count 0) for LdS; CommunityProvider backed by the existing `userWords` Dexie table (see Phase 1 question on add-word ownership).

### `useAudioPlayback` hook (mobile detail IPA play button)

**Why New:** No in-app audio playback infra (recording-only today).
**Proposed Design:** Thin `new Audio(url).play()` wrapper. Deferrable since PC entries lack IPA URLs in v1.

---

## Integration Points

| Existing Component         | Integration Type | Notes                                                                                |
| -------------------------- | ---------------- | ------------------------------------------------------------------------------------ |
| `DictionaryRegistry`       | Called by        | `useDictionaryEntries` continues to call `registry.getProvider()` + `listEntries()`. |
| `WordCorrectionService`    | Called by        | `<EntryDetail>` `onSave` + `<AddWordModal>` `onCreate` (if PC-backed)                |
| `db.userWords` (Dexie)     | Called by        | `CommunityProvider` (if "add word" lands there)                                      |
| `?word=X&source=Y` URL     | Migration        | Phase 2 must decide hybrid URL strategy (Risk #2 below).                             |
| `WordListPanel` Browse tab | Inbound link     | `DictionarySection.tsx` linking to `/dictionary?word=X` must keep working.           |

---

## Data Model Gaps (read-only in v1)

- `DictEntry.pronunciation` exists on the type but unset for PC entries → mobile IPA + play button renders only when data exists (graceful empty).
- `DictDefinition.examples` is `string[]`; handoff Examples section uses `{ kriolu, english }[]` → render only when shape matches; otherwise show empty-state.
- `DictEntry.activity` not on type at all → Activity timeline empty-state in v1.
- `WordCorrection` covers fix-existing; "add new word" routing decided in Phase 1.

## Token Coverage

All handoff color/border/card/primary tokens present in `globals.css`. **Not defined as CSS vars (use Tailwind utilities):** `--radius-full`, `--shadow-{sm,md,lg}`, the spacing/typography scale tokens. No new tokens required to ship.

## Top 3 Risks (carry to Phase 1 clarifications)

1. **"Add new word" cross-table ownership.** `userWords`-backed Community provider vs. `WordCorrection { isNewEntry: true }` on PC. Decides Dexie schema bump + provider order.
2. **URL state strategy.** Full URL-driven (`?q`, `?dataset`, `?pos`, …) vs. hybrid (`q`/`selectedId`/`modal` only in URL, filters in React).
3. **Empty Examples + Activity sections.** Acceptable empty-state for v1 (recommended), or block on backfill?
