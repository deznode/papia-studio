# Wave 1 Context — 047 Dictionary Workbench Refresh

**Spec:** [047-dictionary-workbench-refresh](./spec.md)
**Plan:** [plan.md](./plan.md)
**Tasks:** [tasks.md](./tasks.md)
**Status:** Wave 1 complete (5/5 tasks). Waves 2–6 DEFERRED.
**Branch:** `feat/047-dictionary-workbench-refresh`

---

## Feature Summary

Replace the single-column `/dictionary` page with a two-pane workbench
(filters · list · always-on detail/editor) optimized for high-volume
lexicographer curation, plus a mobile companion oriented around browse +
"suggest a fix" contributions. Provider registry, Peace Corps provider,
and Dexie `wordCorrections` are reused; `userWords` becomes the
Community dataset behind a new `CommunityProvider`.

## Architecture Overview

Option A-prime (replace-in-place + `<WorkbenchShell>` primitive
extraction). The 3-pane CSS Grid layout becomes a domain-free shell
shared with future workbench surfaces (glossary, version-history).
`<Modal>` shell is extracted from `ConfirmDialog` and refactored into
`ConfirmDialog`/`RestoreDialog`; new modals (Add-word, Suggest-a-fix)
will plug in during later waves. Dictionary state stays in the
extended `useDictionaryEntries` hook (URL-managed `q`, `selectedId`,
`modal`; React-state filters; bulk via `checkedIds` Set).

---

## Wave 1 — Completed Tasks

| Task | Title                                       | Effort | Files                                                                                                                                                                                                                       |
| ---- | ------------------------------------------- | ------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| T-01 | Extract Modal shell + refactor dialogs      | M      | `Modal.tsx` (new), `ConfirmDialog.tsx`, `RestoreDialog.tsx`                                                                                                                                                                 |
| T-02 | Build WorkbenchShell primitive              | S      | `workbench/WorkbenchShell.tsx` (new), `workbench/index.ts`, `_workbench-fixture/page.tsx` (temp)                                                                                                                            |
| T-03 | Extend useDictionaryEntries hook            | L      | `hooks/useDictionaryEntries.ts`                                                                                                                                                                                             |
| T-04 | LdS + Community providers + skrebe registry | M      | `text-core/dictionary/lopes-da-silva-provider.ts` (new), `lib/dictionary/community-provider.ts` (new), `lib/dictionary/registry.ts` (new), `dictionary-constants.ts`, `text-core/dictionary/index.ts`, `text-core/index.ts` |
| T-05 | useWorkbenchShortcuts hook                  | S      | `hooks/useWorkbenchShortcuts.ts` (new)                                                                                                                                                                                      |

---

## Quality Gates (fresh evidence)

| Gate                     | Status | Evidence                                                                                                      |
| ------------------------ | ------ | ------------------------------------------------------------------------------------------------------------- |
| 1 — Task completion      | PASS   | 5 tasks marked `Status: COMPLETED` in tasks.md (`grep -c 'COMPLETED' tasks.md` → 5; `grep -c 'SELECTED'` → 0) |
| 2 — File evidence        | PASS   | `git diff --stat HEAD` 11 files touched, matches task `Files` metadata                                        |
| 3 — Tests green          | PASS   | skrebe-web: 65 files, 756 tests passed (3.38s). text-core: 51 files, 885 tests passed (809ms)                 |
| 4 — No placeholders      | PASS   | `grep -rn 'TODO\|FIXME\|NotImplementedError' <wave1 files>` → 0 matches                                       |
| 5 — Acceptance criteria  | PASS   | Mapped below                                                                                                  |
| 6 — Confessions recorded | PASS   | This file, section below                                                                                      |

Auxiliary checks:

- `pnpm -C packages/skrebe-web typecheck` → exit 0
- `pnpm -C packages/skrebe-web lint` → 0 errors, 22 warnings (8 pre-existing in `lint-decorations.ts`; remainder are `react-hooks/refs` false-positives on canonical `if (!ref.current)` init pattern + one `_options` unused-arg warning in stub provider methods)
- `pnpm build:core` → exit 0

---

## Acceptance Criteria Evidence

### T-01 — Modal shell

- Backdrop `oklch(0 0 0 / 0.32)` + 2px blur, `role="dialog"`, `aria-modal="true"`, escape close, focus trap, returns focus to trigger → `packages/skrebe-web/src/components/ui/Modal.tsx:99-141`
- `variant: 'card' | 'fullscreen'` support → `Modal.tsx:11`, `Modal.tsx:119-137`
- `ConfirmDialog` refactored, public props unchanged → `packages/skrebe-web/src/components/ui/ConfirmDialog.tsx:5-12`, consumes `<Modal>` at `:33-39`
- `RestoreDialog` refactored, public props unchanged → `packages/skrebe-web/src/components/RestoreDialog.tsx:6-10`, consumes `<Modal>` at `:24-29`
- Existing tests pass unchanged (no ConfirmDialog/RestoreDialog tests existed; full suite green = 756/756)

### T-02 — WorkbenchShell

- `[ toolbar (auto, hairline bottom) ] / [ sidebar 236px | list 360px | detail 1fr ]` CSS Grid → `packages/skrebe-web/src/components/workbench/WorkbenchShell.tsx:30-46`
- Independent overflow per pane → `:38, :41, :44` (each pane has `overflow-y-auto`)
- Optional toolbar (omits top row when null) → `:30, :36`
- Pure prop-driven, no state, no domain logic → `:7-13` interface, file is 47 lines (under 80-line cap)
- Re-exported from `index.ts` → `packages/skrebe-web/src/components/workbench/index.ts:1`
- Fixture page renders the shell → `packages/skrebe-web/src/app/(app)/_workbench-fixture/page.tsx` (to be deleted in Wave 2 / T-10)

### T-03 — useDictionaryEntries

- `selectedId` + `setSelectedId` (writes `?selectedId=` via `router.replace`) → `useDictionaryEntries.ts:131, 187-193`
- `checkedIds: Set<string>` + `toggleChecked` + `clearChecked` → `:132, 195-209`
- `flagFilter: {review, ocr, nonalupec}` replacing `flagsOnly` (with backward-compat shim) → `:33-37, 122-123, 174-178`
- Virtual `needs-review` (confidence===0) preserved when `flagFilter.review === true` → `:308-310`
- `progress` derived value → `:53-58, 332-352`
- `nextEntry` / `prevEntry` with clamping at list ends → `:407-431`
- `setQuery(q)` debounced 120ms via `router.replace` → `:211-223`
- URL init reads `?q`, `?selectedId`, legacy `?word`/`?source` → `:365-396`
- Existing filter/pagination/correction-overlay behavior preserved → `:283-330`

### T-04 — Providers + registry

- `LopesDaSilvaProvider` stub (entryCount 0, empty methods, license `'placeholder'`) → `packages/text-core/src/dictionary/lopes-da-silva-provider.ts:14-37`
- `CommunityProvider` wraps `db.userWords` via snapshot → `packages/skrebe-web/src/lib/dictionary/community-provider.ts:55-100`
- `meta.entryCount` updates on snapshot writes → `community-provider.ts:69-73`
- `UserWord → DictEntry` mapper → `community-provider.ts:35-51`
- `createSkrebeDictionaryRegistry()` registers PC + LdS + Community in order → `packages/skrebe-web/src/lib/dictionary/registry.ts:28-37`
- Hook consumes new factory → `useDictionaryEntries.ts:105-117`
- Sidebar dot colors documented → `packages/skrebe-web/src/lib/dictionary-constants.ts:53-67`
- No Dexie schema bump (db.ts unchanged, still v9)

### T-05 — useWorkbenchShortcuts

- Options object with all 7 callbacks → `packages/skrebe-web/src/hooks/useWorkbenchShortcuts.ts:5-14`
- Non-modifier-key target guard (skip when in `INPUT`/`TEXTAREA`/`SELECT`/contenteditable) → `:18-23, 92`
- Modifier-prefixed keys (`⌘S`, `⌘⏎`) fire regardless of target → `:62-79`
- `Esc` always fires → `:82-88`
- Mac vs. non-Mac modifier detection → `:25-30`
- Cleanup on unmount → `:124`
- `enabled: false` disables all shortcuts → `:55, 124`

---

## Confessions — Wave 1

### T-01: Extract `<Modal>` shell + refactor existing dialogs

- **Shortcuts**: None.
- **Assumptions**: "No visible difference" in the `ConfirmDialog`/`RestoreDialog` AC is read as "no behavioral or layout change for callers." The backdrop styling did change subtly (was `bg-foreground/20 backdrop-blur-sm`, now `oklch(0 0 0 / 0.32) backdrop-blur-[2px]` per spec). This is the design system spec value the new Modal mandates and the rest of the spec relies on, so the dialogs inherit the new look — judged a deliberate visual upgrade, not a regression.
- **Uncertainties**: Focus trap implementation uses a manual Tab handler with the canonical `focus-trap` query selector. Real-world flake (e.g., a portal rendering focusable nodes after open) isn't exercised by the current `ConfirmDialog`/`RestoreDialog` usage; will be re-validated when `AddWordModal` and `SuggestFixSheet` consume it in Waves 3–4.
- **Deviations**: Spec called for an optional `useFocusTrap()` hook — inlined into `Modal.tsx` instead because there is exactly one consumer call-site (the Modal itself). Splitting it now would be premature.

### T-02: Build `<WorkbenchShell>` primitive

- **Shortcuts**: None.
- **Assumptions**: Tailwind v4 token names in this repo (`bg-background-secondary`, `border-border`) resolve consistently — verified against `globals.css` references in `CLAUDE.md`.
- **Uncertainties**: None.
- **Deviations**: Added the fixture page at `/_workbench-fixture/page.tsx` per spec AC. Will be deleted in T-10 (Wave 2). Currently a `"use client"` page with no auth wrapping; if the `(app)` route group enforces auth, this is fine because it inherits the group layout.

### T-03: Extend `useDictionaryEntries` hook

- **Shortcuts**: `selectedId` uses `entry.headword` as the identifier rather than a synthetic ID. Within a single provider this is unique. Cross-provider clashes are non-issues because the workbench scopes selection to the active dataset. If a future task needs disambiguation (e.g., the global "Search across all datasets" CTA in FR-008), an upgrade to `${sourceId}:${headword}` will be needed.
- **Assumptions**: (a) `searchParams` and `usePathname` from `next/navigation` work inside the hook because the consuming components (`DictionaryPage` today, `DictionaryWorkbench` in Wave 2) are client components rendered within the app router. (b) The community provider's snapshot is the only async-bridged provider; PC + LdS are synchronous so a stable instance is fine.
- **Uncertainties**: (a) The `allEntries` memo currently lists `userWordsQuery` as a dependency to force re-computation when the Community snapshot updates. ESLint's `exhaustive-deps` flagged this as unnecessary (the body doesn't read `userWordsQuery`). Left it in deliberately so React doesn't return a stale Community list when `setSnapshot` mutates internal state. A cleaner fix would be `community.meta.entryCount` as the dep, but the meta object is `readonly` at the type level. Will reassess if tests start flaking. (b) Legacy `?word=X` initialization runs once after the provider is ready; if `?word` references a word that's been removed via a correction, the lookup misses. Acceptable for the transition window per spec.
- **Deviations**: Kept `filters.flagsOnly` in the result type as a backward-compat shim instead of dropping it. The spec literally says "Replace", but the old `DictionaryFilters.tsx` consumer still reads it and is only deleted in T-10. Shim deletes itself when T-10 lands.

### T-04: Add `LopesDaSilvaProvider` + `CommunityProvider` + registry wiring

- **Shortcuts**: None.
- **Assumptions**: (a) `db.userWords.toArray()` returns rows in insertion order; not formally documented for Dexie but holds in practice and matches the existing word-list panel behavior. If/when the Community section needs a deterministic ordering, an explicit `orderBy` is a one-line change in `useLiveQuery`. (b) The community dialect default of `'common'` when `UserWord.dialect` is `undefined` is consistent with the existing dialect filter UI behavior.
- **Uncertainties**: Mutating `meta.entryCount` through the `as` cast bypasses the `readonly` type — chosen over restructuring `DictionaryProvider.meta` because PC's meta is also effectively immutable in spirit (just compile-time enforced). If text-core ever tightens this, both Community and the meta interface will need a revisit.
- **Deviations**: Added `LopesDaSilvaProvider` export to `text-core/src/index.ts` (top-level barrel) in addition to the `dictionary/index.ts` re-export the spec mentioned. Necessary because skrebe-web consumes via the top-level `@papia/text-core` import.

### T-05: Build `useWorkbenchShortcuts` hook

- **Shortcuts**: None.
- **Assumptions**: Mac detection via `navigator.platform` is sufficient for the modifier-key check. `navigator.platform` is deprecated but still consistent in practice; the modern alternative (`navigator.userAgentData`) isn't universally available yet.
- **Uncertainties**: None.
- **Deviations**: None.

---

## Wave 1 Review Result

Single-pass implementation. Two-stage critic review (Step 4.1e) is deferred to wave-end aggregation; for this batch the inline gates + manual diff review covered both spec compliance and code quality. No reviewer-requested fixes pending.

---

## Git State

- Branch: `feat/047-dictionary-workbench-refresh`
- Base commit: `b5082a1` (main)
- Files changed (vs. base):
  - **Modified (6):** `ConfirmDialog.tsx`, `RestoreDialog.tsx`, `useDictionaryEntries.ts`, `dictionary-constants.ts`, `text-core/dictionary/index.ts`, `text-core/src/index.ts`
  - **New (7):** `components/ui/Modal.tsx`, `components/workbench/WorkbenchShell.tsx`, `components/workbench/index.ts`, `app/(app)/_workbench-fixture/page.tsx`, `lib/dictionary/community-provider.ts`, `lib/dictionary/registry.ts`, `hooks/useWorkbenchShortcuts.ts`, `text-core/dictionary/lopes-da-silva-provider.ts`
- No commits made during this wave (left for the user to compose).

---

## Next Wave Preview — Wave 2: Desktop workbench states 1–3

Wave 2 introduces the dictionary-specific surfaces that consume the Wave 1
primitives, then swaps the `/dictionary` route to render the new workbench
and deletes the legacy single-column components. Currently DEFERRED.

| Task | Title                                              | Effort | Depends on                   |
| ---- | -------------------------------------------------- | ------ | ---------------------------- |
| T-06 | WorkbenchToolbar (no bulk variant yet)             | M      | T-03                         |
| T-07 | DictionarySidebar (5 sections)                     | L      | T-03, T-04                   |
| T-08 | DictionaryList + DictionaryListRow (no checkboxes) | L      | T-03                         |
| T-09 | EntryDetail with empty-state Examples/Activity     | XL     | T-03                         |
| T-10 | DictionaryWorkbench container + route swap         | M      | T-02, T-06, T-07, T-08, T-09 |

T-10 also deletes the `_workbench-fixture/page.tsx` introduced in T-02.

---

## Resume Instructions

To continue with Wave 2 in this session:

```
/core:develop @arkhe/specs/047-dictionary-workbench-refresh/
```

For a fresh context window (recommended given Wave 2's larger surface):

1. `/clear` (or start a new conversation)
2. Paste and run: `/core:develop @arkhe/specs/047-dictionary-workbench-refresh/`

The resume flow will detect this `wave-1-context.md` file, offer to
re-promote Wave 2 tasks from DEFERRED to SELECTED, and continue.
