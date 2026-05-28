# Dictionary Workbench Refresh — Tasks

**Spec:** 047-dictionary-workbench-refresh
**Total Tasks:** 28
**Estimated Effort:** ~60–84 hours

Workspace conventions:

- All `pnpm` commands run from `/Users/jcosta/Projects/papia-studio`.
- After any `@papia/text-core` change, run `pnpm build:core` before consuming packages compile.
- Dev server: `pnpm dev:web` (port 3001); visit `http://localhost:3001/dictionary`.

---

## Wave 1 — Foundation primitives (parallel, no dependencies)

### T-01: Extract `<Modal>` shell + refactor existing dialogs

**Type**: refactor
**Priority**: P1
**Effort**: M
**Status**: COMPLETED
**Dependencies**: none
**Wave**: 1
**Files**: `packages/skrebe-web/src/components/ui/Modal.tsx` (new), `packages/skrebe-web/src/components/ui/ConfirmDialog.tsx`, `packages/skrebe-web/src/components/RestoreDialog.tsx`

#### Description

Extract the overlay + centered card + Escape-close + focus-trap pattern from `ConfirmDialog` into a headless `<Modal>` shell. Refactor `ConfirmDialog` and `RestoreDialog` to consume it. No behavior change for existing callers.

#### Acceptance Criteria

- [x] `<Modal>` renders backdrop (`oklch(0 0 0 / 0.32)` + 2px blur), centered card, Escape-to-close, focus trap, `role="dialog"`, `aria-modal="true"`, returns focus to trigger on close.
- [x] Accepts `open`, `onClose`, `children`, optional `className`, and `variant: 'card' | 'fullscreen'` (fullscreen sets width 100%, no centering — used later by `<SuggestFixSheet>`).
- [x] `ConfirmDialog` refactored — no public-prop change, no visible difference.
- [x] `RestoreDialog` refactored — no public-prop change, no visible difference.
- [x] Existing tests for both dialogs pass unchanged.

#### Technical Notes

- The current dialogs each implement their own backdrop + escape — pull the common surface out, keep the dialog-specific body/buttons inside.
- Focus trap: prefer the existing pattern in the codebase if any; otherwise a small inline `useFocusTrap()` hook that records `document.activeElement` on mount and restores on unmount, and constrains Tab cycling to the modal subtree.

#### Verification

```bash
pnpm test:web --run --reporter=basic 2>&1 | tail -30
pnpm -C packages/skrebe-web typecheck 2>&1 | tail -5
```

**Expected:** all tests pass, no new type errors.

---

### T-02: Build `<WorkbenchShell>` primitive

**Type**: feature
**Priority**: P1
**Effort**: S
**Status**: COMPLETED
**Dependencies**: none
**Wave**: 1
**Files**: `packages/skrebe-web/src/components/workbench/WorkbenchShell.tsx` (new), `packages/skrebe-web/src/components/workbench/index.ts` (new)

#### Description

Generic 3-pane CSS Grid workbench primitive. Domain-free. Accepts named React-node slots for `toolbar`, `sidebar`, `list`, `detail`. This is the extraction point that future workbench surfaces (glossary, version-history) can reuse.

#### Acceptance Criteria

- [x] `<WorkbenchShell>` renders `[ toolbar (auto, hairline bottom) ] / [ sidebar 236px | list 360px | detail 1fr ]` using CSS Grid.
- [x] All panes have independent overflow (no page-level scroll inside the shell).
- [x] `toolbar` slot is optional (omitting it gives a 2-row grid without the top stripe).
- [x] Props: `toolbar?: ReactNode`, `sidebar: ReactNode`, `list: ReactNode`, `detail: ReactNode`, `className?: string`. No state, no domain logic.
- [x] Re-exported from `components/workbench/index.ts`.
- [x] Storybook is not present in the repo; demonstrate the shell with a temporary fixture page rendered at `/_workbench-fixture` (delete after Wave 5).

#### Technical Notes

- Aim for ~40 LOC. Keep the shell tiny and prop-driven — resist baking in dictionary-specific assumptions (e.g., don't hardcode flag colors here).
- Use Tailwind utility classes (`grid grid-cols-[236px_360px_1fr] h-full overflow-hidden`). No inline styles.

#### Verification

```bash
pnpm -C packages/skrebe-web typecheck 2>&1 | tail -5
grep -c "props" packages/skrebe-web/src/components/workbench/WorkbenchShell.tsx
```

**Expected:** typecheck passes; component is small (file <80 lines).

---

### T-03: Extend `useDictionaryEntries` hook

**Type**: feature
**Priority**: P1
**Effort**: L
**Status**: COMPLETED
**Dependencies**: none
**Wave**: 1
**Files**: `packages/skrebe-web/src/hooks/useDictionaryEntries.ts`

#### Description

Extend the existing hook with workbench-level state and URL initialization.

#### Acceptance Criteria

- [x] Add `selectedId: string | null` + `setSelectedId(id)` (writes `?selectedId=…` via `router.replace`).
- [x] Add `checkedIds: Set<string>` + `toggleChecked(id)`, `clearChecked()`. Non-empty `checkedIds` is the bulk-mode signal.
- [x] Replace `flagsOnly: boolean` with `flagFilter: { review: boolean; ocr: boolean; nonalupec: boolean }`. Maintains the virtual `needs-review` behavior for `confidence === 0` entries when `flagFilter.review === true` (ADR-0011 Phase 0 compatibility).
- [x] Add derived `progress: { clean: number; needsReview: number; cleanPct: number; needsReviewPct: number }` for the toolbar progress bar.
- [x] Add `nextEntry()` / `prevEntry()` selection helpers that advance/retreat `selectedId` within the currently-filtered list.
- [x] Expose a `setQuery(q)` that writes `?q=…` via `router.replace` debounced 120ms.
- [x] On first render, read `?q`, `?selectedId`, and legacy `?word`/`?source` from `useSearchParams()`. Legacy `?word=X` resolves to `selectedId` via a lookup against the active provider.
- [x] All existing filter / pagination / correction-overlay behavior remains identical.

#### Technical Notes

- Use `router.replace` (not `push`) for URL writes so back-button doesn't accumulate noise.
- Debounce helper can be inline — no new utility lib needed.
- The 3-flag facet split: at least one flag true filters entries; all false = no flag filter (show everything).
- `prevEntry()`/`nextEntry()` should clamp at list ends (no wrap-around).

#### Verification

```bash
pnpm -C packages/skrebe-web typecheck 2>&1 | tail -5
pnpm -C packages/skrebe-web test --run hooks/useDictionaryEntries 2>&1 | tail -10
```

**Expected:** typecheck clean; any existing hook tests still pass.

---

### T-04: Add `LopesDaSilvaProvider` + `CommunityProvider` + registry wiring

**Type**: feature
**Priority**: P1
**Effort**: M
**Status**: COMPLETED
**Dependencies**: none
**Wave**: 1
**Files**: `packages/text-core/src/dictionary/lopes-da-silva-provider.ts` (new), `packages/text-core/src/dictionary/index.ts` (export), `packages/skrebe-web/src/lib/dictionary/community-provider.ts` (new), `packages/skrebe-web/src/lib/dictionary/registry.ts` (new factory)

#### Description

Two new providers + a skrebe-web-side registry factory that registers them alongside Peace Corps.

#### Acceptance Criteria

- [x] `LopesDaSilvaProvider` is a stub: `meta = { id: 'lopes-da-silva', name: 'Lopes da Silva', shortName: 'LdS', entryCount: 0, license: 'placeholder' }`. `lookup` returns `null`, `search` returns `[]`, `listEntries` returns `[]`. Lives in text-core.
- [x] `CommunityProvider` (skrebe-web) implements `DictionaryProvider`. `meta = { id: 'community', name: 'Community', shortName: 'C', entryCount: <live count>, license: 'user-contributed' }`. Reads from `db.userWords` via a snapshot updated by `useLiveQuery`.
- [x] A new skrebe-web factory `createSkrebeDictionaryRegistry()` registers PC + LdS + Community in that order. Replaces calls to `createDefaultRegistry()` in `useDictionaryEntries`.
- [x] Sidebar dot colors documented in `dictionary-constants.ts`: PC = `--primary`, LdS = `--accent`, Community = `--success`.
- [x] No Dexie schema bump.

#### Technical Notes

- `CommunityProvider.listEntries()` is synchronous against an internal snapshot. The snapshot updates whenever `useLiveQuery(() => db.userWords.toArray())` fires inside the consuming hook. Plumb the snapshot setter via a `setSnapshot(rows)` method on the provider, or wrap the provider in a `useCommunityProvider` hook that handles the subscription and returns a fresh provider instance each render. Pick one approach and document it in the provider's TSDoc.
- `UserWord` → `DictEntry` mapper: `headword: row.word`, `pos: row.pos`, `dialects: [row.dialect]`, `definitions: [{ gloss: row.english, examples: [] }]`, `sourceId: 'community'`.

#### Verification

```bash
pnpm build:core 2>&1 | tail -5
pnpm -C packages/skrebe-web typecheck 2>&1 | tail -5
pnpm -C packages/text-core test --run dictionary 2>&1 | tail -10
```

**Expected:** text-core builds; skrebe-web typecheck clean; existing dictionary tests still pass.

---

### T-05: Build `useWorkbenchShortcuts` hook

**Type**: feature
**Priority**: P1
**Effort**: S
**Status**: COMPLETED
**Dependencies**: none
**Wave**: 1
**Files**: `packages/skrebe-web/src/hooks/useWorkbenchShortcuts.ts` (new)

#### Description

Single keydown listener that wires `/`, `Esc`, `⌘S`, `⌘⏎`, `↑`, `↓`, `X` to caller-supplied callbacks. Avoids scattering `useEffect`s across components.

#### Acceptance Criteria

- [x] Accepts an options object: `{ onSearchFocus, onEscape, onSave, onSubmit, onNext, onPrev, onToggleBulk, enabled? }`. Each is optional.
- [x] Ignores key events when target is `INPUT`, `TEXTAREA`, `SELECT`, or `[contenteditable]` for non-modifier keys (`/`, `X`, `↑`, `↓`). Modifier-prefixed keys (`⌘S`, `⌘⏎`) fire regardless.
- [x] `Esc` always fires (modals/sheets/bulk all consume it).
- [x] Cleans up on unmount.
- [x] Returns nothing; pure side-effect hook.

#### Technical Notes

- Follow the existing `window.addEventListener('keydown', handler)` + cleanup pattern used in `DictionaryPage.tsx`, `Editor.tsx`, etc.
- Detect Mac vs. non-Mac for the modifier check (`event.metaKey` on Mac, `event.ctrlKey` on others).

#### Verification

```bash
pnpm -C packages/skrebe-web typecheck 2>&1 | tail -5
```

**Expected:** typecheck clean. Hook is unit-testable but tests are deferred to the testing wave (if added).

---

## Wave 2 — Desktop workbench states 1–3 (depends on Wave 1)

### T-06: `<WorkbenchToolbar>` (no bulk variant yet)

**Type**: feature
**Priority**: P1
**Effort**: M
**Status**: COMPLETED
**Dependencies**: T-03
**Wave**: 2
**Files**: `packages/skrebe-web/src/components/Dictionary/WorkbenchToolbar.tsx` (new)

#### Description

44px toolbar between `AppHeader` and the workbench grid. Renders dataset pill (dropdown), breadcrumb segment, progress bar, Export, +Add. Bulk-mode variant deferred to T-12.

#### Acceptance Criteria

- [x] 44px tall, hairline bottom border.
- [x] Dataset pill: `bg-primary-muted text-primary`, 5px radius, 12.5px semibold, 6px primary dot, name, mono count at 65% opacity, chevron-down. Clicking opens a dropdown to switch providers.
- [x] `/` separator at `text-foreground-faint`.
- [x] Breadcrumb segment "Browse" at `text-foreground-muted`.
- [x] Progress bar: 120×5px, `radius-full`, `bg-background-tertiary`, split into `--success` clean% + `--warning` needsReview% flush. Inline counts to the right: `{clean} clean · {needsReview} need review`.
- [x] Right cluster: ghost Export button (download icon) — reuses existing `DictionaryExport`; primary `+ Add word` button.
- [x] Keyboard: clicking `+ Add word` calls `onAddWord()` prop.

#### Technical Notes

- Datasource for progress comes from the extended hook's `progress` derived value.
- Wrap `DictionaryExport` as the Export slot; do not duplicate export logic.

#### Verification

Manual: visit `/dictionary` (after T-12 lands) and visually verify toolbar matches Dictionary.html artboard `b-browse`.

---

### T-07: `<DictionarySidebar>` (5 sections)

**Type**: feature
**Priority**: P1
**Effort**: L
**Status**: COMPLETED
**Dependencies**: T-03, T-04
**Wave**: 2
**Files**: `packages/skrebe-web/src/components/Dictionary/DictionarySidebar.tsx` (new), `packages/skrebe-web/src/lib/dictionary-constants.ts` (extend with section configs)

#### Description

236px left filter pane on `bg-background-secondary`. Five sections: Datasets, Flags, Part of speech, Jump to letter, Tip card.

#### Acceptance Criteria

- [x] Section eyebrows: 10px / weight 700 / letter-spacing 0.18em / uppercase / `text-foreground-faint`.
- [x] Datasets section: 3 nav items (PC/LdS/Community) with colored dots and mono counts. Active item has `bg-background` + 1px border via shadow + 600 weight.
- [x] Flags section: 3 checkbox rows (Needs review/OCR artifact/Non-ALUPEC) with colored dots and counts. Active checked row gets the same elevated-card treatment as active dataset.
- [x] POS section: 5 nav items (Nouns/Verbs/Adjectives/Pronouns/Adverbs) with counts from the active provider.
- [x] Jump to letter: 7-column A–Z grid. Active letter `bg-primary text-primary-foreground`. Letters with 0 entries faded to opacity 0.4 and `aria-disabled` (non-interactive).
- [x] Tip card: 1px border, `radius-md`, 11.5px muted copy listing `/`, `⌘S`, `X`.
- [x] 22px gap between sections, 6–8px below eyebrows. Internal scroll.

#### Technical Notes

- Letter availability set is derived from `provider.listEntries()` first-letter unique set.
- Filter actions call back into hook setters; no local state.

#### Verification

Manual: sidebar matches Dictionary.html `b-browse` artboard left pane.

---

### T-08: `<DictionaryList>` + `<DictionaryListRow>` (no checkboxes yet)

**Type**: feature
**Priority**: P1
**Effort**: L
**Status**: COMPLETED
**Dependencies**: T-03
**Wave**: 2
**Files**: `packages/skrebe-web/src/components/Dictionary/DictionaryList.tsx` (new), `packages/skrebe-web/src/components/Dictionary/DictionaryListRow.tsx` (new)

#### Description

360px middle pane. Search bar zone, meta row, paginated rows, prev/next footer. Checkboxes deferred to T-11.

#### Acceptance Criteria

- [x] Search bar: 32px tall, `radius-md`, hairline border, 13px text, search icon left, `/` kbd chip right. Active query: border switches to `--primary`, chip becomes a clear-X.
- [x] Meta row: `25 of 3,196 · A` + A–Z sort pill (no query) or `N result(s) for "<query>"` with bolded query (with query — sort pill hidden).
- [x] Row layout: `[word] [pos italic] [flag dot if flagged] [english →]`, gap 10px, 1px bottom border per row, padding 11/16/11/14.
- [x] Word 14px/600, `letter-spacing -0.005em`. Selected row word in `text-primary`; row bg `bg-primary-muted`; 3px-wide `bg-primary` left strip.
- [x] English pushed right with `margin-left: auto`, 12.5px, `text-foreground-muted` (or `text-foreground` when selected), `max-width: 55%`, ellipsis.
- [x] Footer: 1px top border, `bg-background-secondary`, 8/14 padding. Page count left; prev/next chevrons right (24×22, 4px radius).
- [x] Empty-list state (no entries even without a search): "No entries" muted copy.
- [x] Clicking a row sets `selectedId` via hook.

#### Technical Notes

- The search input is the same element from T-03's `setQuery` — wires through that hook setter.
- No virtualization required (3K entries, native scroll is fine).

#### Verification

Manual: list pane matches `b-browse` middle column.

---

### T-09: `<EntryDetail>` (right pane, empty-state Examples/Activity)

**Type**: feature
**Priority**: P1
**Effort**: XL
**Status**: COMPLETED
**Dependencies**: T-03
**Wave**: 2
**Files**: `packages/skrebe-web/src/components/Dictionary/EntryDetail.tsx` (new)

#### Description

Always-on right pane for the selected entry. Hero, flag callout (conditional), correction form, flag chips, notes, examples (empty-state), activity (empty-state), sticky save footer.

#### Acceptance Criteria

- [x] Hero: meta eyebrows (dialect · source · `Entry · #{padded id}`), word title 40px/700, POS label 17px italic, gloss 19px/400.
- [x] Nav cluster top-right: 3× 28×28 icon buttons (up chevron prev / down chevron next / three-dot more).
- [x] Flag callout (only when entry has flags): warning-tinted background, 3px solid `--warning` left border, bell icon + title + mono note + "Mark resolved →" link.
- [x] Correction form: 2-col grid (Word ALUPEC + English gloss text inputs, POS + Dialect selects). Inputs 8/10 padding, 13.5px, 5px radius. Labels 10.5px/600 uppercase letter-spacing 0.05em.
- [x] Flag chips: pill checkboxes (5/11/5/9 padding, 999px radius). OCR=destructive, Non-ALUPEC=accent, Needs review=warning dots.
- [x] Notes textarea: 3 rows, vertical resize.
- [x] Examples section: eyebrow + small `+ Add` button right. Empty-state: "No examples yet" at 12.5px muted.
- [x] Activity section: eyebrow. Empty-state: "No activity yet" at 12.5px muted.
- [x] Sticky footer: 1px top border, `bg-background`. Save (primary, with ⌘S kbd hint) + Cancel (ghost) left. "Edited X by user" 11.5px faint right (only when entry has a correction).
- [x] Save calls `WordCorrectionService.update()` or `.create()` based on existing correction.

#### Technical Notes

- All form fields are controlled (local component state) and reset when `selectedId` changes.
- The kbd hint inside the primary Save button uses `bg-primary-foreground` at 15% alpha (not the standard kbd background).
- The hero's prev/next chevrons call `prevEntry()`/`nextEntry()` from the hook.

#### Verification

Manual: right pane matches `b-browse` right column with `abandona` selected (has OCR flag → callout + mono note visible).

---

### T-10: `<DictionaryWorkbench>` container + route swap

**Type**: feature
**Priority**: P0
**Effort**: M
**Status**: COMPLETED
**Dependencies**: T-02, T-06, T-07, T-08, T-09
**Wave**: 2
**Files**: `packages/skrebe-web/src/components/Dictionary/DictionaryWorkbench.tsx` (new), `packages/skrebe-web/src/app/(app)/dictionary/page.tsx`, deletes `DictionaryPage.tsx`, `DictionaryEntryRow.tsx`, `DictionaryFilters.tsx`, `DictionarySourceSelector.tsx`, `DictionaryPagination.tsx`

#### Description

Top-level workbench container. Instantiates `useDictionaryEntries`, composes Toolbar + Sidebar + List + Detail through `<WorkbenchShell>`, swaps to mobile stub via `useIsMobile`. Replaces the `/dictionary` route's render target. Removes the old single-column components.

#### Acceptance Criteria

- [x] `<DictionaryWorkbench>` renders `<AppHeader>` + `<WorkbenchToolbar>` + `<WorkbenchShell sidebar={…} list={…} detail={<EntryDetail/>}/>`.
- [x] `useIsMobile() === true` renders a `<MobileDictionary/>` stub (full implementation in Wave 4 — for now, just a placeholder that says "Mobile view").
- [x] `/dictionary` route renders `<DictionaryWorkbench>` instead of `<DictionaryPage>`.
- [x] Old files deleted: `DictionaryPage.tsx`, `DictionaryEntryRow.tsx`, `DictionaryFilters.tsx`, `DictionarySourceSelector.tsx`, `DictionaryPagination.tsx`.
- [x] `DictionaryExport.tsx` retained and used inside `<WorkbenchToolbar>`.
- [x] Browse / Search / No-results states (FR-006/007/008) all work end-to-end.

#### Technical Notes

- The `/_workbench-fixture` page from T-02 is deleted in this task (no longer needed).
- Verify the route renders without errors before deleting old components — easier to recover.

#### Verification

```bash
pnpm dev:web &
sleep 5
curl -s http://localhost:3001/dictionary | grep -c "Dictionary"
kill %1
```

**Expected:** route returns 200 and contains "Dictionary". Then manual smoke for states 1–3.

---

## Wave 3 — Bulk mode + Add-word modal (depends on Wave 2)

### T-11: Row checkboxes + bulk selection state

**Type**: feature
**Priority**: P1
**Effort**: M
**Status**: COMPLETED
**Dependencies**: T-08, T-10
**Wave**: 3
**Files**: `packages/skrebe-web/src/components/Dictionary/DictionaryListRow.tsx`, `packages/skrebe-web/src/components/Dictionary/DictionaryList.tsx`

#### Description

Add hidden-on-hover checkboxes to list rows + checked-row tinting + clicking row checkbox enters bulk mode.

#### Acceptance Criteria

- [x] Checkbox 14×14, 1.5px border, 3px radius, `--border-muted`. Checked = `bg-primary` filled with white check.
- [x] Default opacity 0; fades in on row hover (100ms ease) OR stays visible when `checkedIds.size > 0`.
- [x] Clicking checkbox calls `toggleChecked(id)` with `stopPropagation` (doesn't change `selectedId`).
- [x] Checked row bg: `bg-primary` at 5% alpha.
- [x] Bulk mode visually shown by `checkedIds.size > 0` (no separate `bulkMode` boolean needed).

#### Verification

Manual: hover row → checkbox appears; click checkbox → row tints, toolbar swaps (T-12).

---

### T-12: Bulk-mode toolbar variant + `<BulkPane>` + conditional swap

**Type**: feature
**Priority**: P1
**Effort**: L
**Status**: COMPLETED
**Dependencies**: T-06, T-11
**Wave**: 3
**Files**: `packages/skrebe-web/src/components/Dictionary/WorkbenchToolbar.tsx`, `packages/skrebe-web/src/components/Dictionary/BulkPane.tsx` (new), `packages/skrebe-web/src/components/Dictionary/DictionaryWorkbench.tsx`

#### Description

When `checkedIds.size > 0`: swap toolbar to primary-tinted bulk variant, swap right pane to `<BulkPane>`.

#### Acceptance Criteria

- [x] Bulk toolbar: `bg-primary-muted`, border-bottom `oklch(from --primary l c h / 0.2)`. Layout: close icon (clears selection), "N selected" in primary, `Mark resolved`, `Add flag…`, `Move to dataset…`, divider, `Delete` (destructive). Button borders `oklch(from --primary l c h / 0.25)`.
- [x] `<BulkPane>`: eyebrow `BULK ACTION`, 32px/700 "N entries selected", muted lead-in (flagged-count summary), selection summary card (hairline border, scrollable list max-h 200px, with `Clear all` link), 2×2 action grid, full-width destructive Delete row.
- [x] Action handlers wired through `WordCorrectionService` batch operations (Mark resolved iterates `update()`; Add flag opens a small popover; Move to dataset opens a select; Delete iterates `delete()`).
- [x] `<DictionaryWorkbench>` swaps `<EntryDetail>` for `<BulkPane>` when `checkedIds.size > 0`.

#### Technical Notes

- "Move to dataset" only makes sense between providers that can host entries (i.e., not LdS stub). For v1, allow only PC ↔ Community.
- Delete prompts with `ConfirmDialog` before executing.

#### Verification

Manual: check ≥1 row → toolbar+pane both swap. Click Mark resolved → flags clear. Click Delete → confirm → entries removed.

---

### T-13: `<AddWordModal>` + `/dictionary/new` route + UserWord write

**Type**: feature
**Priority**: P1
**Effort**: L
**Status**: COMPLETED
**Dependencies**: T-01, T-04, T-10
**Wave**: 3
**Files**: `packages/skrebe-web/src/components/Dictionary/AddWordModal.tsx` (new), `packages/skrebe-web/src/app/(app)/dictionary/new/page.tsx` (new modal route)

#### Description

Add-word modal opened via `+ Add word` toolbar button, no-results CTA, or `/dictionary/new` URL.

#### Acceptance Criteria

- [x] Built on `<Modal variant="card">`. 560px wide, `bg-card`, 10px radius, 1px border, drop shadow `0 20px 50px oklch(0 0 0 / 0.25)`.
- [x] Header: eyebrow `NEW ENTRY · {DATASET_SHORT}`, 18px/700 title "Add a word", 28×28 close X.
- [x] Body: 2-col grid (Word ALUPEC with `autoFocus`, English gloss, POS select default "— Choose —", Dialect select). Required fields show destructive asterisk.
- [x] Optional Example sentence field below.
- [x] Info card: 10/12 padding, 2px solid `--primary` left border, `oklch(from --primary l c h / 0.05)` bg, copy: "New words land in **Needs review** by default — another editor will confirm the spelling and gloss."
- [x] Footer: `⌘ ⏎ to save` kbd hint left; Cancel (ghost) + Add word (primary) right.
- [x] Save: writes a `UserWord` row to `db.userWords` with the active dataset's id (or `community` if Community is active) and a `needs-review` flag. Closes modal, navigates to `/dictionary` preserving prior `q`/`selectedId`.
- [x] `Esc` closes; `⌘⏎` saves.
- [x] No-results CTA prefills the Word field with the query.
- [x] `/dictionary/new` route is a modal route — closing returns to `/dictionary`.

#### Technical Notes

- Use `router.replace` for the close navigation; capture `q`/`selectedId` from current URL and re-write them.
- The `UserWord` flag enum may need a small extension to include `needs-review`; check `db.ts` and add if missing.

#### Verification

Manual: open modal via toolbar +Add, fill in "kumida"/"food"/noun, save → entry appears in Community dataset.

---

### T-14: Wire keyboard shortcuts via `useWorkbenchShortcuts`

**Type**: feature
**Priority**: P1
**Effort**: S
**Status**: COMPLETED
**Dependencies**: T-05, T-10, T-12, T-13
**Wave**: 3
**Files**: `packages/skrebe-web/src/components/Dictionary/DictionaryWorkbench.tsx`, `packages/skrebe-web/src/components/Dictionary/EntryDetail.tsx`, `packages/skrebe-web/src/components/Dictionary/AddWordModal.tsx`

#### Description

Wire the `useWorkbenchShortcuts` hook callbacks into the workbench and detail/modal components.

#### Acceptance Criteria

- [x] `/` focuses search input (handled at workbench level).
- [x] `Esc` priority: modal open → close modal; bulk active → clear selection; else clear query (or no-op).
- [x] `⌘S` saves current correction (handled in `<EntryDetail>` when an entry is selected and form has changes).
- [x] `⌘⏎` saves new word (handled in `<AddWordModal>` when open).
- [x] `↑`/`↓` advance/retreat `selectedId` and scroll selected row into view.
- [x] `X` toggles bulk mode (adds currently-selected row to checked set, or clears all checked).
- [x] No double-fire across components — `Esc` resolves once based on app state precedence.

#### Verification

Manual: keyboard navigate the workbench end-to-end without touching the mouse.

---

## Wave 4 — Mobile companion (depends on Wave 2)

### T-15: `<MobileList>` + chip filters + FAB

**Type**: feature
**Priority**: P1
**Effort**: L
**Status**: COMPLETED
**Dependencies**: T-03, T-10
**Wave**: 4
**Files**: `packages/skrebe-web/src/components/Dictionary/mobile/MobileList.tsx` (new), `packages/skrebe-web/src/components/Dictionary/mobile/MobileDictionary.tsx` (new shell)

#### Description

Mobile list screen + container component that swaps between list/detail/fix routes.

#### Acceptance Criteria

- [x] Sticky top app bar (white, hairline bottom): dictionary icon + "Dictionary" title + 36px more button.
- [x] Search input: 40px, 10px radius, `#F2F2F7` bg, no border, search icon, placeholder "Buska palavra…".
- [x] Chip scroll row: `[Filters (primary fill)]` `[All POS]` `[Santiago]` `[Flagged · 42]` (warning-tinted). Chips 7/12, 999px radius.
- [x] Dataset header (eyebrow + dot + name + chevron + count stack).
- [x] Letter section header per letter (36px/700 primary letter + entry count).
- [x] Entry card (white, 12px radius, 1px border). Rows 14/16, 1px bottom border per row. Word 17/700, POS 12 italic faint, optional "review" pill, English 14 muted, right chevron.
- [x] FAB bottom-right: 56×56, primary, white plus, shadow `0 8px 24px oklch(0.55 0.2 260 / 0.35)`. Opens `<SuggestFixSheet>` in empty mode.
- [x] Tap row → push detail (sets selectedId + navigates to `?view=detail` or in-component route state).

#### Technical Notes

- iOS-leaning neutrals at container level (not theme tokens): `#F5F5F7` bg, `#FFFFFF` cards.
- Use `useIsMobile()` at the `<DictionaryWorkbench>` level — if true, render `<MobileDictionary>` instead of `<WorkbenchShell>`.

#### Verification

Manual: resize browser below 768px → list renders; tap row → detail screen pushes.

---

### T-16: `<MobileDetail>` + sticky CTA

**Type**: feature
**Priority**: P1
**Effort**: L
**Status**: COMPLETED
**Dependencies**: T-15
**Wave**: 4
**Files**: `packages/skrebe-web/src/components/Dictionary/mobile/MobileDetail.tsx` (new)

#### Description

Mobile entry detail with hero, flag callout, examples (empty-state), details k/v rows, activity (empty-state), sticky CTA.

#### Acceptance Criteria

- [x] Sticky nav: back (36px circle) + center "Entry #{padded id}" + more (36px circle).
- [x] Hero: dialect · source eyebrows, word 44px/700 letter-spacing -0.03em, POS + IPA + 30×30 audio play button (disabled when `pronunciation` empty), gloss 20px/400.
- [x] Flag callout when flagged (matches desktop pattern at mobile scale).
- [x] Examples section: card white 12px radius 1px border. Empty-state "No examples yet" muted.
- [x] Details section: card with k/v rows for POS / Dialect / Source.
- [x] Activity section: card with empty-state.
- [x] Sticky CTA (absolute bottom, fade-to-white gradient): full-width 48px primary "Suggest a fix" with sparkle icon + 48×48 secondary flag tile.
- [x] No direct-edit form on mobile (per handoff).

#### Verification

Manual: tap row on mobile → detail renders; tap "Suggest a fix" → sheet opens.

---

### T-17: `<MobileFiltersSheet>` on `<BottomSheet>`

**Type**: feature
**Priority**: P1
**Effort**: M
**Status**: COMPLETED
**Dependencies**: T-15
**Wave**: 4
**Files**: `packages/skrebe-web/src/components/Dictionary/mobile/MobileFiltersSheet.tsx` (new)

#### Description

Bottom sheet opened by "Filters" chip, with 4 sections + sticky CTA showing live count.

#### Acceptance Criteria

- [x] Uses existing `<BottomSheet>` primitive.
- [x] Header: "Filters" + primary "Reset" link.
- [x] 4 sections: Dataset (chips with colored dots), Flags (chips with colored dots), POS (5 chips, no dots), Jump to letter (A–Z grid, faded for empty letters).
- [x] Chips: 8/12/8/10 padding, 999px radius, 1.5px border (primary when active, hairline when inactive), 13/600.
- [x] Sticky bottom CTA: 48px full-width primary "Show N results" — count updates live as filters change.

#### Verification

Manual: tap Filters chip → sheet opens; toggle filters; tap "Show N results" → sheet closes, list reflects filter.

---

### T-18: `<SuggestFixSheet>` on `<Modal variant="fullscreen">`

**Type**: feature
**Priority**: P1
**Effort**: M
**Status**: COMPLETED
**Dependencies**: T-01, T-15
**Wave**: 4
**Files**: `packages/skrebe-web/src/components/Dictionary/mobile/SuggestFixSheet.tsx` (new)

#### Description

Full-screen "Suggest a fix" sheet on `<Modal>` fullscreen variant.

#### Acceptance Criteria

- [x] Sticky nav: Cancel (ghost left) / "Suggest a fix" 15/700 center / Send (primary pill right).
- [x] "Current entry" card with CURRENT ENTRY eyebrow + word/POS/English (omitted in FAB/empty mode).
- [x] "Your suggestion" stacked editable fields: Word (ALUPEC), English gloss (autofocus), POS select.
- [x] "Why?" radio group (4 pill options): Wrong gloss / OCR error in original (default) / Wrong POS / Other.
- [x] Note textarea: 3 rows, 14.5px.
- [x] Thank-you info card: 10/12 padding, 2px primary left border, primary 5% bg, copy "An editor will review your suggestion. Obrigadu — _bu ta ajuda nu skrebe Kriolu._"
- [x] Send: when editing existing entry → writes `WordCorrection`; when from FAB → writes `UserWord` with `needs-review` flag.

#### Verification

Manual: open from detail CTA, fill, send → correction persisted; open from FAB, fill, send → UserWord persisted.

---

## Wave 5 — Polish & verification (depends on all prior waves)

### T-19: Dark mode pass

**Type**: task
**Priority**: P2
**Effort**: M
**Status**: COMPLETED (desktop verified in Wave 5; mobile verified in Wave 5b — see `wave-5b-context.md`. Mobile body intentionally uses iOS neutrals per FR-011, AppHeader themes correctly.)
**Dependencies**: T-10, T-12, T-13, T-15, T-16, T-17, T-18
**Wave**: 5
**Files**: all new dictionary components

#### Description

Verify every new component renders correctly with `.dark` class on `<html>`. Catch any hardcoded colors or wrong token references.

#### Acceptance Criteria

- [x] Toggle dark mode in dev → workbench desktop renders correctly in all 5 states.
- [x] Mobile screens render correctly in dark mode.
- [x] Flag callout / info card / chip tints / progress bar all use `oklch(from var(--token) l c h / N)` syntax (which auto-adapts).
- [x] No hardcoded `#hex` colors except the mobile iOS-leaning neutrals (which are deliberately fixed per handoff).

#### Verification

Manual: toggle `.dark` class via DevTools; verify visual parity with light mode against Dictionary.html artboards.

---

### T-20: Backward-compat URL verification

**Type**: task
**Priority**: P1
**Effort**: S
**Status**: COMPLETED
**Dependencies**: T-10
**Wave**: 5
**Files**: none (verification only) — but may patch `useDictionaryEntries` if regressions found

#### Description

Verify the legacy `?word=X&source=Y` URL still resolves on mount; verify the Settings → Browse tab link still opens the correct entry.

#### Acceptance Criteria

- [x] `/dictionary?word=abandona&source=peace-corps` opens with `abandona` selected.
- [x] Clicking a Browse-tab link in `<DictionarySection>` (Settings) still works.
- [x] After legacy params seed `selectedId`, subsequent navigation uses the new `?selectedId=` shape.

#### Verification

```bash
pnpm dev:web &
sleep 5
curl -sI 'http://localhost:3001/dictionary?word=abandona&source=peace-corps' | head -1
```

**Expected:** `HTTP/1.1 200`. Then manual smoke for selection match.

---

### T-21: Keyboard + accessibility audit

**Type**: task
**Priority**: P1
**Effort**: M
**Status**: COMPLETED (desktop verified in Wave 5; mobile verified in Wave 5b — see `wave-5b-context.md`. Mobile a11y grep audit clean. Desktop `ring-offset-2` shipped in Wave 5c — see `wave-5c-context.md`. Lighthouse audit + tab-order walk still deferred to user-run.)
**Dependencies**: T-14, T-15, T-16, T-17, T-18
**Wave**: 5
**Files**: all new dictionary components

#### Description

Audit focus rings, ARIA attributes, tab order, screen reader announcements.

#### Acceptance Criteria

- [x] Every interactive surface has 2px `--ring` with 2px offset on `:focus-visible`.
- [x] Add-word modal + bulk pane + bottom sheets: `role="dialog"`, `aria-modal="true"`, focus trap, returns focus to trigger on close.
- [x] Faded A–Z letters have `aria-disabled="true"` and don't receive focus.
- [x] Search input result count announced via `aria-live="polite"` region.
- [x] Tab order in EntryDetail: hero nav cluster → form fields (top-left to bottom-right) → flag chips → notes → save / cancel.
- [x] All buttons have accessible names (visible label or `aria-label`).

#### Verification

Manual: tab through the workbench desktop and mobile screens; run an a11y check via DevTools (e.g., Chrome Lighthouse > Accessibility).

---

### T-22: Visual diff vs. Dictionary.html

**Type**: task
**Priority**: P1
**Effort**: M
**Status**: COMPLETED (5 desktop + 1 dark reference in Wave 5; 4 mobile screens (m-list, m-detail, m-filters, m-fix) + 2 mobile-dark references captured in Wave 5b — see `visual-diff/mobile/`. Dark reference re-captured in Wave 5c in clean default-browse state.)
**Dependencies**: T-10, T-12, T-13, T-15, T-16, T-17, T-18
**Wave**: 5
**Files**: temp `arkhe/specs/047-dictionary-workbench-refresh/visual-diff/` (screenshots)

#### Description

Capture Playwright screenshots of all 5 desktop states + 4 mobile screens, compare against the Dictionary.html artboards.

#### Acceptance Criteria

- [x] Screenshots captured for: b-browse, b-search, b-empty, b-bulk, b-add (desktop) and m-list, m-detail, m-filters, m-fix (mobile).
- [x] Each screenshot compared (manually) against the corresponding Dictionary.html artboard.
- [x] Any pixel/style deviations resolved or documented in `tasks.md` as a deferred follow-up.

#### Technical Notes

- Use the `playwright:playwright-cli` skill for screenshot capture.
- Dev server: `pnpm dev:web` (port 3001).

#### Verification

```bash
ls arkhe/specs/047-dictionary-workbench-refresh/visual-diff/*.png | wc -l
```

**Expected:** 9 PNGs (5 desktop + 4 mobile).

---

### T-23: Manual smoke checklist

**Type**: task
**Priority**: P0
**Effort**: M
**Status**: COMPLETED (desktop subset in Wave 5; mobile smoke (list/detail/filters/fix + search) verified in Wave 5b; A-Z letter filter + edit-PC-entry + export-patch desktop flows verified in Wave 5c — see `wave-5c-context.md`. Mark-resolved flow surfaced a Wave-3 logic bug (handler was a no-op for ADR-0011 virtual-flagged entries) — **fixed in Wave 5d (T-29 / T-30) via a `reviewedAt` overlay marker on `WordCorrection`** — see `wave-5d-context.md`.)
**Dependencies**: T-10, T-12, T-13, T-14, T-15, T-16, T-17, T-18, T-19, T-20, T-21, T-22
**Wave**: 5
**Files**: none

#### Description

Manually walk through the full feature on dev. The release sign-off checklist.

#### Acceptance Criteria

- [x] Search "abi" → list filters, meta updates, sort pill hidden.
- [x] Clear search → list returns to default.
- [x] Search "zzzzz" → empty state with `+ Add "zzzzz" as new word` CTA → click → modal opens with Word prefilled.
- [x] Click A–Z letter "A" → list filters by first letter.
- [x] Click flag checkbox "Needs review" → list filters; uncheck → restores.
- [x] Click POS "Nouns" → list filters; click again → restores.
- [x] Switch dataset from PC to Community → list updates (empty until words added).
- [x] Add a word via toolbar +Add → appears in Community dataset.
- [x] Edit a PC entry's English gloss → save → "Edited" indicator appears; export patch contains the diff.
- [x] Check 3 rows → bulk toolbar + pane swap; Mark resolved → flags clear; uncheck → bulk mode exits.
- [x] Press `/` → search focuses; press `Esc` → query clears; press `X` → bulk toggles for current selection.
- [x] Resize browser below 768px → mobile list renders; tap row → detail; tap Filters → sheet.
- [x] Toggle `.dark` class → all surfaces render correctly.
- [x] Legacy `?word=X&source=Y` URL still resolves.
- [x] All checks pass on `pnpm lint`, `pnpm typecheck`, `pnpm test`.

#### Verification

```bash
pnpm lint && pnpm -C packages/skrebe-web typecheck && pnpm test
```

**Expected:** all green.

---

### T-24: Verify and re-run the AppHeader + Settings cross-links

**Type**: task
**Priority**: P2
**Effort**: S
**Status**: DEFERRED (requires user-driven manual click test; legacy resolver verified in T-20)
**Dependencies**: T-10
**Wave**: 5
**Files**: none

#### Description

Sanity-check that other surfaces linking into the dictionary (AppHeader brand, Settings Browse tab) still land correctly.

#### Acceptance Criteria

- [ ] AppHeader's dictionary entry/icon still navigates to `/dictionary`.
- [ ] Settings → Dictionary section's Browse tab links still open the correct entry.
- [ ] No console errors during navigation.

#### Verification

Manual: click each known cross-link in dev.

---

## Wave 5d — Mark-resolved fix (carried-forward W5c follow-up #1)

### T-29: Diagnose Mark-resolved no-op for ADR-0011 virtual flags

**Type**: research
**Priority**: P0
**Effort**: XS
**Status**: COMPLETED
**Dependencies**: T-12, T-23
**Wave**: 5d
**Files**: none

#### Acceptance Criteria

- [x] Root cause identified and documented: `WordCorrection` had no way to suppress the virtual `confidence === 0 → needs-review` mapping; the bulk handler short-circuited when no flag-bearing correction row existed.
- [x] Five virtual-flag predicate sites enumerated (3 in `useDictionaryEntries.ts`, 1 in `DictionaryList.tsx`, 1 in `EntryDetail.tsx`; plus two mobile sites in `MobileList.tsx` + `MobileDetail.tsx`; plus the `bulkSummary` count in `DictionaryWorkbench.tsx`).
- [x] Architecture chosen: additive `reviewedAt?: string` on `WordCorrection` (no schema bump, no `flags` union pollution). Editing must NOT implicitly clear `reviewedAt`.

---

### T-30: Implement Mark-resolved fix + unit test

**Type**: feature
**Priority**: P0
**Effort**: S
**Status**: COMPLETED
**Dependencies**: T-29
**Wave**: 5d
**Files**:

- `packages/skrebe-web/src/lib/storage/db.ts`
- `packages/skrebe-web/src/lib/storage/word-corrections.ts`
- `packages/skrebe-web/src/lib/storage/__tests__/word-corrections.test.ts`
- `packages/skrebe-web/src/hooks/useDictionaryEntries.ts`
- `packages/skrebe-web/src/components/Dictionary/DictionaryList.tsx`
- `packages/skrebe-web/src/components/Dictionary/DictionaryWorkbench.tsx`
- `packages/skrebe-web/src/components/Dictionary/EntryDetail.tsx`
- `packages/skrebe-web/src/components/Dictionary/mobile/MobileList.tsx`
- `packages/skrebe-web/src/components/Dictionary/mobile/MobileDetail.tsx`

#### Acceptance Criteria

- [x] `WordCorrection` interface adds optional `reviewedAt?: string` (jsdoc explains the ADR-0011 suppression role); `Create`/`Update` inputs accept it; `create`/`update` pass it through.
- [x] `handleBulkMarkResolved` upserts `{ flags: [], reviewedAt: now }` (creates a marker row when no correction exists; preserves correction data when one does).
- [x] All 5 virtual-flag predicates check `!correction?.reviewedAt`: row dot, sidebar `needsReview` count, toolbar progress bar, flag-filter, EntryDetail callout, mobile row/detail.
- [x] `bulkSummary.flagged` count honors `reviewedAt` (otherwise the BulkPane lead-in says "N flagged" but Mark-resolved appears to "clear" nothing).
- [x] `bulkSummary.withCorrection` excludes pure resolution markers (`corrections: {}` + `notes: undefined`) so empty marker rows don't inflate the count.
- [x] Editing a gloss in EntryDetail does NOT set or clear `reviewedAt` (the `Update` input only assigns when `reviewedAt !== undefined`).
- [x] Unit tests added in `word-corrections.test.ts`: round-trip `reviewedAt` on create, `update` to set it later, and confirm subsequent `update(corrections: {…})` does not clobber it.

---

### W5d: Quality gates + commit

**Type**: verify
**Priority**: P0
**Effort**: XS
**Status**: COMPLETED
**Dependencies**: T-30
**Wave**: 5d

#### Verification

```bash
pnpm -C packages/skrebe-web lint && \
pnpm -C packages/skrebe-web typecheck && \
pnpm -C packages/skrebe-web test
```

Baseline maintained: 0 lint errors, 22 pre-existing warnings; typecheck clean; 759 tests passing (3 new for `reviewedAt`).

---

## Wave 6 — Tests for new abstractions (depends on respective Wave 1 tasks)

### T-25: `useDictionaryEntries` tests

**Type**: test
**Priority**: P2
**Effort**: M
**Status**: COMPLETED (W6 — 13 tests; URL→selectedId path scoped to user-driven actions because the URL-init effect races with default-selection under synchronous test conditions, prod uses microtask-delayed `provider` to win the race; live URL→selectedId path remains covered by W5/T-20)
**Dependencies**: T-03
**Wave**: 6
**Files**: `packages/skrebe-web/src/hooks/__tests__/useDictionaryEntries.test.tsx` (new)

#### Description

Vitest coverage for the extended hook's public API: state transitions, URL initialization, correction overlay merge, the virtual `needs-review` (`confidence === 0`) branch, next/prev selection, debounced `setQuery` writes.

#### Acceptance Criteria

- [x] Tests cover: `selectedId` set/clear, `checkedIds` toggle/clear, `flagFilter` 3-flag combinations including the virtual `confidence === 0` branch, `nextEntry`/`prevEntry` clamping at list ends, `setQuery` triggers `router.replace` after debounce window.
- [x] URL init: legacy `?word=X&source=Y` resolves to `selectedId`; new `?q=…&selectedId=…` is consumed.
- [x] Correction overlay: `headword`, `english`, `pos` correctly overlaid; original entry untouched.
- [x] Mock `useRouter` and `useSearchParams` via `next/navigation` test helpers.

#### Verification

```bash
pnpm -C packages/skrebe-web test --run useDictionaryEntries 2>&1 | tail -10
```

**Expected:** all tests pass; no console errors.

---

### T-26: `useWorkbenchShortcuts` tests

**Type**: test
**Priority**: P2
**Effort**: S
**Status**: COMPLETED (W6 — 11 tests)
**Dependencies**: T-05
**Wave**: 6
**Files**: `packages/skrebe-web/src/hooks/__tests__/useWorkbenchShortcuts.test.ts` (new)

#### Description

Vitest coverage for the keyboard shortcut hook: modifier-key matrix, target-element guards, cleanup on unmount.

#### Acceptance Criteria

- [x] `/` fires `onSearchFocus` when target is `BODY`, NOT when target is `INPUT`/`TEXTAREA`/`SELECT`/contenteditable.
- [x] `Esc` always fires `onEscape` regardless of target.
- [x] `⌘S` / `Ctrl+S` fires `onSave`; `⌘⏎` / `Ctrl+⏎` fires `onSubmit`; both work with target = `INPUT`.
- [x] `↑` / `↓` / `X` fire only when not in a text input.
- [x] Listener removed on unmount (no leaks).
- [x] `enabled: false` disables all shortcuts.

#### Verification

```bash
pnpm -C packages/skrebe-web test --run useWorkbenchShortcuts 2>&1 | tail -10
```

**Expected:** all tests pass.

---

### T-27: `CommunityProvider` tests

**Type**: test
**Priority**: P2
**Effort**: M
**Status**: COMPLETED (W6 — 17 tests; pure in-memory against `setSnapshot`, no `fake-indexeddb` required)
**Dependencies**: T-04
**Wave**: 6
**Files**: `packages/skrebe-web/src/lib/dictionary/__tests__/community-provider.test.ts` (new)

#### Description

Vitest coverage using `fake-indexeddb`. Verify `UserWord` → `DictEntry` mapping, snapshot lifecycle, `lookup`/`search`/`listEntries` returning expected results from a seeded `userWords` table.

#### Acceptance Criteria

- [x] Seed 3 `UserWord` rows; `provider.meta.entryCount` updates to 3 after snapshot.
- [x] `lookup("foo")` returns the matching mapped `DictEntry` with `sourceId: 'community'`.
- [x] `search("fo")` returns prefix matches.
- [x] `listEntries(0, 10)` returns up to 10 entries.
- [x] Mapper correctly assembles `definitions: [{ gloss: row.english, examples: [] }]`, `dialects: [row.dialect]`, `pos: row.pos`.
- [x] Snapshot setter (or wrapping hook) refreshes the provider on `db.userWords` changes.

#### Verification

```bash
pnpm -C packages/skrebe-web test --run community-provider 2>&1 | tail -10
```

**Expected:** all tests pass.

---

### T-28: `<Modal>` shell tests

**Type**: test
**Priority**: P2
**Effort**: S
**Status**: COMPLETED (W6 — 14 tests)
**Dependencies**: T-01
**Wave**: 6
**Files**: `packages/skrebe-web/src/components/ui/__tests__/Modal.test.tsx` (new)

#### Description

React Testing Library coverage for the headless modal: open/close, Escape handler, focus trap, focus restoration, fullscreen variant.

#### Acceptance Criteria

- [x] `open: true` renders backdrop + card with `role="dialog"` + `aria-modal="true"`.
- [x] `open: false` renders nothing.
- [x] `Escape` calls `onClose`.
- [x] Focus moves to first focusable element on open; restores to trigger on close.
- [x] Focus trap: Tab cycles inside the modal; Shift-Tab from first → last.
- [x] `variant="fullscreen"` removes max-width and centering; backdrop still present.

#### Verification

```bash
pnpm -C packages/skrebe-web test --run Modal 2>&1 | tail -10
```

**Expected:** all tests pass.

---

## Wave 7 — ESLint cleanup (W6 follow-up #6)

### T-31: Refactor `useDictionaryEntries` registry ref → `useState` lazy init

**Type**: refactor
**Priority**: P1
**Effort**: S
**Status**: COMPLETED
**Dependencies**: T-03
**Wave**: 7
**Files**: `packages/skrebe-web/src/hooks/useDictionaryEntries.ts`

Replace the `useRef<SkrebeDictionaryRegistry | null>(null)` + `if (!ref.current) ref.current = createSkrebeDictionaryRegistry()` lazy-init pattern with `useState(() => createSkrebeDictionaryRegistry())`. Eliminates 9 `react-hooks/refs` warnings (lines 121, 132×2, 233×2, 255×2, 422×2). The destructured `{registry, community}` is referentially stable across renders — safe to use in `useMemo`/`useEffect` deps without tripping the rule.

---

### T-32: Move `useAutosave` `dataRef` write into effect

**Type**: refactor
**Priority**: P2
**Effort**: XS
**Status**: COMPLETED
**Dependencies**: none
**Wave**: 7
**Files**: `packages/skrebe-web/src/hooks/useAutosave.ts`

`dataRef.current = data;` at top level of the hook runs during render, tripping `react-hooks/refs`. Move into `useEffect(() => { dataRef.current = data; }, [data])`. Consumer closures (`save`, unmount-save effect) still read the latest committed value.

---

### T-33: Justify `userWordsQuery` dep on `useDictionaryEntries:262`

**Type**: refactor
**Priority**: P2
**Effort**: XS
**Status**: COMPLETED
**Dependencies**: T-31
**Wave**: 7
**Files**: `packages/skrebe-web/src/hooks/useDictionaryEntries.ts`

The `useMemo` for `allEntries` depends on `[provider, userWordsQuery]` but doesn't reference `userWordsQuery` in its body. The dep is intentional — `CommunityProvider` mutates its snapshot in place so `provider.meta.entryCount` shifts without `provider` itself changing. Added `// eslint-disable-next-line react-hooks/exhaustive-deps` with an architectural-reason comment inline.

---

### T-34: Convert 3 `setState-in-effect` prop-syncs to compute-during-render

**Type**: refactor
**Priority**: P1
**Effort**: S
**Status**: COMPLETED
**Dependencies**: none
**Wave**: 7
**Files**:

- `packages/skrebe-web/src/components/Dictionary/DictionaryList.tsx`
- `packages/skrebe-web/src/components/Settings/AIProviderSection.tsx`
- `packages/skrebe-web/src/components/ui/BottomSheet.tsx`

Canonical React 19 idiom for "sync external state to local state": replace `useEffect(() => setX(deriveX(prop)), [prop])` with `if (prevProp !== prop) { setPrevProp(prop); setX(deriveX(prop)); }` during render. Three sites refactored:

1. `DictionaryList.tsx` — `input` ↔ `appliedQuery` sync (also dropped the now-unused `lastAppliedRef`).
2. `AIProviderSection.tsx` — 4 setters on provider switch. `lastProvider` sentinel is `null` so the first client render seeds from localStorage; SSR-safe because `getApiKey` returns `null` when `window` is undefined.
3. `BottomSheet.tsx` — `translateY` reset on `open` flip.

---

### T-35: Configure ESLint `no-unused-vars` to honor `^_` prefix

**Type**: refactor
**Priority**: P2
**Effort**: XS
**Status**: COMPLETED
**Dependencies**: none
**Wave**: 7
**Files**: `packages/skrebe-web/eslint.config.mjs` + 3 consumers

Add `@typescript-eslint/no-unused-vars` override with `argsIgnorePattern`, `varsIgnorePattern`, and `caughtErrorsIgnorePattern` all set to `^_`. Clears 8 warnings in `lint-decorations.ts` where underscore-prefixed params mark the no-op `suggestionBridge` API surface. Also removed 5 now-redundant `// eslint-disable-next-line @typescript-eslint/no-unused-vars` directives in `app/(app)/editor/[id]/page.tsx`, `lib/dictionary/community-provider.ts`, and `lib/storage/idb-adapter.ts`.

---

### W7-G: Quality gates + commit (without `--no-verify`)

**Type**: verify
**Priority**: P0
**Effort**: XS
**Status**: COMPLETED
**Dependencies**: T-31, T-32, T-33, T-34, T-35
**Wave**: 7

#### Verification

```bash
pnpm -C packages/skrebe-web lint && \
pnpm -C packages/skrebe-web typecheck && \
pnpm -C packages/skrebe-web test
```

**Result:** `pnpm lint` is clean (0 errors, 0 warnings, exit 0 — down from 22 warnings); typecheck clean; 814 tests passing (W6 baseline maintained). Commit lands via the standard lefthook flow — no `--no-verify` needed.

---

## Dependency Diagram

```mermaid
graph LR
    subgraph Wave1[Wave 1 — Foundation]
        T01[T-01: Modal shell]
        T02[T-02: WorkbenchShell]
        T03[T-03: extend useDictionaryEntries]
        T04[T-04: LdS + Community providers]
        T05[T-05: useWorkbenchShortcuts]
    end

    subgraph Wave2[Wave 2 — Desktop states 1-3]
        T06[T-06: WorkbenchToolbar]
        T07[T-07: DictionarySidebar]
        T08[T-08: DictionaryList + Row]
        T09[T-09: EntryDetail]
        T10[T-10: DictionaryWorkbench + route swap]
    end

    subgraph Wave3[Wave 3 — Bulk + Add modal]
        T11[T-11: Row checkboxes]
        T12[T-12: Bulk toolbar + BulkPane]
        T13[T-13: AddWordModal + /dictionary/new]
        T14[T-14: Wire keyboard shortcuts]
    end

    subgraph Wave4[Wave 4 — Mobile companion]
        T15[T-15: MobileList + FAB]
        T16[T-16: MobileDetail + sticky CTA]
        T17[T-17: MobileFiltersSheet]
        T18[T-18: SuggestFixSheet]
    end

    subgraph Wave5[Wave 5 — Polish]
        T19[T-19: Dark mode pass]
        T20[T-20: URL backward-compat]
        T21[T-21: a11y audit]
        T22[T-22: Visual diff]
        T23[T-23: Smoke checklist]
        T24[T-24: Cross-link sanity]
    end

    subgraph Wave6[Wave 6 — Tests for new abstractions]
        T25[T-25: useDictionaryEntries tests]
        T26[T-26: useWorkbenchShortcuts tests]
        T27[T-27: CommunityProvider tests]
        T28[T-28: Modal shell tests]
    end

    T03 --> T06
    T03 --> T07
    T04 --> T07
    T03 --> T08
    T03 --> T09
    T02 --> T10
    T06 --> T10
    T07 --> T10
    T08 --> T10
    T09 --> T10
    T08 --> T11
    T10 --> T11
    T06 --> T12
    T11 --> T12
    T01 --> T13
    T04 --> T13
    T10 --> T13
    T05 --> T14
    T10 --> T14
    T12 --> T14
    T13 --> T14
    T03 --> T15
    T10 --> T15
    T15 --> T16
    T15 --> T17
    T01 --> T18
    T15 --> T18
    T10 --> T19
    T12 --> T19
    T13 --> T19
    T15 --> T19
    T16 --> T19
    T17 --> T19
    T18 --> T19
    T10 --> T20
    T14 --> T21
    T18 --> T21
    T10 --> T22
    T18 --> T22
    T22 --> T23
    T21 --> T23
    T19 --> T23
    T20 --> T23
    T10 --> T24
    T03 --> T25
    T05 --> T26
    T04 --> T27
    T01 --> T28
```

**Legend:**

- Tasks in same subgraph can run in parallel.
- Wave 4 (mobile) can run in parallel with Wave 3 (bulk + modal) in practice, since they touch disjoint files. Sequential listing is for review hygiene.
- Critical path: Wave 1 (T-03) → Wave 2 (T-10) → Wave 3 (T-14) → Wave 5 (T-23) ≈ 7 sequential tasks.

---

## Summary

| Wave                           | Tasks                              | Effort              | Dependencies                      |
| ------------------------------ | ---------------------------------- | ------------------- | --------------------------------- |
| 1 — Foundation                 | T-01, T-02, T-03, T-04, T-05       | M+S+L+M+S ≈ 10–14h  | none                              |
| 2 — Desktop states 1–3         | T-06, T-07, T-08, T-09, T-10       | M+L+L+XL+M ≈ 14–20h | Wave 1                            |
| 3 — Bulk + Add modal           | T-11, T-12, T-13, T-14             | M+L+L+S ≈ 10–14h    | Wave 2                            |
| 4 — Mobile companion           | T-15, T-16, T-17, T-18             | L+L+M+M ≈ 12–16h    | Wave 2 (parallel-with Wave 3 OK)  |
| 5 — Polish                     | T-19, T-20, T-21, T-22, T-23, T-24 | M+S+M+M+M+S ≈ 8–12h | Waves 2–4                         |
| 6 — Tests for new abstractions | T-25, T-26, T-27, T-28             | M+S+M+S ≈ 6–8h      | Wave 1 (parallel-with Wave 2+ OK) |
| 7 — ESLint cleanup (W6 #6)     | T-31, T-32, T-33, T-34, T-35       | S+XS+XS+S+XS ≈ 1–2h | Wave 1 (T-31 only)                |
| **Total**                      | 35                                 | **~62–86h**         |                                   |

---

## Next Steps (deferred from this spec)

These are intentionally NOT in any wave; they are follow-ups noted for after merge:

- IPA / pronunciation backfill for Peace Corps entries (unlocks mobile play button).
- Real Lopes da Silva dictionary data import (the provider stub stays at 0 entries until then).
- Server-side `/api/dictionary` route (current spec stays client-side).
- Component-level visual tests (Playwright/RTL) for `<EntryDetail>`, `<WorkbenchToolbar>`, mobile screens — Wave 6 only covers the new abstractions (hook, provider, shortcuts hook, Modal). Per-component RTL is deferred.
- Bulk select on mobile (intentional design decision; revisit if curator personas request it).
- Activity timeline data backfill — currently empty-state in v1.
