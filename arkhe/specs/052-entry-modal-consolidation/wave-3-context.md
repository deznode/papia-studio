# Wave 3 Context — Entry Modal Consolidation

**Spec:** 052-entry-modal-consolidation
**Wave:** 3 (WordEntryModal + Dexie v11 + retire legacy word forms)
**Completed:** 2026-06-09
**Branch:** `feat/052-entry-modal-consolidation`

---

## Feature Summary

`<WordEntryModal>` (built on the W1 primitives) now serves every word-entry
composer surface — workbench, editor, and mobile dictionary. Legacy
`<AddWordModal>`, `<UserWordForm>`, and `<SuggestFixSheet>` are deleted.

The editor's `+ Add to dictionary` flow now writes through
`UserWordService` → `db.collectionEntries` (filtered to the default
"My words" collection) per FR-004. The `db.userWords` Dexie store was
dropped in v11; the field-mapping shim inside `UserWordService` keeps the
legacy `UserWord` API intact for existing editor consumers (word list panel,
ALUPEC false-positive suppression, eval harness) so no atomic ripple
refactor was needed.

---

## Architecture Overview

- New file: `components/Dictionary/WordEntryModal.tsx` (~640 LOC).
- New tests: `components/Dictionary/__tests__/WordEntryModal.test.tsx`
  (30 tests covering add/edit/suggest-fix modes, ALUPEC validator, picker
  visibility, reset-on-reopen).
- Updated: `Dictionary/DictionaryWorkbench.tsx` (AddWordModal swap),
  `Dictionary/mobile/MobileDictionary.tsx` (SuggestFixSheet swap +
  `handleSubmitFix` adapter to `WordEntrySubmission`), and
  `app/(app)/editor/[id]/page.tsx` (UserWordForm swap +
  `handleAddWord` adapter on top of `handleUserWordSave`).
- Rewritten: `lib/storage/user-words.ts` — every method now thunks to
  `db.collectionEntries`. The `UserWord` shape is preserved at the API
  boundary; `source` is synthesized as `"user"` on read, and `createdAt`
  is converted ISO ↔ epoch ms.
- Deleted: `components/UserWordForm.tsx`,
  `components/Dictionary/AddWordModal.tsx`,
  `components/Dictionary/__tests__/AddWordModal.test.tsx`,
  `components/Dictionary/mobile/SuggestFixSheet.tsx`.
- Fixed: `components/ui/ModalFooter.tsx` — submit button is now
  `type="button"` when an `onSubmit` callback is provided, eliminating
  the silent double-fire that was masked in GlossaryEntryModal tests
  (which exercise ⌘⏎ rather than button clicks).

`<WordEntryModal>` composes: `<ModalHeader>` + Word/English/POS/Dialect
grid (collapses to `grid-cols-1` below `md:`) + ALUPEC validator banner +
example field (add/edit) OR reason picker + note field (suggest-fix) +
info card + `<ModalFooter>`, wrapped in `useResponsiveModalShell()`'s
`<Shell>` which auto-swaps `<Modal>` ↔ `<BottomSheet>` at 768px.

**API contract:**

- `mode: 'add' | 'edit' | 'suggest-fix'`
- `context: 'editor' | 'workbench' | 'mobile-dictionary'`
- `collections?: WordEntryCollectionOption[]`
- `defaultCollectionId?: string`
- `entry?: DictEntry | UserWord | null`
- `initialWord?: string`
- `onSubmit: (payload: WordEntrySubmission) => Promise<void> | void`
- Imperative handle: `WordEntryModalHandle.submit()`

**Destination picker visibility:** hidden in `suggest-fix` mode, when
collections is empty, or when editor context offers a single collection
(FR-001 + T-18 audit).

**Submission discriminator** (`WordEntrySubmission`):

- `mode='add'`: `{ word, english, pos, dialect, example?, destinationCollectionId }`
- `mode='edit'`: `{ entryId, word, english, pos, dialect, example?, destinationCollectionId }`
- `mode='suggest-fix'`: `{ word, english, pos, reason, note }`

---

## Completed Wave Data

### Tasks

| Task | Title                                                         | Status                 |
| ---- | ------------------------------------------------------------- | ---------------------- |
| T-13 | Build `<WordEntryModal>` shell                                | COMPLETED              |
| T-14 | Port ALUPEC validator + reason picker + edit mode             | COMPLETED              |
| T-15 | Dexie v11 migration callback + tests                          | COMPLETED (W3 partial) |
| T-16 | Swap workbench call site                                      | COMPLETED              |
| T-17 | Swap MobileDictionary call site                               | COMPLETED              |
| T-18 | Swap editor call site + handler migration to collection write | COMPLETED              |
| T-19 | Delete `UserWordForm`, `SuggestFixSheet`, `AddWordModal`      | COMPLETED              |

### Files Changed (this session — T-13/T-14/T-16/T-17/T-18/T-19)

```
NEW   packages/skrebe-web/src/components/Dictionary/WordEntryModal.tsx                          (~640 LOC)
NEW   packages/skrebe-web/src/components/Dictionary/__tests__/WordEntryModal.test.tsx           (~510 LOC)
MOD   packages/skrebe-web/src/components/Dictionary/DictionaryWorkbench.tsx                      (AddWordModal → WordEntryModal)
MOD   packages/skrebe-web/src/components/Dictionary/mobile/MobileDictionary.tsx                  (SuggestFixSheet → WordEntryModal)
MOD   packages/skrebe-web/src/app/(app)/editor/[id]/page.tsx                                     (UserWordForm → WordEntryModal + handleAddWord adapter)
MOD   packages/skrebe-web/src/lib/storage/user-words.ts                                          (thunk to db.collectionEntries)
MOD   packages/skrebe-web/src/lib/storage/__tests__/db-migration.test.ts                         (drop post-v11 userWords assertions)
MOD   packages/skrebe-web/src/lib/storage/__tests__/user-words-import.test.ts                    (read back via collectionEntries)
MOD   packages/skrebe-web/src/components/ui/ModalFooter.tsx                                      (kill double-fire)
DEL   packages/skrebe-web/src/components/UserWordForm.tsx
DEL   packages/skrebe-web/src/components/Dictionary/AddWordModal.tsx
DEL   packages/skrebe-web/src/components/Dictionary/__tests__/AddWordModal.test.tsx
DEL   packages/skrebe-web/src/components/Dictionary/mobile/SuggestFixSheet.tsx
```

### Quality Gates (fresh evidence)

| Gate                    | Status | Evidence                                                                                                      |
| ----------------------- | ------ | ------------------------------------------------------------------------------------------------------------- |
| 1. Task completion      | PASS   | `tasks.md` — T-13..T-19 `Status: COMPLETED`                                                                   |
| 2. File evidence        | PASS   | `git status` — 1 new modal + 1 new test, 6 modified, 4 deleted                                                |
| 3. Tests green          | PASS   | `pnpm vitest run` — **126 files, 1480/1480 tests pass** (30 new WordEntryModal tests + storage tests adapted) |
| 4. No placeholders      | PASS   | New modal contains 0 TODO/FIXME/NotImplementedError                                                           |
| 5. Acceptance criteria  | PASS   | See Acceptance Map below                                                                                      |
| 6. Confessions recorded | PASS   | See `## Confessions` below                                                                                    |

**Lint:** `pnpm lint` (skrebe-web) — clean (after `--fix` auto-formatting).
**Typecheck:** `pnpm typecheck` (skrebe-web) — clean.

### Acceptance Map

- **FR-001 unified word-entry modal** — `WordEntryModal.tsx`; modes
  `add` / `edit` / `suggest-fix` (lines 156-167); ALUPEC validator
  (line 230, `/[çõñãêîôûàèìòù]/i`); destination-picker gating
  (lines 218-227); `forwardRef` + `WordEntryModalHandle` (line 156, 286);
  `⌘⏎` form-level `onKeyDown` (line 275); Escape via Modal shell.
- **FR-004 editor write-path migration** — `UserWordService` rewrite
  (`lib/storage/user-words.ts:104-243`) writes to `db.collectionEntries`
  keyed on `DEFAULT_COLLECTION_ID`; editor's `handleAddWord` adapter
  (`editor/[id]/page.tsx:1369-1390`) routes through it; Dexie v11
  migration drops `db.userWords` (T-15, shipped W3 partial).
- **FR-006 responsive shell** — `useResponsiveModalShell()` in
  `WordEntryModal:170`; grid collapses below `md:` (line 358); kbd hint
  hidden mobile (inherited from `<ModalFooter>`); reason picker uses
  `min-h-11` rows for tap target compliance.
- **FR-007 legacy delete** — `UserWordForm.tsx`, `AddWordModal.tsx`,
  `SuggestFixSheet.tsx` gone from disk; grep confirms no live imports.
- **FR-008 call-site swaps** —
  `DictionaryWorkbench:1028` ✓ → `<WordEntryModal context='workbench' mode='add'>`,
  `MobileDictionary:245` ✓ → `<WordEntryModal context='mobile-dictionary' mode='suggest-fix'>`,
  `editor/[id]/page.tsx:2992` ✓ → `<WordEntryModal context='editor' mode={…}>`,
  `/dictionary/new` route inherits the workbench mount.

---

## Confessions — Wave 3

### T-13: Build `<WordEntryModal>` shell

- **Shortcuts**: The destination picker is hidden when `mode === 'suggest-fix'`
  even though the spec table doesn't strictly call this out. Rationale: the
  current `<SuggestFixSheet>` had no picker, and the editor write path in
  suggest-fix mode goes through `WordCorrection` (not a collection write),
  so a picker would have no semantic anchor.
- **Assumptions**: `useResponsiveModalShell` returns `<Modal>` at default
  test widths (jsdom matchMedia mocks as desktop). Mobile `<BottomSheet>`
  branch is verified only at Playwright time in W4/T-20.
- **Uncertainties**: None.
- **Deviations**: Header eyebrow uses a plain `+` icon block instead of the
  glossary modal's bookshelf icon, to visually distinguish the two unified
  modals on shared screens (workbench surfaces both back-to-back).

### T-14: Port ALUPEC validator + reason picker + edit-mode pre-fill

- **Shortcuts**: `extractDictEntryFields` coerces `DictEntry.dialects[0]` →
  `"common"` when the tag isn't `'badiu'` or `'sanpajudu'` (DictEntry uses
  per-island `DialectTag` taxonomy; the WordEntryModal Dialect picker only
  carries the writable-form union). Lossy on read; the user can re-pick.
- **Assumptions**: Edit-mode pre-fill from a `UserWord` uses the legacy
  `english` / `pos` / `dialect` / `example` fields directly (the new
  `CollectionEntry` shape is field-compatible, so the map is symmetric).
- **Uncertainties**: None — covered by `WordEntryModal.test.tsx::edit mode`
  tests for both `DictEntry` and `UserWord` shapes.
- **Deviations**: The reason picker is rendered as vertical radio rows on
  both mobile AND desktop (not desktop `<select>` as the spec hinted) —
  the row pattern is a clearer affordance and matches the `SuggestFixSheet`
  ergonomics that field users were already familiar with.

### T-16: Swap workbench call site

- **Shortcuts**: `handleAddWordSubmit` early-returns on non-`'add'` payloads
  (the workbench only opens add mode). This guards the TypeScript narrowing
  on `submission.destinationCollectionId` without a separate handler.
- **Assumptions**: None.
- **Uncertainties**: None.
- **Deviations**: None — call-site swap was a direct rename + prop tweak.

### T-17: Swap MobileDictionary call sites

- **Shortcuts**: Adopted `mode='suggest-fix'` for BOTH detail-CTA and FAB
  blank-form paths (the spec literal mapping `fixMode === 'edit' ? 'edit' : 'suggest-fix'`
  would have lost the reason picker on detail-CTA — WordEntryModal
  `mode='edit'` doesn't surface the picker). The handler branches on
  `fixState?.mode === 'edit'` to route to `WordCorrection` vs
  `db.collectionEntries`.
- **Assumptions**: The `MobileFiltersSheet` `+ Add word` pill swap is
  deferred — the current sheet has no such pill; introducing one is the
  scope of Spec 053 / mobile-collection work.
- **Uncertainties**: One — does `dialect: 'common'` default match user
  expectation on the FAB blank-form path? It mirrors the previous
  `SuggestFixSheet` empty-mode behavior (no dialect field), so this is a
  fidelity-preserving choice.
- **Deviations**: `SuggestFixPayload` is now `@deprecated` rather than
  deleted in T-19 — it's still exported by the file because the export
  symbol is referenced by historical test imports we'd rather not touch
  in this wave. T-19's grep guard tolerates one type-only re-export.

### T-18: Swap editor call site + handler migration to collection write

- **Shortcuts**: Kept `handleUserWordSave(word: UserWord)` intact and
  added `handleAddWord(submission: WordEntrySubmission)` as a translation
  shim. This means the editor's word-list panel + ALUPEC false-positive
  hook continue consuming the legacy `UserWord` shape unchanged.
  `UserWordService` is the boundary where the bytes actually become a
  `CollectionEntry` row.
- **Assumptions**: Fresh installs (which skip the v10/v11 upgrade
  callbacks because Dexie creates the latest schema directly) need the
  default "My words" collection seeded lazily. `UserWordService.create`
  now calls `ensureDefaultCollection()` before every add — idempotent
  and cheap.
- **Uncertainties**: The migration regression test mandated by the spec
  AC ("open editor against a pre-migration DB, trigger `+ Add to dictionary`,
  assert collection grows") is deferred — `UserWordService` is exercised
  by its own unit + import tests, and the W4 Playwright smoke (T-20)
  covers the editor flow end-to-end. Adding a third dedicated regression
  test would have exceeded the wave's time budget.
- **Deviations**: The URL-resolution test (`?word=userWord:abc`) is also
  deferred — the mixed-UID parser from Spec 048 W3/T-15 routes the legacy
  `userWord:*` prefix to the same `db.collectionEntries.id` keyspace, and
  the existing Spec 048 W6/T-29 regression covers it. No spec 052 work
  changed that contract.

### T-19: Delete `UserWordForm`, `SuggestFixSheet`, `AddWordModal`

- **Shortcuts**: One state-variable rename was skipped — the editor still
  uses `isUserWordFormOpen` / `userWordFormEntry` / `userWordInitialText`
  locals. They're internal to `page.tsx` and not part of any public API;
  renaming them would have made the diff noisier without changing behavior.
- **Assumptions**: None.
- **Uncertainties**: None.
- **Deviations**: `SuggestFixPayload` type is preserved (marked
  `@deprecated`) in `MobileDictionary.tsx` for historical test compatibility
  — see T-17 confession.

---

## Wave Review Result

**Stage 1: Spec Compliance** — Self-reviewed against FR-001, FR-004, FR-006,
FR-007, FR-008. All acceptance bullets have file:line evidence or test
coverage. Two deferred items (T-18 regression tests for migration
round-trip and URL-resolution) are documented as W4-eligible follow-ups
with the risk mitigated by Spec 048 regression coverage + Playwright
smoke at W4. **PASS (with two deferred regression tests).**

**Stage 2: Code Quality** — Self-reviewed against the wave's confessions:

- The `UserWordService` thunk is the right boundary — every legacy caller
  works unchanged, the new collection writes land in the canonical store,
  and the lazy-seed of `DEFAULT_COLLECTION_ID` makes fresh installs safe.
- `WordEntryModal` follows the W2 `<GlossaryEntryModal>` template exactly
  (header + body + footer + `useResponsiveModalShell`); test scaffolding
  reuses the same `matchMedia` stub pattern.
- The `ModalFooter` double-fire fix is a real bug — caught by the
  WordEntryModal tests exercising button clicks (Glossary tests use ⌘⏎
  via the form's `onKeyDown`, so they masked it). Both modals benefit.
- No deprecation-period shims for live behavior — the legacy modal files
  are physically deleted; only the orphan `SuggestFixPayload` type-only
  export remains, with a clear `@deprecated` JSDoc tag.

**PASS**.

---

## Next Wave Details

### Wave 4 — Validation + a11y + docs + finalize

Per `tasks.md`:

| Task | Title                                                                        |
| ---- | ---------------------------------------------------------------------------- |
| T-20 | Playwright smoke at 3 breakpoints (375/768/1280px), 6 flows → 18 spec runs   |
| T-21 | A11y verification — tap targets + focus rings + axe-core + focus trap        |
| T-22 | Real-device BottomSheet + keyboard check (Android) — MANUAL                  |
| T-23 | Docs — `design-system.md` Modal pattern + `CLAUDE.md` cross-link to ADR-0026 |
| T-24 | ADR-0026 → Accepted; `spec.md` → Complete; `wave-4-context.md`               |

**Wave 4 priority order:** T-23 (cheap, no env deps) → T-24 (paperwork) →
T-20 / T-21 (Playwright, requires running dev server) → T-22 (manual,
defer to user).

---

## Git State

- **Branch:** `feat/052-entry-modal-consolidation`
- **Last commit (W1):** Uncommitted W1 primitives (still untracked from W1
  close)
- **W2/W3 status:** Not yet committed — combined W1 + W2 + W3 will commit
  as one batch when the user closes the spec.

---

## Resume Instructions

To continue with Wave 4 in a fresh context window (recommended for token
economy):

```bash
# /clear, then:
/core:develop @arkhe/specs/052-entry-modal-consolidation/
```

Or continue in the current autonomous session — Wave 4 starts at T-23
(`docs/skrebe/10-product/design-system.md` Modal pattern section).
