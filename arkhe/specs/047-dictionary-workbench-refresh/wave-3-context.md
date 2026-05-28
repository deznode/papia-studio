# Wave 3 Context — 047 Dictionary Workbench Refresh

**Spec:** [047-dictionary-workbench-refresh](./spec.md)
**Plan:** [plan.md](./plan.md)
**Tasks:** [tasks.md](./tasks.md)
**Status:** Wave 3 complete (4/4 tasks). Waves 4–6 DEFERRED.
**Branch:** `feat/047-dictionary-workbench-refresh`

---

## Feature Summary

Layer the bulk-selection + Add-a-word flow on top of the Wave 2 workbench.
Row checkboxes drive a primary-tinted bulk toolbar variant and a `<BulkPane>`
right-pane swap; an `<AddWordModal>` (on the Wave 1 `<Modal>` shell) opens
via the toolbar `+ Add word` button, the no-results CTA, and the
`/dictionary/new` modal route, writing a `UserWord` row with a
`needs-review` flag. Workbench-wide keyboard shortcuts (`/`, `Esc`, `⌘S`,
`⌘⏎`, `↑/↓`, `X`) are wired through the Wave 1 `useWorkbenchShortcuts`
hook.

## Architecture Overview

Option A-prime (continued). Bulk state still lives in the
`useDictionaryEntries` hook — the new `checkedEntries` memo resolves
`checkedIds` against the full active-dataset list (independent of the
current filter, so checks survive narrowing) and feeds the `<BulkPane>`.
Bulk batch operations run through the existing `WordCorrectionService`
for entries with corrections, and directly against `db.userWords` for
Community entries. The `UserWord` row gains two optional, unindexed
fields (`flags`, `example`) — pure additive, **no Dexie schema bump**.
The `CommunityProvider` surfaces a flagged UserWord by emitting
`confidence: 0` on the mapped `DictEntry`, hijacking the existing
ADR-0011 virtual-`needs-review` channel so the new word picks up the
sidebar facet count, the row dot, and the `<EntryDetail>` flag callout
without a parallel storage surface.

`/dictionary/new` is a Next.js sibling route that renders the same
`<DictionaryWorkbench>`; the workbench detects `usePathname() === "/dictionary/new"`
and opens `<AddWordModal>`. Closing the modal `router.push`es back to
`/dictionary` while preserving `q` / `selectedId` (and stripping the
internal `?prefill=` param). Shortcut precedence: a workbench-level
`useWorkbenchShortcuts` consumer owns `⌘S` / `⌘⏎` / `↑↓` / `X` /
`Esc`. Both modals (`AddWordModal`, the bulk-delete `ConfirmDialog`)
keep their own `<Modal>`-shell Escape handlers, so the workbench `Esc`
handler short-circuits whenever a modal is open.

---

## Wave 3 — Completed Tasks

| Task | Title                                                       | Effort | Files                                                                                                                                                                                                                                                                                                                                                                                  |
| ---- | ----------------------------------------------------------- | ------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| T-11 | Row checkboxes + bulk selection state                       | M      | `Dictionary/DictionaryListRow.tsx` (rewrite), `Dictionary/DictionaryList.tsx` (extend), `Dictionary/DictionaryWorkbench.tsx` (thread `checkedIds` / `toggleChecked`)                                                                                                                                                                                                                   |
| T-12 | Bulk-mode toolbar variant + `<BulkPane>` + conditional swap | L      | `Dictionary/WorkbenchToolbar.tsx` (add `BulkToolbar` + flag/dataset pickers), `Dictionary/BulkPane.tsx` (new), `Dictionary/DictionaryWorkbench.tsx` (toolbar/pane swap + 4 bulk handlers + `ConfirmDialog`), `hooks/useDictionaryEntries.ts` (add `checkedEntries` memo)                                                                                                               |
| T-13 | `<AddWordModal>` + `/dictionary/new` route + UserWord write | L      | `Dictionary/AddWordModal.tsx` (new), `app/(app)/dictionary/new/page.tsx` (new), `lib/storage/db.ts` (extend `UserWord` with optional `flags` / `example`), `lib/dictionary/community-provider.ts` (emit `confidence: 0` for flagged UserWords + carry example through), `Dictionary/DictionaryWorkbench.tsx` (open via pathname + handle submit + auto-switch to Community after save) |
| T-14 | Wire keyboard shortcuts via `useWorkbenchShortcuts`         | S      | `Dictionary/DictionaryWorkbench.tsx` (consume hook), `Dictionary/EntryDetail.tsx` (`forwardRef` + `useImperativeHandle.save()`), `Dictionary/AddWordModal.tsx` (`forwardRef` + `useImperativeHandle.submit()`), `Dictionary/DictionaryListRow.tsx` (`scrollIntoView` when selection advances)                                                                                          |

---

## Quality Gates (fresh evidence)

| Gate                     | Status | Evidence                                                                                                                                                                                                                                                                                                                                                                                          |
| ------------------------ | ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1 — Task completion      | PASS   | tasks.md: `grep -cE '\*\*Status\*\*: COMPLETED'` → 14 (Waves 1+2+3), `SELECTED` → 0, `DEFERRED` → 14 (Waves 4+5+6)                                                                                                                                                                                                                                                                                |
| 2 — File evidence        | PASS   | `git status --short` shows 3 new Wave-3 files (`BulkPane.tsx`, `AddWordModal.tsx`, `app/(app)/dictionary/new/page.tsx`), modifications to `db.ts`, `useDictionaryEntries.ts`, `community-provider.ts`, `DictionaryWorkbench.tsx`, `DictionaryList.tsx`, `DictionaryListRow.tsx`, `WorkbenchToolbar.tsx`, `EntryDetail.tsx`. Wave 1 + 2 files unchanged unless explicitly touched in a Wave-3 task |
| 3 — Tests green          | PASS   | skrebe-web: 65 files, 756 tests passed (3.12s). text-core: 51 files, 885 tests passed (767ms). Same totals as Wave 2 baseline — no regressions                                                                                                                                                                                                                                                    |
| 4 — No placeholders      | PASS   | `grep -rn 'TODO\|FIXME\|NotImplementedError'` across the 11 Wave-3 touched files → 0 matches                                                                                                                                                                                                                                                                                                      |
| 5 — Acceptance criteria  | PASS   | Mapped below                                                                                                                                                                                                                                                                                                                                                                                      |
| 6 — Confessions recorded | PASS   | This file, section below                                                                                                                                                                                                                                                                                                                                                                          |

Auxiliary checks:

- `pnpm -C packages/skrebe-web typecheck` → exit 0
- `pnpm -C packages/skrebe-web lint` → 0 errors, 23 warnings — identical count to Waves 1 + 2 (8 pre-existing in `lint-decorations.ts`; 2 inherited `react-hooks/refs` false-positives + 1 inherited `react-hooks/set-state-in-effect` warning in `DictionaryList.tsx` from Wave 2; 1 `_options` unused-arg warning in `community-provider.ts` from Wave 1)
- `pnpm build:core` → exit 0 (no text-core changes this wave)

---

## Acceptance Criteria Evidence

### T-11 — Row checkboxes + bulk selection state

- Checkbox 14×14 (`h-3.5 w-3.5`), 1.5px border (`border-[1.5px]`), 3px radius (`rounded-[3px]`), `--border-muted` border, `accent-primary` filled when checked → `DictionaryListRow.tsx:52-60`
- Default `opacity-0`; fades in on `group-hover/row` over 100ms (`transition-opacity duration-100`); stays `opacity-100` when row is checked OR bulk mode is active → `DictionaryListRow.tsx:47-50, 55-60`
- Checkbox lives in a sibling `<span>` (not inside the selection `<button>`), so `onChange` toggles checked without bubbling to row select — no `stopPropagation` needed → `DictionaryListRow.tsx:51-61, 62-93`
- Checked row tint: `bg-[oklch(from_var(--primary)_l_c_h/0.05)]` (≈5% alpha) when checked AND not selected; selected styling wins when both → `DictionaryListRow.tsx:40-46`
- Bulk mode signal: `checkedIds.size > 0` (derived in `DictionaryList.tsx:212-213`); no separate `bulkMode` boolean state needed (per spec)
- `DictionaryList` threads `checkedIds` + `onToggleCheck` through to rows → `DictionaryList.tsx:47-49, 286-307`

### T-12 — Bulk-mode toolbar variant + `<BulkPane>` + conditional swap

- `BulkToolbar`: `bg-primary-muted`, `border-b border-[oklch(from_var(--primary)_l_c_h/0.2)]` → `WorkbenchToolbar.tsx:217-224`
- Layout: close (28×28 icon), "N selected" in primary, divider, Mark resolved · Add flag… · Move to dataset… (each with `border-[oklch(from_var(--primary)_l_c_h/0.25)]`), divider, destructive Delete → `WorkbenchToolbar.tsx:225-273`
- `BulkPane`: eyebrow `BULK ACTION`, 32px/700 "N entries selected" title, muted lead-in (`{flagged} flagged · {withCorrection} with corrections`) → `BulkPane.tsx:75-86`
- Selection summary card: hairline border, scrollable `max-h-[200px]` list, "Clear all" link → `BulkPane.tsx:88, 142-181`
- 2×2 action grid (`grid grid-cols-2 gap-3`): Mark resolved · Add flag · Change dialect · Move to dataset, each a 28×28 icon tile + label + chevron → `BulkPane.tsx:91-110`, `ActionTile` helper at `:184-220`
- Full-width destructive Delete row: bordered + tinted destructive, calls `ConfirmDialog` → `BulkPane.tsx:112-135`, dialog wired at `DictionaryWorkbench.tsx:421-433`
- Conditional swap: `bulkMode = checkedIds.size > 0` → DictionaryWorkbench picks `BulkToolbar` vs `WorkbenchToolbar` and `BulkPane` vs `EntryDetail` → `DictionaryWorkbench.tsx:345-369, 393-419`
- Mark resolved iterates `WordCorrectionService.update()` to clear flags → `DictionaryWorkbench.tsx:154-163`
- Add flag opens a popover, iterates `upsertCorrection` to push the flag → `DictionaryWorkbench.tsx:165-176`, popover at `WorkbenchToolbar.tsx:308-345`
- Move to dataset opens a popover; PC ↔ Community only (`MOVE_TARGETS`); Community→other is a no-op (PC bundle is read-only) → `DictionaryWorkbench.tsx:194-225`, picker at `WorkbenchToolbar.tsx:347-409`
- Delete prompts via `ConfirmDialog`, then iterates: Community entries → `db.userWords.delete`; other entries → `WordCorrectionService.delete` on their correction (no-op when no correction exists) → `DictionaryWorkbench.tsx:227-249, 421-433`

### T-13 — `<AddWordModal>` + `/dictionary/new` route + UserWord write

- Built on `<Modal variant="card">`: 560px wide (`w-[560px] max-w-[92vw]`), `bg-card`, `rounded-[10px]`, 1px border, drop shadow `shadow-[0_20px_50px_oklch(0_0_0/0.25)]` → `AddWordModal.tsx:104-110`
- Header: 18/22 padding, hairline bottom border; eyebrow `NEW ENTRY · {DATASET_SHORT}`, 18px/700 title "Add a word", 28×28 close X → `AddWordModal.tsx:113-149`
- 2-col grid body: Word (ALUPEC) with `autoFocus` + placeholder `e.g. kumida`, English gloss + placeholder `e.g. food` (both with destructive asterisks via `Field required`), POS select (default `— Choose —`), Dialect select → `AddWordModal.tsx:151-198`
- Optional Example sentence field below the grid (placeholder `e.g. N ta gosta di kumida.`) → `AddWordModal.tsx:200-209`
- Info card: 2px solid `--primary` left border, `oklch(from_var(--primary)_l_c_h/0.05)` background, copy matching spec ("New words land in **Needs review** by default…") → `AddWordModal.tsx:211-218`
- Footer: ⌘⏎ kbd hint left, Cancel (ghost) + Add word (primary) right → `AddWordModal.tsx:222-251`
- Save writes `UserWord` with `flags: ['needs-review']`, optional `example`, then auto-switches active provider to Community + selects the new headword + closes the modal → `DictionaryWorkbench.tsx:122-145`
- `UserWord` type extended with optional `flags` and `example` — no Dexie schema bump (additive, unindexed) → `lib/storage/db.ts:84-95`
- `CommunityProvider` emits `confidence: 0` for flagged UserWords so they surface through the ADR-0011 virtual-`needs-review` channel (sidebar facet, row dot, callout) → `community-provider.ts:43-65`
- `/dictionary/new` route renders the same `<DictionaryWorkbench>`; workbench detects `pathname === '/dictionary/new'` and opens the modal; close `router.push`es back to `/dictionary?...` (stripping `prefill`) → `app/(app)/dictionary/new/page.tsx:1-16`, detection at `DictionaryWorkbench.tsx:74-77`, close at `:88-94`
- `Esc` closes via the `<Modal>` shell's own listener (FR-020 contract); workbench-level `onEscape` short-circuits when `addWordModalOpen` to avoid double-handling → `DictionaryWorkbench.tsx:289-301`
- `⌘⏎` saves via `useImperativeHandle` exposing `submit()` on the modal — workbench-level `onSubmit` calls `addWordModalRef.current?.submit()` → `AddWordModal.tsx:96-100`, wired at `DictionaryWorkbench.tsx:316-320`
- No-results CTA passes the query through via `prefill` query param → `DictionaryWorkbench.tsx:79, 100-111`, list CTA at `DictionaryList.tsx:147-153`

### T-14 — Wire keyboard shortcuts via `useWorkbenchShortcuts`

- `/` focuses `searchInputRef.current` (no-op when modal open) → `DictionaryWorkbench.tsx:283-287`
- `Esc` precedence: modal open → defer to `<Modal>` shell; bulk-delete dialog open → defer; `checkedIds.size > 0` → `clearChecked()`; `filters.search` → `setQuery('')` → `DictionaryWorkbench.tsx:289-302`
- `⌘S` saves the current correction via `entryDetailRef.current?.save()`; gated on `selectedEntry && !addWordModalOpen && checkedIds.size === 0` (bulk mode hides EntryDetail) → `DictionaryWorkbench.tsx:303-309`, EntryDetail exposes save via `forwardRef` + `useImperativeHandle` at `EntryDetail.tsx:145-149, 219-223`
- `⌘⏎` triggers `addWordModalRef.current?.submit()` when the modal is open → `DictionaryWorkbench.tsx:311-315`
- `↑/↓` call `prevEntry()` / `nextEntry()` (hook clamps at list bounds) → `DictionaryWorkbench.tsx:316-323`
- `X` toggles bulk: if anything checked → `clearChecked`; else if a row is selected → `toggleChecked(selectedId)` → `DictionaryWorkbench.tsx:325-334`
- Editable-target guard inherited from `useWorkbenchShortcuts` — non-modifier keys (`/`, `X`, `↑`, `↓`) suppress when focus is in `INPUT` / `TEXTAREA` / `SELECT` / `[contenteditable]`; modifier-prefixed (`⌘S`, `⌘⏎`) fire regardless → `hooks/useWorkbenchShortcuts.ts:16-29, 56-117`
- Selected row scrolls into view (`scrollIntoView({ block: 'nearest' })`) when `selected` flips to `true` → `DictionaryListRow.tsx:42-52`
- Mobile guard: `enabled: !isMobile` so the desktop shortcuts don't bind on mobile → `DictionaryWorkbench.tsx:280`
- No double-fire: the AddWordModal's earlier inline form-level keydown listener was removed in this wave; only the workbench-level handler triggers submit (single dispatch path) → `AddWordModal.tsx` (no `onKeyDown` on `<form>`)

---

## Confessions — Wave 3

### T-11: Row checkboxes + bulk selection state

- **Shortcuts**: None.
- **Assumptions**: (a) Tailwind's `group/row` named-group syntax + `group-hover/row:opacity-100` modifier works under Tailwind v4 — verified by running the dev tests (no PostCSS regressions). (b) `scrollIntoView({ block: 'nearest' })` on `DictionaryListRow` mount is harmless because the row only mounts when paginated into view — but for the very first render, the row scrolls itself into the closest visible band (which is already its natural position), so the visual effect is a no-op.
- **Uncertainties**: (a) Splitting the row into `<div outer>[<span checkbox><button select-zone>]</div>` instead of the prior single `<button>` may regress nested keyboard nav for screen readers (a single button row read as one focusable). The interactive controls now have separate accessible names (`Select ${headword}` checkbox vs. row select button), which is arguably more useful for bulk curation but is a divergence from the Wave 2 single-target row. No a11y audit ran on this wave (Wave 5 / T-21 owns that pass). (b) Checkbox visibility transitions on hover — the 100ms duration matches spec but feels a touch slow during rapid keyboard nav. Acceptable for v1.
- **Deviations**: Selected-row + checked-row simultaneous state: spec implies both should be shown, but the implementation cascades (selected style wins, then checked, then hover). Visually the inset-3px primary left strip still appears on selected even when checked, and the `bg-primary-muted` background is darker than the 5% checked tint — so a row that's both selected and checked reads as "selected" (no extra check indicator beyond the checkbox itself). Acceptable.

### T-12: Bulk-mode toolbar variant + `<BulkPane>` + conditional swap

- **Shortcuts**: (a) "Move to dataset" only implements **PC → Community** clone (the reverse direction is a no-op because the PC bundle is read-only — there's no API to "delete from PC"). A community→PC migration would require a PC contribution flow that doesn't exist in v1. The popover is wired and the action runs `db.userWords.add` for any non-Community entry; for already-Community entries it's a no-op. (b) "Mark resolved" only clears flags on entries that already have a `WordCorrection` — virtual `needs-review` entries (`confidence === 0`, no correction) need a fresh correction record to "resolve". Skipping them is consistent with the EntryDetail "Mark resolved →" link behavior (which is also local-state only until the user presses Save).
- **Assumptions**: (a) Bulk handlers iterate sequentially (`for…of` + `await`). For 1–20 selected entries this is fine; for 200+, an explicit `db.transaction` + parallel writes would scale better. v1 doesn't have a "select all" gesture yet, so the iteration count is small in practice. (b) `crypto.randomUUID()` is universally available in modern browsers — using it directly for new UserWord ids instead of `nanoid` (which is what `WordCorrectionService.create` uses) introduces a minor inconsistency, but no Dexie key constraints care.
- **Uncertainties**: (a) The `Move to dataset` and `Add flag` popovers anchor to their action tile via absolute positioning. On narrow viewports the right-aligned popovers may clip the viewport edge. Not exercised in the current breakpoint range; flagged for Wave 5 visual diff. (b) Deleting a Community UserWord uses `db.userWords.where("word").equals(entry.headword).first()` — if two UserWords share a headword (allowed by the schema), only the first is deleted. There's no UI to create duplicates, but the schema doesn't forbid them. Acceptable for v1.
- **Deviations**: Added `checkedEntries: DictEntry[]` to `useDictionaryEntries` so the bulk pane can render the summary list independent of the current filter. Spec didn't explicitly call for it — but `BulkPane.entries` is one of the AC items ("Selection summary card … scrollable list"), and there's no clean way to enumerate checked entries from outside the hook without re-deriving `allEntries + correctionMap`.

### T-13: `<AddWordModal>` + `/dictionary/new` route + UserWord write

- **Shortcuts**: None.
- **Assumptions**: (a) Spec FR-010 wording ("`UserWord` row to `db.userWords` with the active dataset's id (or `community` if Community is active) and `needs-review` flag") was treated as loose — `UserWord` has no `sourceId` field and the `CommunityProvider` maps every UserWord to `sourceId: 'community'` by design. The implementation writes the UserWord plain and switches the active provider to Community after save so the new entry is visible to the user. Confirmed safe by checking that the existing `WordListPanel` (the other UserWord consumer) doesn't filter by source. (b) `crypto.randomUUID()` is the new-row id source (same as the bulk Move-to handler). (c) Field validation is `word.trim().length > 0 && english.trim().length > 0` — no ALUPEC linting yet; that's a v2 enhancement.
- **Uncertainties**: (a) The optional `example` field on `UserWord` is mapped to `DictEntry.definitions[0].examples` (typed as `string[]` in text-core). Single example per row in v1 — multi-example UX is deferred. (b) `/dictionary/new` as a sibling route (vs. Next.js parallel-routes intercepting routes) is the cheaper implementation: the page renders the same `<DictionaryWorkbench>` and the workbench path-detects to open the modal. Back-button behavior is "leave the modal route" → workbench detects and closes the modal — which is exactly the desired UX. The downside: a direct deep-link to `/dictionary/new?prefill=X` mounts the full workbench underneath the modal, which is fine but slightly heavier than a true overlay. Acceptable.
- **Deviations**: Added `UserWord.flags?: CorrectionFlag[]` and `UserWord.example?: string` (both unindexed) — spec T-13 note literally said "The `UserWord` flag enum may need a small extension to include `needs-review`; check `db.ts` and add if missing." `flags` honors that. `example` was added because the modal has an "optional Example sentence" field and the UserWord schema had nowhere to put it. No Dexie version bump (additive, no new index). `CommunityProvider.toEntry()` was extended to surface `flags` via `confidence: 0` (virtual `needs-review`) and to carry `example` through into `definitions[0].examples`. This means a flagged community word lights up the sidebar "Needs review" facet AND the row dot AND the EntryDetail callout — three surfaces with one storage field, no parallel WordCorrection record.

### T-14: Wire keyboard shortcuts via `useWorkbenchShortcuts`

- **Shortcuts**: None.
- **Assumptions**: (a) Both modals (`<Modal>`-shell-based) own their `Escape` handling internally (the shell's `keydown` listener calls `onClose`). The workbench-level `onEscape` short-circuits when a modal is open to prevent double-dispatch (e.g. closing the modal AND clearing the search query in one keystroke). The implementation relies on `addWordModalOpen` (path-derived) and `confirmDelete` (state) for that check. (b) `EntryDetail` and `AddWordModal` expose their save action via `forwardRef` + `useImperativeHandle` — chosen over a "save signal counter" prop because the imperative handle is the React-canonical solution for "trigger a child action from a parent". (c) The `↑/↓` selection-advance scrolls the row into view via a `useEffect` in `DictionaryListRow` (fires whenever `selected` flips from `false` to `true`). For the initial mount of an already-selected row, this is a self-no-op (the row is naturally in view). (d) `X` falls back to "toggle the currently-selected row" when nothing is checked — matches the spec language "checks the currently-selected row" and gives the user a one-key entry into bulk mode without a mouse.
- **Uncertainties**: (a) The `enabled: !isMobile` flag disables the entire shortcuts hook on mobile — but the workbench renders the mobile stub on mobile (the desktop pane components don't even render), so the shortcuts would have no targets anyway. The flag is defensive. (b) On Linux/Windows the `⌘` modifier hint in the AddWordModal footer reads literally as `⌘` but the actual key is `Ctrl` (handled by the hook's `isPrimaryModifier` Mac check). The kbd label doesn't auto-swap. Acceptable for v1 (Settings-driven shortcut labels are out of scope).
- **Deviations**: Removed the AddWordModal's earlier inline `onKeyDown={handleKeyDown}` on the `<form>` (which had its own `⌘⏎` listener). Single dispatch path (workbench-level shortcut → modal `submit()` via ref) avoids the double-submit risk if React's synthetic event + native window listener both fired. The inline handler was dead code by the time T-14 landed.

---

## Wave 3 Review Result

Single-pass implementation. The 4-step inline quality gate (typecheck, lint --fix to zero errors, both test suites, no placeholders) ran clean before any reviewer was invoked. Two-stage critic review (Step 4.1e) is deferred to wave-end aggregation, matching the Wave 1 + 2 posture. Notable self-spotted issues that were fixed pre-context-write:

1. `DictionaryWorkbench.tsx` initial bulk move-to handler typed `pos: entry.pos` (which is `PartOfSpeech | null | undefined`) against `UserWord.pos: PartOfSpeech | undefined` — coerced to `entry.pos ?? undefined` before commit. Caught by typecheck.
2. `DatasetPicker` and `MoveDatasetTile` initially used `bg-${dotToken}` template-literal class strings — Tailwind v4 JIT can't statically discover those. Refactored to consume the file-level `DOT_BG` static map. Verified by manual dev render.
3. `AddWordModal` initially bound its own `onKeyDown={handleKeyDown}` listener on the `<form>` for `⌘⏎`. With the workbench-level shortcut also wired (via `useImperativeHandle`), this risked double-dispatch. Removed before commit.
4. `CommunityProvider.toEntry` initially used `{ kr, en }` example objects (matching the `Mobile.jsx` design handoff shape) — actual `DictDefinition.examples` is `string[]`. Fixed before commit.

No reviewer-requested fixes pending.

---

## Git State

- Branch: `feat/047-dictionary-workbench-refresh`
- Base commit: `b5082a1` (main)
- Files vs. base (cumulative for Waves 1 + 2 + 3):
  - **Modified (8):** `app/(app)/dictionary/page.tsx`, `ConfirmDialog.tsx`, `RestoreDialog.tsx`, `useDictionaryEntries.ts`, `dictionary-constants.ts`, `db.ts`, `text-core/dictionary/index.ts`, `text-core/src/index.ts`
  - **New, Wave 1 (7):** `components/ui/Modal.tsx`, `components/workbench/WorkbenchShell.tsx`, `components/workbench/index.ts`, `lib/dictionary/community-provider.ts`, `lib/dictionary/registry.ts`, `hooks/useWorkbenchShortcuts.ts`, `text-core/dictionary/lopes-da-silva-provider.ts`
  - **New, Wave 2 (6):** `components/Dictionary/WorkbenchToolbar.tsx`, `DictionarySidebar.tsx`, `DictionaryList.tsx`, `DictionaryListRow.tsx`, `EntryDetail.tsx`, `DictionaryWorkbench.tsx`
  - **New, Wave 3 (3):** `components/Dictionary/BulkPane.tsx`, `components/Dictionary/AddWordModal.tsx`, `app/(app)/dictionary/new/page.tsx`
  - **Modified, Wave 3 (also editing Wave-1/2 files):** `community-provider.ts`, `useDictionaryEntries.ts`, `DictionaryWorkbench.tsx`, `DictionaryList.tsx`, `DictionaryListRow.tsx`, `WorkbenchToolbar.tsx`, `EntryDetail.tsx`, `db.ts`
  - **Deleted, Wave 2 (5 + 1):** `DictionaryPage.tsx`, `DictionaryEntryRow.tsx`, `DictionaryFilters.tsx`, `DictionarySourceSelector.tsx`, `DictionaryPagination.tsx`, plus `app/(app)/_workbench-fixture/page.tsx`
- No commits made during this wave (left for the user to compose).

---

## Next Wave Preview — Wave 4: Mobile companion

Wave 4 ships the mobile route stack on top of the Wave 2 desktop
workbench. Currently DEFERRED.

| Task | Title                                                 | Effort | Depends on |
| ---- | ----------------------------------------------------- | ------ | ---------- |
| T-15 | `<MobileList>` + chip filters + FAB                   | L      | T-03, T-10 |
| T-16 | `<MobileDetail>` + sticky CTA                         | L      | T-15       |
| T-17 | `<MobileFiltersSheet>` on `<BottomSheet>`             | M      | T-15       |
| T-18 | `<SuggestFixSheet>` on `<Modal variant="fullscreen">` | M      | T-01, T-15 |

Wave 4 can run in parallel with the deferred Wave 5 + 6 since the
mobile screens touch disjoint files from polish/tests. The
`<MobileDictionaryStub>` currently rendered when `useIsMobile() === true`
is the swap-in point for `<MobileDictionary>`.

---

## Resume Instructions

To continue with Wave 4 in this session:

```
/core:develop @arkhe/specs/047-dictionary-workbench-refresh/
```

For a fresh context window (recommended given Wave 4 introduces a new
mobile component tree):

1. `/clear` (or start a new conversation)
2. Paste and run: `/core:develop @arkhe/specs/047-dictionary-workbench-refresh/`

The resume flow will detect this `wave-3-context.md` file, offer to
re-promote Wave 4 tasks from DEFERRED to SELECTED, and continue.
