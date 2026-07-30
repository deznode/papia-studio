# 025-dictionary-browser — Amendments

**Created:** 2026-03-13
**Purpose:** Document features added to the dictionary browser after the original spec (Waves 1-5) was completed.

---

## Amendment 1: Settings Page Link

**Status:** Complete

### What was added

- **Dictionary link in Settings:** Added a "Dictionary Browser" navigation link inside the Quality Checks section on `/settings`, since dictionary corrections affect ALUPEC linting. Uses the existing `SettingsRow` component with a `BookOpen` icon and chevron link to `/dictionary`.

### Files changed

| File                                         | Change                                           |
| -------------------------------------------- | ------------------------------------------------ |
| `src/components/Settings/QualitySection.tsx` | Added `SettingsRow` with `Link` to `/dictionary` |

---

## Amendment 2: UI Polish — Naming, Pagination, A-Z Filter

**Status:** Complete

### What was added

- **Source naming:** Changed provider `name` from "Peace Corps Kriolu Dictionary" to "Peace Corps" for cleaner UI display. Source selector now shows `p.name` instead of `p.shortName`, with `title={p.attribution}` tooltip ("Peace Corps Cape Verde").
- **Entry row tooltips:** The green "PC" badge on each entry now has `title="Peace Corps Cape Verde"` for discoverability.
- **A-Z letter filter:** Horizontal letter bar (Kriolu alphabet: A B D E F G H I J K L M N O P R S T U V X Z) between filters and entry list. Clicking a letter filters entries by first character; clicking again or "All" clears the filter.
- **Results range display:** Replaced bare `{totalCount} entries` with `Showing 1–50 of 3,240` range text.
- **Numbered pagination:** Replaced basic "Previous / Page X of Y / Next" with numbered page buttons with ellipsis (always shows first, last, and ±1 window around current page). Wrapped in `<nav aria-label>` with `aria-current="page"` for accessibility.
- **Page-size selector:** Dropdown (25 / 50 / 100 per page) next to the results range. Persisted to `localStorage`.

### Files created

| File                                                 | Purpose                                                       |
| ---------------------------------------------------- | ------------------------------------------------------------- |
| `src/components/Dictionary/DictionaryPagination.tsx` | Numbered pagination with ellipsis, accessible `<nav>` wrapper |

### Files changed

| File                                                        | Change                                                                     |
| ----------------------------------------------------------- | -------------------------------------------------------------------------- |
| `packages/text-core/src/dictionary/peace-corps-provider.ts` | `name` → "Peace Corps"                                                     |
| `src/components/Dictionary/DictionarySourceSelector.tsx`    | Use `p.name`, add `title={p.attribution}` tooltip                          |
| `src/components/Dictionary/DictionaryEntryRow.tsx`          | Add `title` tooltip to source badge                                        |
| `src/hooks/useDictionaryEntries.ts`                         | Add `letter` filter, `pageSize` state with localStorage persistence        |
| `src/components/Dictionary/DictionaryPage.tsx`              | A-Z bar, results range, page-size selector, swap to `DictionaryPagination` |

### Research basis

Pagination patterns researched via EXA. Key findings: numbered pagination with ellipsis is the standard for reference data (used by GitHub, Merriam-Webster, Google). A-Z letter filter is the highest-value addition for glossary/dictionary UIs with 1,000+ entries. Infinite scroll is explicitly wrong for lookup/browse contexts per NN/g research.

---

## Cumulative Status

| Feature                             | Original Spec | Amendment | Status |
| ----------------------------------- | ------------- | --------- | ------ |
| DictionaryProvider types (T-01)     | 025 (FR-001)  | —         | Done   |
| Peace Corps Provider (T-03)         | 025 (FR-002)  | —         | Done   |
| Dictionary Registry (T-04)          | 025 (FR-003)  | —         | Done   |
| Word Corrections Storage (T-02)     | 025 (FR-004)  | —         | Done   |
| Word Correction Service (T-05)      | 025 (FR-005)  | —         | Done   |
| /dictionary page (T-07)             | 025 (FR-006)  | —         | Done   |
| Entry editing (T-08)                | 025 (FR-007)  | —         | Done   |
| Patch export (T-09)                 | 025 (FR-008)  | —         | Done   |
| Browse tab in editor (T-10)         | 025 (FR-009)  | —         | Done   |
| Corrections affect linting (T-11)   | 025 (FR-010)  | —         | Done   |
| Keyboard shortcuts (T-11)           | 025 (FR-011)  | —         | Done   |
| Unit tests (T-12–T-15)              | 025           | —         | Done   |
| Settings page link                  | —             | Amend 1   | Done   |
| UI polish (naming, pagination, A-Z) | —             | Amend 2   | Done   |
