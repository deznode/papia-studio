# Dictionary Workbench Refresh Implementation Plan

**Spec:** 047-dictionary-workbench-refresh
**Created:** 2026-05-28
**Architecture:** Option A-prime — direct replace-in-place with `<WorkbenchShell>` extraction

---

## Overview

Recreate the design handoff (`.claude-design/design_handoff_dictionary/`) on top of the existing dictionary data layer (provider registry + Peace Corps provider + Dexie `wordCorrections` from spec 025). The current `DictionaryPage.tsx` is replaced in-place. State remains in an extended `useDictionaryEntries` hook. Layout is composed via a new generic `<WorkbenchShell>` primitive (3-pane CSS Grid with named slots) — dictionary-specific panes plug into the shell as slot content. This minimizes new abstraction while leaving the shell available for the next workbench surface (glossary, version-history) without forcing premature headless-composition decisions.

---

## Design Assets

**Source:** User provided (existing designs)
**Reference path:** `.claude-design/design_handoff_dictionary/`

- `README.md` — high-fidelity spec
- `Dictionary.html` — interactive prototype, 5 desktop artboards + 4 mobile screens
- `papia/VariantTwo.jsx` — selected direction (JSX reference, do not copy verbatim)
- `papia/Mobile.jsx` — mobile screens reference
- `papia/entries.js` — 25-entry fixture (sampled from PC)

**Status:** Ready
**Fidelity:** High. Pixel-perfect target using existing tokens in `globals.css`.

---

## Technical Architecture

### Component Structure

```
DictionaryPage (route container, server component shell)
└── DictionaryWorkbench (client, owns hook)
    ├── (md+ desktop)
    │   ├── <WorkbenchToolbar bulkMode={…}/>
    │   └── <WorkbenchShell                          ← reusable primitive
    │           sidebar={<DictionarySidebar/>}
    │           list   ={<DictionaryList/>}
    │           detail ={ checkedIds.size > 0
    │                     ? <BulkPane/>
    │                     : <EntryDetail/> }
    │        />
    │   └── <AddWordModal/>  (rendered when modal === 'add')
    │
    └── (below md mobile)
        └── <MobileDictionary>
            ├── (route: list)    <MobileList/>      + <MobileFiltersSheet/> (BottomSheet)
            ├── (route: detail)  <MobileDetail/>    + sticky CTA
            └── (route: fix)     <SuggestFixSheet/> (full-screen modal via <Modal/>)


<WorkbenchShell> primitive (new in packages/skrebe-web/src/components/workbench/):
   props: { toolbar?, sidebar, list, detail, className? }
   layout:
     [ toolbar (44px, hairline bottom) — optional ]
     [ sidebar 236px | list 360px | detail 1fr ] grid, full remaining height
   purpose:
     Reusable structural shell for any 3-pane workbench surface
     (next consumers: glossary, version-history). Carries NO domain logic.

<Modal> primitive (extracted from ConfirmDialog):
   headless overlay + card + Escape close + focus trap + aria-modal
   consumers: ConfirmDialog (refactored), RestoreDialog (refactored),
              AddWordModal (new), SuggestFixSheet (full-screen variant)
```

### Data Flow

1. **Route mount** (`/dictionary`) → `<DictionaryPage>` (Server Component shell) renders `<DictionaryWorkbench>` (Client Component).
2. **`<DictionaryWorkbench>`** instantiates the (extended) `useDictionaryEntries()` hook, which:
   - Reads URL params (`?q`, `?selectedId`, legacy `?word`/`?source`) on first render via `useSearchParams()`.
   - Initializes `query`, `selectedId`, `activeProvider` from URL; filters/page from React state.
   - Subscribes to `db.wordCorrections` via `useLiveQuery` (existing) and `db.userWords` via the new `CommunityProvider`.
3. **User interactions** mutate hook state:
   - Sidebar filter clicks → React state only
   - List search input → React state + `router.replace(?q=…)` (debounced 120ms)
   - List row click → `setSelectedId(id)` + `router.replace(?selectedId=…)`
   - Row checkbox → `setCheckedIds(...)` (no URL write); non-empty `checkedIds` triggers bulk mode
   - Toolbar "+ Add word" → `router.replace(/dictionary/new)` opens `<AddWordModal>`; close returns to `/dictionary` preserving `q` and `selectedId`
4. **Save paths:**
   - `<EntryDetail>` save → `WordCorrectionService.update()` or `.create()` (existing service unchanged)
   - `<AddWordModal>` save → write `UserWord` to `db.userWords` (existing table); `CommunityProvider` picks it up via `useLiveQuery`
   - `<BulkPane>` bulk action → batch write through `WordCorrectionService`
5. **Mobile path:** `<DictionaryWorkbench>` checks `useIsMobile()` (768px). When true, renders `<MobileDictionary>` instead of `<WorkbenchShell>` — same hook, different layout.

### Key Files

#### Create

| File                                                                          | Purpose                                                                                                       |
| ----------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| `packages/skrebe-web/src/components/workbench/WorkbenchShell.tsx`             | **Generic** 3-pane CSS Grid primitive. Domain-free.                                                           |
| `packages/skrebe-web/src/components/workbench/index.ts`                       | Public re-exports for the workbench primitive(s).                                                             |
| `packages/skrebe-web/src/components/ui/Modal.tsx`                             | Headless modal shell extracted from `ConfirmDialog`.                                                          |
| `packages/skrebe-web/src/components/Dictionary/DictionaryWorkbench.tsx`       | Top-level container: owns `useDictionaryEntries`, swaps desktop/mobile.                                       |
| `packages/skrebe-web/src/components/Dictionary/WorkbenchToolbar.tsx`          | 44px toolbar with dataset pill, progress bar, Export/+Add. Bulk-mode variant.                                 |
| `packages/skrebe-web/src/components/Dictionary/DictionarySidebar.tsx`         | 236px filter pane: datasets, flags, POS, A–Z grid, tip card.                                                  |
| `packages/skrebe-web/src/components/Dictionary/DictionaryList.tsx`            | 360px list pane: search bar, meta row, rows, prev/next footer.                                                |
| `packages/skrebe-web/src/components/Dictionary/DictionaryListRow.tsx`         | Single row (selectable + checkbox-on-hover). Derived from current `DictionaryEntryRow`.                       |
| `packages/skrebe-web/src/components/Dictionary/EntryDetail.tsx`               | Right pane: hero, flag callout, form, chips, notes, examples, activity, sticky save.                          |
| `packages/skrebe-web/src/components/Dictionary/BulkPane.tsx`                  | Bulk action pane (replaces `EntryDetail` when `checkedIds.size > 0`).                                         |
| `packages/skrebe-web/src/components/Dictionary/AddWordModal.tsx`              | Add-word modal on `<Modal>` shell.                                                                            |
| `packages/skrebe-web/src/components/Dictionary/mobile/MobileDictionary.tsx`   | Mobile route switch.                                                                                          |
| `packages/skrebe-web/src/components/Dictionary/mobile/MobileList.tsx`         | Mobile list screen.                                                                                           |
| `packages/skrebe-web/src/components/Dictionary/mobile/MobileDetail.tsx`       | Mobile detail screen + sticky CTA.                                                                            |
| `packages/skrebe-web/src/components/Dictionary/mobile/MobileFiltersSheet.tsx` | Mobile filters via `BottomSheet`.                                                                             |
| `packages/skrebe-web/src/components/Dictionary/mobile/SuggestFixSheet.tsx`    | Mobile suggest-a-fix sheet via `<Modal>` full-screen variant.                                                 |
| `packages/text-core/src/dictionary/lopes-da-silva-provider.ts`                | Stub provider (0 entries).                                                                                    |
| `packages/skrebe-web/src/lib/dictionary/community-provider.ts`                | `CommunityProvider` wrapping `db.userWords`. Lives in skrebe-web (not text-core) because it depends on Dexie. |
| `packages/skrebe-web/src/hooks/useWorkbenchShortcuts.ts`                      | Centralizes `/`, `Esc`, `⌘S`, `⌘⏎`, `↑/↓`, `X` handlers as a single keydown listener.                         |

#### Modify

| File                                                                | Change                                                                                                                                                                                                               |
| ------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `packages/skrebe-web/src/app/(app)/dictionary/page.tsx`             | Render `<DictionaryWorkbench>` instead of `<DictionaryPage>` (which is deleted).                                                                                                                                     |
| `packages/skrebe-web/src/hooks/useDictionaryEntries.ts`             | Add `selectedId`, `checkedIds`, `flagFilter: {review, ocr, nonalupec}` (replaces `flagsOnly: boolean`). Add `nextEntry` / `prevEntry` selection helpers. Expose `progress` ({clean, needsReview}). Read URL on init. |
| `packages/skrebe-web/src/lib/dictionary-constants.ts`               | Add the new dataset metadata (LdS, Community) + flag-to-token color map.                                                                                                                                             |
| `packages/text-core/src/dictionary/registry.ts`                     | Register `LopesDaSilvaProvider` and (skrebe-side) `CommunityProvider` via a factory variant exported from skrebe-web.                                                                                                |
| `packages/skrebe-web/src/components/ui/ConfirmDialog.tsx`           | Refactor to consume `<Modal>` shell (no API change).                                                                                                                                                                 |
| `packages/skrebe-web/src/components/RestoreDialog.tsx`              | Refactor to consume `<Modal>` shell (no API change).                                                                                                                                                                 |
| `packages/skrebe-web/src/components/Settings/DictionarySection.tsx` | Verify Browse-tab links still resolve under hybrid URL (`?word=X` → mapped to selectedId on mount). No code change expected; verification only.                                                                      |

#### Delete

| File                                                                         | Reason                                                                                  |
| ---------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| `packages/skrebe-web/src/components/Dictionary/DictionaryPage.tsx`           | Replaced by `DictionaryWorkbench`. Inline edit form migrates into `EntryDetail`.        |
| `packages/skrebe-web/src/components/Dictionary/DictionaryEntryRow.tsx`       | Inline edit form moves into `EntryDetail`; row simplifies into `DictionaryListRow`.     |
| `packages/skrebe-web/src/components/Dictionary/DictionaryFilters.tsx`        | POS/dialect/flag rendering moves into `DictionarySidebar` sections.                     |
| `packages/skrebe-web/src/components/Dictionary/DictionarySourceSelector.tsx` | Becomes the Datasets section inside `DictionarySidebar`.                                |
| `packages/skrebe-web/src/components/Dictionary/DictionaryPagination.tsx`     | Simplified prev/next is inlined in `DictionaryList`; ellipsis variant no longer needed. |

(`DictionaryExport.tsx` survives — slots straight into `<WorkbenchToolbar>`.)

---

## Implementation Phases

### Phase 1: Foundation (state + primitives)

- Extract `<Modal>` shell from `ConfirmDialog`; refactor `ConfirmDialog` + `RestoreDialog` onto it. No behavior change.
- Build `<WorkbenchShell>` primitive (slots: `toolbar`, `sidebar`, `list`, `detail`). Pure CSS Grid wrapper; tested with a fixture in Storybook-style harness (or inline test fixtures if Storybook is absent).
- Extend `useDictionaryEntries` hook:
  - Add `selectedId`, `checkedIds`, `flagFilter` object (3 booleans), `progress` derived value, `nextEntry`/`prevEntry` helpers.
  - Read `?q`, `?selectedId`, and legacy `?word`/`?source` on init via `useSearchParams()`.
  - Add `setQuery` that calls `router.replace` (debounced 120ms via a small helper).
- Build `LopesDaSilvaProvider` stub (text-core) and `CommunityProvider` (skrebe-web, Dexie-backed).
- Add `useWorkbenchShortcuts` hook (single keydown listener; takes callbacks).

### Phase 2: Desktop workbench (states 1–3)

- `<WorkbenchToolbar>` (without bulk variant first).
- `<DictionarySidebar>` (5 sections).
- `<DictionaryList>` + `<DictionaryListRow>` (search, meta, rows, footer; no checkboxes yet).
- `<EntryDetail>` (hero, form, chips, notes, examples + activity empty-states, sticky save). Wire save through `WordCorrectionService`.
- `<DictionaryWorkbench>` shell that swaps to `<MobileDictionary>` via `useIsMobile()` — the mobile component is a stub at this stage.
- Replace `/dictionary` route's render target. Smoke states 1 (Browse), 2 (Search active), 3 (No results).

### Phase 3: Bulk mode + add-word modal (states 4–5)

- Add row checkboxes + selection state to `<DictionaryListRow>` + `<DictionaryList>`.
- Bulk-mode variant of `<WorkbenchToolbar>`.
- `<BulkPane>` and the desktop conditional swap (`checkedIds.size > 0` → `BulkPane`, else `EntryDetail`).
- `<AddWordModal>` on `<Modal>` shell; wire `UserWord` write through Dexie; route via `/dictionary/new`.
- Wire keyboard shortcuts (`/`, `Esc`, `⌘S`, `⌘⏎`, `↑/↓`, `X`) via `useWorkbenchShortcuts`.

### Phase 4: Mobile companion (FR-011 → FR-015)

- `<MobileDictionary>` route stack (list / detail / fix).
- `<MobileList>` + chip filters + FAB.
- `<MobileDetail>` + sticky CTA + IPA-empty-state (button disabled when `pronunciation` absent).
- `<MobileFiltersSheet>` on existing `<BottomSheet>`.
- `<SuggestFixSheet>` on `<Modal>` (full-screen variant).

### Phase 5: Polish, theme verification, regression sweep

- Dark mode pass — every new component verified against `.dark` class.
- Backward-compat verification — `?word=X&source=Y` URLs from the Settings Browse tab still land on the correct entry.
- Keyboard shortcut audit — no collisions with existing app shortcuts (editor uses CodeMirror; dictionary doesn't, so the `window` keydown pattern is safe).
- Accessibility pass — focus rings, `aria-modal`, focus trap on modal/sheet, `aria-live` on search result count, faded A–Z letters `aria-disabled`.
- Visual diff vs. handoff `Dictionary.html` — toolbar, sidebar, list, detail, bulk, modal, mobile screens. Use `playwright:playwright-cli` for screenshots; manual pixel compare against the handoff HTML.

---

## Dependencies & Risks

### Dependencies

- `@papia/text-core` rebuild required (`pnpm build:core`) after `LopesDaSilvaProvider` lands.
- No new npm dependencies.
- Reuses `BottomSheet` (mobile filters/fix), `useIsMobile`, `AppHeader`, `WordCorrectionService`, `DictionaryExport`, `useLiveQuery` (Dexie subscription).
- The to-be-extracted `<Modal>` is a single-file change consumed by two existing dialogs (`Confirm`, `Restore`) — both have lightweight props and no behavior change is expected.

### Risks

| Risk                                                                                                                                                                          | Mitigation                                                                                                                                                                                                                                                      |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| URL hybrid behaves differently than React-only state under back-button navigation.                                                                                            | Use `router.replace` (not `push`) for `?q` + `?selectedId` writes so navigations don't accumulate history entries. Manual back-button smoke in Phase 5.                                                                                                         |
| Extracting `<Modal>` regresses `ConfirmDialog` / `RestoreDialog` callers.                                                                                                     | Refactor incrementally: extract shell first, port `ConfirmDialog` second, port `RestoreDialog` third. Each as a separate commit. Existing `confirm-dialog.test.ts` (if present) gates regression.                                                               |
| `<WorkbenchShell>` over-extracts and forces glossary/version-history into a 3-pane mold they don't want.                                                                      | Keep the shell prop-driven and small (~40 LOC, only takes slots — no state, no layout opinions beyond the grid). If glossary wants a 2-pane layout, it can ignore the shell entirely.                                                                           |
| Mobile FAB collides with sticky "Suggest a fix" CTA on detail.                                                                                                                | FAB only renders on the list screen, not the detail screen (per handoff). Code-review check.                                                                                                                                                                    |
| `?v=2`-style staged rollout was rejected — full replacement could regress real users if a state path is missed.                                                               | Manual smoke checklist in Phase 5 (search, A–Z, dialect filter, flag filter, edit a correction, export patch). Smoke against the existing skrebe-web preview deploy before merge.                                                                               |
| `CommunityProvider` Dexie subscription is async, but `DictionaryProvider.listEntries()` is synchronous.                                                                       | `CommunityProvider` holds a snapshot updated by a `useLiveQuery` consumer; the provider's `listEntries` returns the current snapshot. The hook that wraps the registry refreshes when the snapshot changes. Document this lifecycle in `community-provider.ts`. |
| The 3-flag facet split (`flagFilter: {review, ocr, nonalupec}`) breaks the existing virtual "needs-review for `confidence === 0` entries" behavior in `useDictionaryEntries`. | Carry the virtual `needs-review` branch unchanged when `flagFilter.review === true` — the rewrite preserves the ADR-0011 Phase 0 behavior (755 confidence:0 entries surface through the warning filter).                                                        |
| Mobile audio play button calls a hook that doesn't exist (`useAudioPlayback`) — but no PC entries have `pronunciation`.                                                       | Disable the button entirely when `pronunciation` is empty (FR-013). The hook is a stub that wraps `new Audio().play()`; only built if/when pronunciation data lands.                                                                                            |

---

## Decision Rationale

**Selected Approach:** Option A-prime — replace-in-place + `<WorkbenchShell>` primitive extraction.

**Alternatives Considered:**

1. **Option A (replace-in-place, no shell extraction)** — Cheapest now, but rework when the second consumer arrives. User confirmed glossary + version-history are coming soon, so the rework is near-term.
2. **Option B (side-by-side `?v=2` rollout)** — Adds three PRs and code-path duplication. `/dictionary` doesn't have the traffic or risk profile to warrant staged rollout; rejected.
3. **Option C (full headless workbench primitives + context)** — Commits to slot composition + context-based state from a single example. Risk of guessing wrong about what's shared until a real second consumer exists. Rejected as premature.

**Key Factors:**

- The 3-pane CSS Grid layout IS genuinely universal (handoff uses it; future workbench surfaces will share it). Extracting the shell is ~40 LOC of zero-state structural wrapping — clear ROI.
- Pane CONTENTS (dictionary's datasets/A–Z grid, glossary's term pairs, version-history's snapshot timeline) and state shapes differ enough that headless slot composition would be a guess. Defer until a real second consumer reveals what the abstraction should be.
- Container/presenter is the established skrebe-web pattern; introducing context-based composition only here adds cognitive overhead for marginal benefit.
- Rollback for direct replace-in-place is "revert the PR" — adequate for this surface's traffic.

---

## Research References

**Topic:** N/A — research skipped. The handoff README + `Dictionary.html` are themselves the research artifact (high-fidelity design with stated interaction semantics, all five desktop states, four mobile screens, token mapping, and component naming guidance).

**Source:** Skipped at Step 2a-res gate.

---

## ADR / RFC

None. No escalation triggers fired (no DB schema bump, no security changes, no breaking API change, no new service/module beyond the workbench shell which is a single-file primitive, no perf-critical algorithm changes). Spec.md + plan.md are sufficient.
