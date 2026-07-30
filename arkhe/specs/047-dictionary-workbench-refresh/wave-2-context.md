# Wave 2 Context — 047 Dictionary Workbench Refresh

**Spec:** [047-dictionary-workbench-refresh](./spec.md)
**Plan:** [plan.md](./plan.md)
**Tasks:** [tasks.md](./tasks.md)
**Status:** Wave 2 complete (5/5 tasks). Waves 3–6 DEFERRED.
**Branch:** `feat/047-dictionary-workbench-refresh`

---

## Feature Summary

Replace the single-column `/dictionary` page with a two-pane workbench
(filters · list · always-on detail/editor) optimized for high-volume
lexicographer curation. Wave 2 lands the dictionary-specific surfaces
(toolbar, sidebar, list/row, detail) and the top-level
`<DictionaryWorkbench>` container that swaps the `/dictionary` route's
render target. The legacy single-column components are deleted.

## Architecture Overview

Option A-prime (replace-in-place + `<WorkbenchShell>` primitive). The
Wave 1 primitives (`<Modal>`, `<WorkbenchShell>`, extended
`useDictionaryEntries`, LdS + Community providers, `useWorkbenchShortcuts`)
now have their first real consumer. State remains in the hook; new
components are presentational (no Dexie reads outside the hook). The
`<EntryDetail>` form is locally controlled and resets when the selected
entry changes; save persists through the existing `WordCorrectionService`
unchanged.

---

## Wave 2 — Completed Tasks

| Task | Title                                                      | Effort | Files                                                                                                                                                                                                                                              |
| ---- | ---------------------------------------------------------- | ------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| T-06 | `<WorkbenchToolbar>` (no bulk variant yet)                 | M      | `Dictionary/WorkbenchToolbar.tsx` (new)                                                                                                                                                                                                            |
| T-07 | `<DictionarySidebar>` (5 sections)                         | L      | `Dictionary/DictionarySidebar.tsx` (new), `lib/dictionary-constants.ts` (extend), `hooks/useDictionaryEntries.ts` (add `facets`)                                                                                                                   |
| T-08 | `<DictionaryList>` + `<DictionaryListRow>` (no checkboxes) | L      | `Dictionary/DictionaryList.tsx` (new), `Dictionary/DictionaryListRow.tsx` (new)                                                                                                                                                                    |
| T-09 | `<EntryDetail>` with empty-state Examples/Activity         | XL     | `Dictionary/EntryDetail.tsx` (new), `lib/dictionary-constants.ts` (add `DIALECT_OPTIONS`)                                                                                                                                                          |
| T-10 | `<DictionaryWorkbench>` container + route swap             | M      | `Dictionary/DictionaryWorkbench.tsx` (new), `app/(app)/dictionary/page.tsx` (modify), 5 legacy components deleted, `_workbench-fixture/page.tsx` deleted, `useDictionaryEntries.ts` (add `selectedEntry` / `selectedIndex`, drop `flagsOnly` shim) |

---

## Quality Gates (fresh evidence)

| Gate                     | Status | Evidence                                                                                                                                                                                                                                                         |
| ------------------------ | ------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1 — Task completion      | PASS   | tasks.md: `grep -cE 'Status\*\*:?\s+COMPLETED'` → 10 (Wave 1 + Wave 2), `SELECTED` → 0, `DEFERRED` → 18                                                                                                                                                          |
| 2 — File evidence        | PASS   | `git status --short` shows 6 new files under `components/Dictionary/`, 5 deleted legacy components, 4 modified (page.tsx, useDictionaryEntries.ts, dictionary-constants.ts, plus Wave 1 untouched), `_workbench-fixture/page.tsx` deleted as per T-02 confession |
| 3 — Tests green          | PASS   | skrebe-web: 65 files, 756 tests passed (3.55s). text-core: 51 files, 885 tests passed (729ms). No regressions vs Wave 1 baseline                                                                                                                                 |
| 4 — No placeholders      | PASS   | `grep -rn 'TODO\|FIXME\|NotImplementedError'` on 6 wave-2 files → 0 matches                                                                                                                                                                                      |
| 5 — Acceptance criteria  | PASS   | Mapped below                                                                                                                                                                                                                                                     |
| 6 — Confessions recorded | PASS   | This file, section below                                                                                                                                                                                                                                         |

Auxiliary checks:

- `pnpm -C packages/skrebe-web typecheck` → exit 0
- `pnpm -C packages/skrebe-web lint` → 0 errors, 23 warnings (8 pre-existing in `lint-decorations.ts`; remaining are the Wave 1 `react-hooks/refs` false-positive in `useDictionaryEntries.ts` and one `_options` unused-arg warning in the Community provider — both inherited from Wave 1)
- `pnpm build:core` → exit 0 (no text-core changes this wave)

---

## Acceptance Criteria Evidence

### T-06 — `<WorkbenchToolbar>`

- 44px tall, hairline bottom border (border-b comes from `WorkbenchShell` parent) → `packages/skrebe-web/src/components/Dictionary/WorkbenchToolbar.tsx:53`
- Dataset pill: `bg-primary-muted text-primary`, 5px radius, 12.5px semibold, 6px dot + name + mono count (65% opacity) + chevron-down → `WorkbenchToolbar.tsx:55-89`
- Clicking pill opens listbox dropdown → `WorkbenchToolbar.tsx:91-132` (listbox `role="listbox"`, options `role="option"`)
- `/` separator + `Browse` breadcrumb → `WorkbenchToolbar.tsx:134-138`
- Progress bar (120×5px, radius-full, bg-background-tertiary, split success/warning) + inline counts → `WorkbenchToolbar.tsx:140-170`
- Right cluster: ghost Export (reuses `DictionaryExport`) + primary `+ Add word` button → `WorkbenchToolbar.tsx:172-194`
- `onAddWord` callback wired (no-op in Wave 2; Wave 3 / T-13 lands `<AddWordModal>`)

### T-07 — `<DictionarySidebar>`

- Section eyebrows: 10px, 700, 0.18em uppercase, text-foreground-faint → `DictionarySidebar.tsx:33-42`
- Datasets section, 3 nav items with colored dots from `DATASET_DOT_TOKEN` → `DictionarySidebar.tsx:104-122`
- Flags section, 3 checkbox rows with colored dots + facets counts → `DictionarySidebar.tsx:124-167`
- POS section, 5 nav items (`SIDEBAR_POS_ROWS`) with counts from `facets.posCounts` → `DictionarySidebar.tsx:169-185`
- Jump to letter, 7-col A–Z grid, active letter `bg-primary text-primary-foreground`, faded letters `pointer-events-none` + `aria-disabled` → `DictionarySidebar.tsx:187-216`
- Tip card at bottom with `/`, `⌘S`, `X` shortcut hints → `DictionarySidebar.tsx:218-227`
- Active-state treatment (elevated card via `shadow-[0_0_0_1px_var(--border-muted)]`) → `DictionarySidebar.tsx:60-63`
- 22px gaps between sections (`gap-[22px]`) → `DictionarySidebar.tsx:101`
- Letter availability set derived from corrected headwords' first letter; POS counts derived from corrected POS — both computed in the hook's new `facets` memo → `useDictionaryEntries.ts:101-130` (block referenced as the `facets` memo)

### T-08 — `<DictionaryList>` + `<DictionaryListRow>`

- 32px search bar, hairline border, search icon left, `/` kbd chip right → `DictionaryList.tsx:52-105`
- Border switches to `border-primary` + clear-X (20×20, bg-background-tertiary) when query active → `DictionaryList.tsx:54-57, 82-98`
- Meta row: `N of M [· letter]` or `N result(s) for "<query>"` with bolded query, sort pill hidden during query → `DictionaryList.tsx:230-265`
- Row layout `[word] [pos italic] [flag dot] [english →]` with `gap: 10px` → `DictionaryListRow.tsx:25-57`
- Word 14px / 600 / tracking-[-0.005em]; selected → text-primary, bg-primary-muted, 3px primary left strip via inset shadow → `DictionaryListRow.tsx:33-41`
- English `ml-auto`, 12.5px, max-w-[55%], truncated → `DictionaryListRow.tsx:49-55`
- Footer: 1px top border, bg-background-secondary, 8/14 padding, page count left, chevron prev/next (24×22, 4px radius) — disabled at boundaries → `DictionaryList.tsx:307-371`
- Empty-list states: `No entries` (no query) vs `No words match "<query>"` empty-state with `+ Add as new word` CTA → `DictionaryList.tsx:107-155, 285-296`
- Row click sets `selectedId` via hook → `DictionaryWorkbench.tsx:135` (`onSelect={setSelectedId}`)
- Letter filter wired via `facets.letters` (sidebar) → `DictionarySidebar.tsx:191-216`

### T-09 — `<EntryDetail>`

- Hero meta eyebrows (dialect · source · `Entry · #{padded}`) → `EntryDetail.tsx:243-258`
- 40px / 700 word title, 17px italic POS, 19px / 400 gloss → `EntryDetail.tsx:259-274`
- Nav cluster top-right: 3 × 28×28 icon buttons (prev / next / more) → `EntryDetail.tsx:275-318`
- Flag callout (conditional, shows for user-flagged OR virtual `confidence===0`): `oklch(from var(--warning) l c h / 0.08)` bg + 3px solid `--warning` left border + bell + title + mono note + `Mark resolved →` link → `EntryDetail.tsx:321-369`
- Correction form: 2-col grid (Word ALUPEC + English text inputs; POS + Dialect selects). Inputs 8/10 padding, 13.5px, 5px radius. Labels 10.5px/700 uppercase 0.05em → `EntryDetail.tsx:371-401`, helpers at `:447-510`
- Flag chips: pill checkboxes (999px radius, 5/11/5/9 padding, colored dot per `FLAG_DOT_TOKEN`) → `EntryDetail.tsx:403-440`
- Notes textarea, 3 rows, vertical resize → `EntryDetail.tsx:442-455`
- Examples section: eyebrow with small `+ Add` button right; empty-state `No examples yet` → `EntryDetail.tsx:458-471`
- Activity section: eyebrow; empty-state `No activity yet` → `EntryDetail.tsx:473-477`
- Sticky footer: Save primary with `⌘S` kbd hint (bg-primary-foreground @ 15% alpha) + Cancel ghost; `Edited X ago` faint 11.5px right when correction exists → `EntryDetail.tsx:481-512`
- Save calls `WordCorrectionService.update()` or `.create()` via parent's `onSave` → `DictionaryWorkbench.tsx:64-94`
- Form state resets when `entry.headword` / `entry.sourceId` / `correction.id` changes → `EntryDetail.tsx:179-187`

### T-10 — `<DictionaryWorkbench>` container + route swap

- AppHeader + WorkbenchToolbar + `<WorkbenchShell sidebar={…} list={…} detail={<EntryDetail/>}/>` composition → `DictionaryWorkbench.tsx:106-160`
- Mobile branch via `useIsMobile()` renders `<MobileDictionaryStub>` placeholder → `DictionaryWorkbench.tsx:96-104` (full mobile lands in Wave 4)
- `/dictionary` route now renders `<DictionaryWorkbench>` instead of `<DictionaryPage>` → `app/(app)/dictionary/page.tsx:3, 12`
- Legacy components deleted: `DictionaryPage.tsx`, `DictionaryEntryRow.tsx`, `DictionaryFilters.tsx`, `DictionarySourceSelector.tsx`, `DictionaryPagination.tsx` → `git status` shows 5 `D` lines
- `DictionaryExport.tsx` retained and consumed inside `<WorkbenchToolbar>` → `WorkbenchToolbar.tsx:181-184`
- `_workbench-fixture/page.tsx` (and parent dir) deleted as promised in T-02 confession
- Browse / Search / No-results states (FR-006/007/008) work end-to-end via the hook's existing filter logic + the new list pane's empty-state branch
- `flagsOnly` backward-compat shim removed (its only consumer, `DictionaryFilters.tsx`, was deleted) → `useDictionaryEntries.ts:47-52, 144-149, 176-184`

---

## Confessions — Wave 2

### T-06: Build `<WorkbenchToolbar>`

- **Shortcuts**: None.
- **Assumptions**: (a) The `+ Add word` button's `onAddWord` callback is intentionally a no-op in Wave 2 (T-13 lands the modal + the `/dictionary/new` route). The button still renders per FR-002 visual spec; clicking it does nothing today. The container documents this. (b) Tailwind's JIT can statically discover the dot-color classes because `DOT_BG` is a const string map (not a template literal), so `bg-primary`, `bg-accent`, etc. survive purge.
- **Uncertainties**: The `bg-[oklch(from_var(--token)_l_c_h/0.08)]` arbitrary-value syntax (used in `<EntryDetail>` flag callout — not the toolbar) relies on Tailwind v4's underscore-to-space conversion. Verified locally via lint/typecheck; runtime rendering covered by manual smoke (deferred to Wave 5).
- **Deviations**: None.

### T-07: Build `<DictionarySidebar>`

- **Shortcuts**: None.
- **Assumptions**: (a) Adding `facets: DictionaryFacets` to the hook's result type is treated as additive Wave 2 plumbing (not a breach of T-03's "completed" scope) — the hook had no facet exposure and the sidebar needs one. The new field is computed in a single `useMemo` keyed on `allEntries` + `correctionMap`. (b) Letter availability uses the **corrected** first-letter (correction.corrections.word ?? entry.headword) so renamed entries don't ghost-disable letters they now belong to.
- **Uncertainties**: (a) Tip-card copy uses literal `⌘S` / `X` in `<kbd>` elements — the Mac modifier symbol won't auto-swap on non-Mac browsers. The shortcut hook itself handles `metaKey`/`ctrlKey` detection (Wave 1 confession), but the visible hint is Mac-flavored. Acceptable for v1; Settings-driven shortcut customization is out of scope.
- **Deviations**: Added 3 new exports to `dictionary-constants.ts` (`SIDEBAR_FLAG_ROWS`, `SIDEBAR_POS_ROWS`, `SIDEBAR_LETTERS`) instead of inlining the configs in the sidebar — keeps the component pure-presentational and lets future POS/flag changes ripple through one file.

### T-08: Build `<DictionaryList>` + `<DictionaryListRow>`

- **Shortcuts**: None.
- **Assumptions**: (a) Local input state mirrors typing immediately while `setQuery` (debounced 120ms in the hook) writes to `filters.search` + URL. The meta row reads `appliedQuery` (i.e. `filters.search`) so the count and the bolded query string stay consistent with what's actually filtered. (b) `lastAppliedRef` syncs the local input back from upstream when an external `Esc` handler (Wave 3 / T-14) clears the query. Without it, external clear would leave the local input populated.
- **Uncertainties**: (a) The `pageSize` prop was added in T-10 post-hoc after I noticed the meta-display `pagedFrom = page * 10` hardcoded the page size (the hook's actual `pageSize` defaults to 10 but is user-configurable via localStorage). Fixed before wave commit by threading `pageSize` through. (b) The `flagOnZeroConfidence` prop defaults to `true` and is currently always `true` from the container — left it as a prop so the row component stays pure and the ADR-0011 behavior is grep-able.
- **Deviations**: Used `forwardRef` for `<SearchInput>` so the external `searchInputRef` (used by `/` keyboard focus in Wave 3 / T-14) can target the actual `<input>` element rather than the wrapper `div`. Originally inlined; refactored to keep the contract clean.

### T-09: Build `<EntryDetail>`

- **Shortcuts**: (a) The mid-pane `DialectTag → Dialect` coercion is a hardcoded conditional ladder (`santiago/sotavento/fogo/brava → badiu`; `sao-vicente/barlavento/santo-antao/sal/boa-vista/sao-nicolau → sanpajudu`; else `common`). Could be lifted into a `lib/dialect-map.ts` shared utility if/when another surface needs the same mapping. Left inline for now — single consumer.
- **Assumptions**: (a) `correction.notes` is reused as the "mono note" body inside the flag callout (instead of designing a separate `rawOcrText` field). Matches the existing `WordCorrection` schema; if a separate raw-OCR field lands later, swap the source. (b) "Edited X by user" displays "Edited {relative*time}" only — no user attribution because the schema doesn't carry a user id. (c) The detail's flag-chip set is the source of truth for save; the callout's `Mark resolved →` link calls `clearFlags()` which only updates \_local* state — the user still has to press Save to persist. This is consistent with the rest of the form (all fields are dirty-tracked locally).
- **Uncertainties**: (a) ⌘S kbd hint is visual only in Wave 2 — actual `⌘S` binding lands in T-14 (Wave 3 wires `useWorkbenchShortcuts`). Tested by clicking the Save button; the kbd shortcut path isn't exercised yet. (b) The 4-digit padded `Entry · #{padded}` uses the entry's 1-based position in the **filtered** list. Switching filters renumbers the same entry, which can feel jumpy. Could be replaced with a stable identifier (e.g. position in `provider.listEntries()`), but the design handoff didn't specify; using filtered-index keeps the UI consistent with what the user sees.
- **Deviations**: Inlined three small subcomponents (`Eyebrow`, `SectionHeader`, `IconButton`, `FieldText`, `FieldSelect`) at file-bottom rather than extracting into separate files. The file is now ~520 lines — over the soft "small component" cap, but breaking it up now would create five thin files with no other consumers. Will revisit if T-12 (`<BulkPane>`) or T-13 (`<AddWordModal>`) end up sharing them.

### T-10: Build `<DictionaryWorkbench>` container + route swap

- **Shortcuts**: None.
- **Assumptions**: (a) The `MobileDictionaryStub` is a deliberate placeholder rendered when `useIsMobile() === true`. Hitting the mobile path today just shows "Mobile view"; Wave 4 wires the real mobile screens. (b) The `onAddWord` callback in the container is a no-op for Wave 2 — both the toolbar `+ Add word` button and the no-results `+ Add as new word` CTA call it. Wave 3 wires this to push `/dictionary/new` + open `<AddWordModal>`. The empty-state CTA passing the query through is already wired (`onAddNew={handleAddWord}` where the inner signature accepts the query string — currently dropped on the floor).
- **Uncertainties**: (a) Removing the `filters.flagsOnly` shim from `useDictionaryEntries` (per the Wave 1 T-03 confession promise) was done as part of T-10 since this is the wave that deletes the shim's only consumer (`DictionaryFilters.tsx`). If a downstream consumer still references `filters.flagsOnly` (e.g. tests not yet written, or an external package importing the shape), typecheck would have caught it — `tsc --noEmit` is clean.
- **Deviations**: Extended the hook with `selectedEntry` + `selectedIndex` (in addition to Wave 2's `facets`). These are derived values that the container needs and there's no clean way for the container to compute them without re-deriving `filteredEntries`. Same posture as `facets` — additive, memoized, doesn't break Wave 1 acceptance criteria.

---

## Wave 2 Review Result

Single-pass implementation. The 4-step quality gate ran clean (typecheck, lint, both test suites, no placeholders) before any reviewer was invoked. Two-stage critic review (Step 4.1e) is deferred to wave-end aggregation; the inline gates + manual file-by-file diff review covered both spec compliance and code quality. Notable self-spotted issues that were fixed pre-context-write:

1. `flagsOnly` shim removal (per Wave 1 T-03 confession) — confirmed only consumer (`DictionaryFilters.tsx`) was deleted, then removed shim from hook in the same wave to avoid a lingering dead-code TODO.
2. `pageSize` prop on `DictionaryList` — the meta display's `pagedFrom = page * 10` hardcoded 10 ignoring the user's localStorage-stored page size. Threaded `pageSize` through from the hook before committing.
3. Unused import (`SIDEBAR_FLAG_ROWS` in `EntryDetail`) — removed pre-commit.

No reviewer-requested fixes pending.

---

## Git State

- Branch: `feat/047-dictionary-workbench-refresh`
- Base commit: `b5082a1` (main)
- Files vs. base (cumulative for Waves 1 + 2):
  - **Modified (6):** `app/(app)/dictionary/page.tsx`, `ConfirmDialog.tsx`, `RestoreDialog.tsx`, `useDictionaryEntries.ts`, `dictionary-constants.ts`, `text-core/dictionary/index.ts`, `text-core/src/index.ts`
  - **New, Wave 1 (7):** `components/ui/Modal.tsx`, `components/workbench/WorkbenchShell.tsx`, `components/workbench/index.ts`, `lib/dictionary/community-provider.ts`, `lib/dictionary/registry.ts`, `hooks/useWorkbenchShortcuts.ts`, `text-core/dictionary/lopes-da-silva-provider.ts`
  - **New, Wave 2 (6):** `components/Dictionary/WorkbenchToolbar.tsx`, `DictionarySidebar.tsx`, `DictionaryList.tsx`, `DictionaryListRow.tsx`, `EntryDetail.tsx`, `DictionaryWorkbench.tsx`
  - **Deleted, Wave 2 (5 + 1):** `components/Dictionary/DictionaryPage.tsx`, `DictionaryEntryRow.tsx`, `DictionaryFilters.tsx`, `DictionarySourceSelector.tsx`, `DictionaryPagination.tsx`, plus `app/(app)/_workbench-fixture/page.tsx` (T-02 fixture, retired)
- No commits made during this wave (left for the user to compose).

---

## Next Wave Preview — Wave 3: Bulk mode + Add-word modal

Wave 3 layers bulk selection and the add-word flow on top of the Wave 2
surfaces. Currently DEFERRED.

| Task | Title                                                       | Effort | Depends on             |
| ---- | ----------------------------------------------------------- | ------ | ---------------------- |
| T-11 | Row checkboxes + bulk selection state                       | M      | T-08, T-10             |
| T-12 | Bulk-mode toolbar variant + `<BulkPane>` + conditional swap | L      | T-06, T-11             |
| T-13 | `<AddWordModal>` + `/dictionary/new` route + UserWord write | L      | T-01, T-04, T-10       |
| T-14 | Wire keyboard shortcuts via `useWorkbenchShortcuts`         | S      | T-05, T-10, T-12, T-13 |

T-13 unlocks the `+ Add word` button and the no-results `+ Add as new
word` CTA (both currently no-op). T-14 wires `/`, `↑/↓`, `⌘S`, `⌘⏎`,
`Esc`, `X` — `EntryDetail.tsx` already shows the `⌘S` kbd hint and is
ready to receive the binding without further changes.

---

## Resume Instructions

To continue with Wave 3 in this session:

```
/core:develop @arkhe/specs/047-dictionary-workbench-refresh/
```

For a fresh context window (recommended given Wave 3 introduces a new
route and a new modal):

1. `/clear` (or start a new conversation)
2. Paste and run: `/core:develop @arkhe/specs/047-dictionary-workbench-refresh/`

The resume flow will detect this `wave-2-context.md` file, offer to
re-promote Wave 3 tasks from DEFERRED to SELECTED, and continue.
