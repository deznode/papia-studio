# Dictionary Workbench Refresh Specification

**ID:** 047-dictionary-workbench-refresh
**Created:** 2026-05-28
**Status:** Complete
**Supersedes (UI only):** [025-dictionary-browser](../025-dictionary-browser/spec.md) (data layer reused; presentation replaced)

---

## Overview

Replace the single-column `/dictionary` page with a **two-pane workbench** (filters · list · always-on detail/editor) optimized for high-volume lexicographer curation, plus a **mobile companion** flow oriented around browse + "suggest a fix" contributions. The provider registry, Peace Corps provider, and `WordCorrection` Dexie store from spec 025 are reused unchanged.

---

## Resolved Clarifications

1. **Add-word IDB ownership:** Brand-new words land in the existing `userWords` Dexie table via a new `CommunityProvider` that wraps it as a `DictionaryProvider`. No schema bump; clean separation from `WordCorrection`.
2. **URL state strategy:** Hybrid — only `q` (search query), `selectedId`, and `modal` (e.g. `/dictionary/new`) are URL-managed. Dataset/POS/flag/letter/page filters are React state. Existing `?word=X&source=Y` deep-links remain supported during a transition window.
3. **Examples + Activity sections:** Render with explicit empty-state copy in v1 ("No examples yet" / "No activity yet"). No data backfill blocks this spec.

---

## Visual Direction

**Route:** Existing designs (handed off via `/core:develop @.claude-design/design_handoff_dictionary/README.md`)
**Reference path:** `.claude-design/design_handoff_dictionary/`

- `README.md` — high-fidelity spec (layout, tokens, interactions, mobile companion)
- `Dictionary.html` — interactive prototype with all 5 desktop artboards + 4 mobile screens
- `papia/VariantTwo.jsx` — selected direction (two-pane workbench, JSX reference only)
- `papia/Mobile.jsx` — four mobile screens reference
- `papia/entries.js` — 25-entry "A" fixture for stubbing

**Fidelity:** High. Colors, type, spacing, interactions are final; recreate using existing tokens in `packages/skrebe-web/src/app/globals.css`.

---

## Requirements

### Desktop Workbench Layout

#### FR-001: Three-pane CSS Grid layout

**Description:** Below the existing `AppHeader` and a new 44px workbench toolbar, render a CSS Grid with three columns: `236px 360px 1fr`. All panes are 100% of available height with internal scrolling.
**Acceptance Criteria:**

- [ ] Grid template columns: `236px 360px 1fr`.
- [ ] Each pane has independent overflow (no page-level scroll on desktop).
- [ ] Minimum viewport target: 1280×800; layout swaps to mobile flow below `md` (768px).
- [ ] Uses existing `AppHeader` as the page header.

#### FR-002: WorkbenchToolbar (44px, hairline bottom border)

**Description:** Toolbar between `AppHeader` and the three-pane grid. Renders dataset pill, breadcrumb, progress bar, Export, +Add word.
**Acceptance Criteria:**

- [ ] Left cluster: dataset pill (`bg-primary-muted text-primary`, 5px radius, 12.5px semibold, dot + name + mono count + chevron — clickable dropdown switcher), `/` separator, breadcrumb segment (`Browse`).
- [ ] Center: 120×5px progress bar (`radius-full`, `bg-background-tertiary`) split into `--success` clean % and `--warning` needs-review %, followed by inline counts (e.g. `3,154 clean · 42 need review`).
- [ ] Right cluster: ghost Export button (download icon — reuses `DictionaryExport`), primary `+ Add word` button.
- [ ] Bulk-mode variant (FR-009) swaps entire toolbar to a primary-tinted bar.

#### FR-003: DictionarySidebar (236px left pane)

**Description:** Five-section filter pane on `bg-background-secondary` with hairline right border.
**Acceptance Criteria:**

- [ ] Section eyebrows: 10px, weight 700, letter-spacing 0.18em, uppercase, `text-foreground-faint`.
- [ ] Datasets section: 3 nav items with colored dots — Peace Corps (`--primary`), Lopes da Silva (`--accent`), Community (`--success`) — each with mono count. Active item gets elevated-card treatment (`bg-background` + 1px border via shadow + 600 weight).
- [ ] Flags section: 3 checkbox rows — Needs review (warning dot), OCR artifact (destructive dot), Non-ALUPEC (accent dot) — each with count.
- [ ] Part of speech section: 5 nav items (Nouns, Verbs, Adjectives, Pronouns, Adverbs) with counts.
- [ ] Jump to letter section: 7-column grid of A–Z. Active letter `bg-primary text-primary-foreground`; letters with no entries faded to opacity 0.4 and non-interactive.
- [ ] Tip card at bottom: 1px border, `radius-md`, 11.5px muted copy listing keyboard shortcuts.
- [ ] Internal scroll; 22px gaps between sections, 6–8px below each eyebrow.

#### FR-004: DictionaryList (360px middle pane)

**Description:** Search bar zone + meta row + paginated entry rows + footer.
**Acceptance Criteria:**

- [ ] Search bar (32px tall, `radius-md`, hairline border, 13px text, search icon left, `/` kbd chip right). Border switches to `--primary` and chip → clear-X (20×20, `bg-background-tertiary`) when query is non-empty.
- [ ] Meta row: result count + sort. "25 of 3,196 · A" with A–Z sort pill (no query) or "N results for `<query>`" with bolded query (with query — sort pill hidden).
- [ ] Row layout: `[checkbox 14×14 hidden-by-default] [word] [pos italic] [flag dot 6px if flagged] [english →]`, gap 10px, 1px bottom border per row, padding 11/16/11/14.
- [ ] Word: 14px / 600, `letter-spacing -0.005em`, `text-foreground` (or `text-primary` when row is the selected entry).
- [ ] Selected row: `bg-primary-muted` + 3px-wide `bg-primary` left strip.
- [ ] Checked row (bulk): `bg-primary` at 5% alpha; checkbox stays visible.
- [ ] Hover row: checkbox fades in (100ms ease).
- [ ] Footer: 1px top border, `bg-background-secondary`, 8/14 padding. Page count left; prev/next chevrons right (24×22, 4px radius). Page-number list omitted (handoff is minimal).
- [ ] Internal scroll on row container.

#### FR-005: EntryDetail (right pane, flex-1)

**Description:** Always-on curator detail/editor for the selected entry.
**Acceptance Criteria:**

- [ ] Hero: meta eyebrow row (dialect · source · `Entry · #{4-digit padded id}` separated by 2px dots), word title (40px/700, `letter-spacing -0.025em`, `line-height 1.05`) + POS label (17px italic, 14px left margin, `text-foreground-faint`), gloss (19px/400, `text-foreground-muted`, 10px top margin, `line-height 1.4`).
- [ ] Nav cluster top-right: three 28×28 icon buttons (5px radius, 1px border, `text-foreground-muted`) — up chevron (prev), down chevron (next), three-dot more.
- [ ] Flag callout (only when entry has flags): 22px top margin; `oklch(from var(--warning) l c h / 0.08)` background; 3px solid `--warning` left border; layout `[bell icon] [title + mono note] [Mark resolved →]`; title 13px/600; note 12.5px mono `text-foreground-muted`.
- [ ] Correction form: section eyebrow + flex-1 hairline divider; 2-column grid (`1fr 1fr`, gap 14px) for Word (ALUPEC) / English gloss text inputs + Part of speech / Dialect selects. Inputs: 8/10 padding, 13.5px, 5px radius, 1px border, `--background`. Labels: 10.5px/600 uppercase, `letter-spacing 0.05em`, `text-foreground-muted`, 5px bottom margin.
- [ ] Flag chips: row of pill checkboxes (5/11/5/9 padding, 999px radius, 1px border). Layout per chip `[12px native checkbox] [5px colored dot] [label]`. On state: `bg-background-secondary text-foreground`. Off: `bg-background text-foreground-muted` 500. Dot colors per flag: OCR=destructive, Non-ALUPEC=accent, Needs review=warning.
- [ ] Notes: standard textarea, 3 rows, vertical resize.
- [ ] Examples section: eyebrow with small `+ Add` button right (3/8 padding, 11.5px). Example card 12/14 padding, 6px radius, `bg-background-secondary`, 2px solid `--border-muted` left border. Kriolu sentence italic 14.5px with target word inline-highlighted in `text-primary` non-italic 600. English below 12.5px `text-foreground-muted`. **Empty state (v1):** "No examples yet" in muted copy at 12.5px.
- [ ] Activity section: row layout `[22px avatar circle] [who] [what] [when →]`, 7px vertical padding, 1px bottom border between rows. Avatar `bg-primary-muted text-primary` 10/700 single initial. **Empty state (v1):** "No activity yet" in muted copy.
- [ ] Sticky footer: 1px top border, `bg-background`, 12/36 padding. Save correction primary button left with inline ⌘S kbd hint (kbd: `bg-primary-foreground` at 15% alpha, no border, `text-primary-foreground`). Cancel ghost button next to it. Right side: "Edited X by user" at 11.5px `text-foreground-faint` when entry has a correction.
- [ ] 28/36 padding except sticky footer.

### Desktop Workbench States

#### FR-006: Browse state (default)

**Description:** Initial render with first entry of active dataset selected, no checkboxes visible, no modal.
**Acceptance Criteria:**

- [ ] On load, `selectedId` defaults to the first entry of the active dataset (or the entry from `?word=X` deep-link if present).
- [ ] Right pane renders `<EntryDetail>` for `selectedId`.
- [ ] Clicking a row updates `selectedId`; right pane re-renders.

#### FR-007: Search active state

**Description:** Non-empty query shows clear-X, meta row updates, list filters.
**Acceptance Criteria:**

- [ ] Typing in search bar debounces by ~120ms then filters list (existing in-memory filter via `useDictionaryEntries`).
- [ ] Search input border switches to `--primary`; clear-X replaces `/` chip.
- [ ] Meta row shows `N result(s) for "<query>"` with the query bolded; sort pill hidden.
- [ ] Right pane keeps current selection; if current selection is filtered out, fall back to first visible result.
- [ ] URL writes `?q=<query>` (debounced, replace not push).

#### FR-008: No-results empty state

**Description:** Query with zero matches shows centered empty state in the list pane.
**Acceptance Criteria:**

- [ ] 60×60 circle in `bg-background-tertiary` with 26px search icon `text-foreground-faint`.
- [ ] 15px/600 title: `No words match "<query>"`.
- [ ] 13px muted copy, `max-width: 240px`.
- [ ] Primary CTA: `+ Add "<query>" as new word` — opens add-word modal pre-filled with query.
- [ ] Footer link "Search across **all datasets** instead?" (primary).
- [ ] Right pane unchanged.

#### FR-009: Bulk select state

**Description:** Triggered when any row checkbox is checked or `X` is pressed. Toolbar and right pane swap.
**Acceptance Criteria:**

- [ ] Toolbar transforms to primary-tinted bar (`bg-primary-muted`, border-bottom `oklch(from --primary l c h / 0.2)`): close icon, "N selected" in primary, then `Mark resolved`, `Add flag…`, `Move to dataset…`, divider, `Delete` (destructive color). Button borders at `oklch(from --primary l c h / 0.25)`.
- [ ] List rows show their checkboxes; checked rows tint at primary 5% alpha.
- [ ] Right pane swaps to `<BulkPane>`: eyebrow `BULK ACTION`, 32px/700 "N entries selected", muted lead-in (flagged-count summary). Selection summary card (hairline border, `bg-background-secondary`) with "Selection" + "Clear all" link, scrollable list (`max-height 200px`).
- [ ] "Apply to all N" eyebrow → 2×2 action grid (Mark resolved, Add flag…, Change dialect, Move to dataset) — each row `[28×28 icon tile] [title/sub stack] [chevron right]`. Destructive Delete entries button below as full-width row.
- [ ] Close icon or `Esc` clears the selection and exits bulk mode.

#### FR-010: Add-word modal

**Description:** Modal opened via `+ Add word` toolbar button, the empty-state CTA, or visiting `/dictionary/new`.
**Acceptance Criteria:**

- [ ] Backdrop: `oklch(0 0 0 / 0.32)` + 2px backdrop blur.
- [ ] Modal: 560px wide, `bg-card`, 10px radius, 1px border, drop shadow `0 20px 50px oklch(0 0 0 / 0.25)`.
- [ ] Header: 18/22 padding, 1px bottom border. Eyebrow `NEW ENTRY · {DATASET_SHORT}`, 18px/700 title "Add a word", 28×28 close X right.
- [ ] Body: 20/22 padding, 2-column grid (Word ALUPEC with autoFocus + placeholder "e.g. kumida", English gloss + placeholder "e.g. food", Part of speech select default "— Choose —", Dialect select). Required fields show destructive asterisk.
- [ ] Optional Example sentence field below.
- [ ] Info card: 10/12 padding, 2px solid `--primary` left border, `oklch(from --primary l c h / 0.05)` background, copy: "New words land in **Needs review** by default — another editor will confirm the spelling and gloss."
- [ ] Footer: 14/22 padding, 1px top border, `bg-background-secondary`. Left: `⌘ ⏎ to save` kbd hint. Right: Cancel (ghost) + Add word (primary).
- [ ] Save creates a `UserWord` row in the existing `userWords` table with the active dataset's id (or "community" if Community is active) and `needs-review` flag.
- [ ] `Esc` closes modal; `⌘⏎` saves.
- [ ] URL: `/dictionary/new` is treated as a modal route; closing returns to `/dictionary` (preserving prior query).

### Mobile Companion

#### FR-011: Mobile breakpoint switch

**Description:** Below 768px viewport, swap from three-pane workbench to the mobile route stack.
**Acceptance Criteria:**

- [ ] Uses existing `useIsMobile` hook (breakpoint 768px).
- [ ] On mobile, the workbench grid is replaced with a `<MobileList>` route; tapping a row pushes `<MobileDetail>`.
- [ ] Bulk select is intentionally NOT available on mobile (per handoff).
- [ ] iOS-leaning neutrals are applied at the mobile container level (not as theme tokens): `#F5F5F7` bg, `#FFFFFF` cards, `#E5E5EA` borders, `#1C1C1E` text, `#6E6E73` muted, `#A1A1A6` faint. Brand tokens (`--primary`, `--warning`, etc.) used unchanged for accents.

#### FR-012: Mobile list screen

**Description:** Browse + search list with chip filters and FAB.
**Acceptance Criteria:**

- [ ] Sticky top app bar (white, hairline bottom): dictionary icon + "Dictionary" title (16/700) + 36px more button.
- [ ] Search input below: 40px tall, 10px radius, `#F2F2F7` bg, no border, placeholder "Buska palavra…".
- [ ] Horizontal chip-scroll row: `[Filters (sliders icon, primary fill, white text)]` `[All POS]` `[Santiago]` `[Flagged · 42]` (warning-tinted). Chips 7/12 padding, 999px radius, 13/600.
- [ ] Dataset header: eyebrow "DATASET", dot + "Peace Corps" (17/700) + chevron, right-aligned stack `3,196 words / 42 to review` (warning, 600).
- [ ] Letter section header (per visible letter): 36px/700 primary letter + entry count (12px faint).
- [ ] Entry card (12px radius, white, 1px border): rows 14/16 padding, 1px bottom border. Word 17/700; POS 12 italic faint; "review" pill 10/700 uppercase warning-tinted when flagged; English 14 muted.
- [ ] FAB bottom-right (56×56, primary, white plus, shadow `0 8px 24px oklch(0.55 0.2 260 / 0.35)`) — opens "Suggest a fix" sheet in empty state.

#### FR-013: Mobile entry detail screen

**Description:** Pushed when a row is tapped.
**Acceptance Criteria:**

- [ ] Sticky nav: back (36px circle) + center "Entry #{4-digit}" (13 muted 500) + more (36px circle).
- [ ] Hero (20/20): meta eyebrows (dialect · source), word 44px/700 `letter-spacing -0.03em`, POS + IPA "/a.banˈdo.na/" + 30×30 audio play button (primary border, primary play icon — disabled when `pronunciation` field is empty), gloss 20px/400.
- [ ] Flag callout: 12/14 padding, 10px radius, warning-tinted, bell + title + mono note.
- [ ] Examples section: 24/20 padding. Card 14/16, 12px radius, white, 1px border. **Empty state:** "No examples yet" muted.
- [ ] Details section: card rows for Part of speech / Dialect / Source — k/v rows, 12/16, 1px bottom border.
- [ ] Activity section: card with 24px avatar rows. **Empty state:** "No activity yet" muted.
- [ ] Sticky CTA (absolute bottom with fade-to-white gradient): full-width 48px primary "Suggest a fix" with sparkle icon + 48×48 secondary flag tile.

#### FR-014: Mobile filters bottom sheet

**Description:** Opened via the "Filters" chip; uses existing `BottomSheet` primitive.
**Acceptance Criteria:**

- [ ] Container: `BottomSheet` with title "Filters" + primary "Reset" link in header actions.
- [ ] Four sections (eyebrow + chip row each): Dataset (3 chips with colored dots), Flags (3 chips with colored dots), Part of speech (5 chips, no dots), Jump to letter (A–Z grid, aspect-square, 8px radius, faded for empty).
- [ ] Chip style: 8/12/8/10 padding, 999px radius, 1.5px border (primary when active, hairline when inactive), 13/600.
- [ ] Sticky bottom CTA: 48px full-width primary "Show N results" with live count.

#### FR-015: Mobile "Suggest a fix" sheet

**Description:** Full-screen sheet opened via primary CTA on detail screen or FAB on list (empty mode).
**Acceptance Criteria:**

- [ ] Sticky nav: Cancel (ghost link left) / "Suggest a fix" (15/700 center) / Send (primary pill right).
- [ ] "Current entry" card (eyebrow CURRENT ENTRY) showing word, POS, English (omitted in empty/FAB mode).
- [ ] "Your suggestion" stacked editable fields: Word (ALUPEC), English gloss (autofocus), Part of speech select.
- [ ] "Why?" radio group (4 pill options, full-width, 12/14 padding, 10px radius, 1.5px primary border + primary 6% fill when active): Wrong gloss / OCR error in original (default) / Wrong part of speech / Other.
- [ ] Note textarea: 3 rows, 12/14 padding, 10px radius, 14.5px, resize none.
- [ ] Thank-you info card: 10/12 padding, 2px primary left border, primary 5% bg, copy: "An editor will review your suggestion. Obrigadu — _bu ta ajuda nu skrebe Kriolu._"
- [ ] Send writes a `UserWord` row (or `WordCorrection` when editing an existing entry) with the appropriate flags.

### Cross-cutting

#### FR-016: Keyboard shortcuts

**Description:** Workbench-wide shortcuts, registered via the existing `window.addEventListener("keydown", …)` pattern.
**Acceptance Criteria:**

- [ ] `/` focuses search bar (existing behavior carried over).
- [ ] `Esc` — in add-word modal: close modal; in bulk mode: exit bulk; otherwise: clear search.
- [ ] `⌘S` saves the current correction in `<EntryDetail>`.
- [ ] `⌘⏎` saves new word in add-word modal.
- [ ] `↑` / `↓` move row selection within the list (`selectedId` advances/retreats); scrolls the list pane to keep the selected row in view.
- [ ] `X` toggles bulk mode (checks the currently-selected row).

#### FR-017: Hybrid URL state

**Description:** URL carries `q`, `selectedId`, and `modal` only. Filters live in React state.
**Acceptance Criteria:**

- [ ] `?q=<query>` written on search input change (debounced, `router.replace`).
- [ ] `?selectedId=<entry id>` written on row selection (`router.replace`).
- [ ] `/dictionary/new` opens add-word modal; closing returns to `/dictionary` preserving prior `q` / `selectedId`.
- [ ] **Backward compatibility:** existing `?word=X&source=Y` URL still resolves on mount — `source` becomes the active dataset, `word` is matched against entries to seed `selectedId`. Once seeded, the new URL shape takes over.
- [ ] No URL writes during filter changes (dataset/POS/flag/letter/page).

#### FR-018: Provider expansion

**Description:** Sidebar shows three datasets; two are new.
**Acceptance Criteria:**

- [ ] `LopesDaSilvaProvider` stub: implements `DictionaryProvider` with `meta.entryCount = 0`, empty `lookup`/`search`/`listEntries`. Registered in `createDefaultRegistry()` after Peace Corps.
- [ ] `CommunityProvider`: wraps the existing `userWords` Dexie table. `meta.id = "community"`, `meta.shortName = "C"`, license `"user-contributed"`. `listEntries()` reads from `db.userWords.toArray()` synchronously (via a `useLiveQuery` hook layer, since direct sync read is not possible — wrap accordingly).
- [ ] Dataset dot colors: `--primary` (PC), `--accent` (LdS), `--success` (Community).

#### FR-019: Theme support

**Description:** Honor existing theme system; v1 ships `classic` and `dark`.
**Acceptance Criteria:**

- [ ] No new theme tokens introduced.
- [ ] All colors resolve to existing `oklch()` CSS vars in `globals.css`.
- [ ] Dark mode via existing `.dark` class strategy continues to work without per-component branching.
- [ ] `deznode`, `kabuverdianu`, `atlantic` themes "come along for free" — not explicitly tested in v1.

#### FR-020: New `<Modal>` shell

**Description:** Extract reusable headless modal primitive from current `ConfirmDialog` pattern.
**Acceptance Criteria:**

- [ ] `<Modal>` (or `<DialogShell>`) component owns: backdrop, centered card, Escape close, focus trap, `aria-modal`, `role="dialog"`.
- [ ] `ConfirmDialog` and `RestoreDialog` refactored to consume the shell (no behavior change).
- [ ] `AddWordModal` and `SuggestFixSheet` (full-screen variant) consume the shell.

#### FR-021: Empty-states for Examples & Activity

**Description:** Detail panes render explicit empty-state copy when arrays are empty in v1.
**Acceptance Criteria:**

- [ ] Examples eyebrow remains visible; body shows "No examples yet" in muted copy at 12.5px.
- [ ] Activity eyebrow remains visible; body shows "No activity yet" in muted copy at 12.5px.
- [ ] Visual rhythm of the detail pane is preserved across entries with/without data.

---

## Constraints

### Performance

- Filter + render of 3,196 entries < 50ms on mid-tier Apple Silicon (no virtualization needed at this scale).
- Search input debounce 100–150ms.
- Layout transitions 120–200ms ease (no springs).
- No new network calls — all data is provider-local / IndexedDB.

### Accessibility

- All interactive surfaces keyboard-reachable; focus ring 2px `--ring` with 2px offset.
- Add-word modal + bulk pane + bottom sheets: `role="dialog"`, `aria-modal`, focus trap, return focus to trigger on close.
- A–Z letter grid faded letters non-interactive (`disabled` + `aria-disabled`).
- Search input announces result count via `aria-live="polite"`.

### Security

- No external API calls; all dictionary data stays local.
- `UserWord` rows from add-word flow carry no PII.
- Export patches (existing) continue to omit identifying fields.

### Compatibility

- Dexie schema **NOT bumped**. `userWords` and `wordCorrections` tables remain at v4.
- Existing `?word=X&source=Y` URL shape remains supported for a transition window.
- `WordListPanel` Browse tab linking to `/dictionary?word=X` keeps working.
- No new design tokens; relies only on tokens currently in `packages/skrebe-web/src/app/globals.css`.

### Dependencies

- Reuses `@papia/text-core` (provider/registry/types).
- No new npm dependencies.
- Reuses `BottomSheet`, `ConfirmDialog` (after Modal extraction), `useIsMobile`, `AppHeader`.

---

## Out of Scope (deferred)

- IPA / pronunciation backfill for Peace Corps entries (mobile play button stays disabled).
- Activity timeline backfill — sections render empty-state in v1.
- Real Lopes da Silva data — stub provider with 0 entries.
- Server-side `/api/dictionary` route — v1 stays client-side in-memory.
- Bulk select on mobile — desktop only by design decision.
- Component-level test coverage for new dictionary components (decided in Phase 4 testing posture).
- Alternate dialect crossover audio playback — deferrable hook only if data lands.
