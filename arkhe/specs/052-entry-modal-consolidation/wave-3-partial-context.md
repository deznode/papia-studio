# Wave 3 PARTIAL Context — Entry Modal Consolidation

**Spec:** 052-entry-modal-consolidation
**Wave:** 3 (partial — T-15 ONLY)
**Completed:** 2026-06-09
**Branch:** `feat/052-entry-modal-consolidation`
**Status:** Paused at Wave 3 partial checkpoint per session capacity limits.

---

## Summary

This session completed Wave 1 (already done), Wave 2 (all 6 tasks), and T-15
of Wave 3 (Dexie v11 migration — the highest-risk task with a hard data-loss
failure mode). T-13, T-14, T-16, T-17, T-18, T-19 remain SELECTED and must
ship in the next session, followed by Wave 4 (T-20..T-24).

The session's context budget was approaching the recommended fresh-context
boundary, so per the Backpressure pattern this wave was checkpointed mid-flight
rather than risking shortcuts in T-13/T-14 (the larger UI tasks).

---

## What landed this session

### Wave 2 (T-07..T-12 all COMPLETED)

- `<GlossaryEntryModal>` on the W1 primitives (3 modes × 3 contexts)
- `showScopeToggle` editor support via `<ScopePillToggle>` + `onSubmit(entry, scope)`
- All 3 call sites swapped: workbench, glossary editor, editor
- `ImportScopeDialog` adopts `<ScopePillToggle>`
- `CreateGlossaryPolicyModal.tsx`, `GlossaryEntryForm.tsx` deleted
- 24 new tests in `GlossaryEntryModal.test.tsx`; full suite **1454/1454 passing**

### Wave 3 / T-15 (Dexie v11 migration — COMPLETED)

- `lib/storage/migrations/v11-userwords-into-mywords.ts` (new) — idempotent
  callback that copies post-v10 stragglers into the default "My words"
  collection, flags case-insensitive conflicts as `needs-review`, stamps
  the `metadata.migratedFromUserWords: true` sentinel.
- `lib/storage/db.ts` — adds `.version(11)` with `userWords: null` (drop),
  imports + calls the migration. Widens `CorrectionFlag` union with
  `"migrated-from-userwords"`.
- `lib/storage/__tests__/v11-migration.test.ts` (new) — 4 tests pass:
  correctness, idempotency, conflict, no-op.
- `dictionary-constants.ts` + `EntryDetail.tsx` — extended the `Record<CorrectionFlag, string>` maps for the new flag.

---

## Quality gates (fresh evidence at checkpoint)

| Gate                    | Status  | Evidence                                                                                               |
| ----------------------- | ------- | ------------------------------------------------------------------------------------------------------ |
| 1. Task completion      | PARTIAL | T-07..T-12, T-15 COMPLETED; T-13/14/16-19 still SELECTED                                               |
| 2. File evidence        | PASS    | `git status` shows the new modal + tests + migration + db.ts diff + 3 file deletes                     |
| 3. Tests green          | PASS    | `pnpm vitest run` — 126 files, 1458/1458 tests pass (24 new GlossaryEntryModal + 4 new v11)            |
| 4. No placeholders      | PASS    | New files contain 0 TODO/FIXME/NotImplementedError                                                     |
| 5. Acceptance criteria  | PARTIAL | FR-002/003/005/006/007/008 partial-glossary done; FR-001/004 partial; FR-006/007 word-side outstanding |
| 6. Confessions recorded | PASS    | See wave-2-context.md + this file                                                                      |

**Lint:** clean. **Typecheck:** clean.

---

## What remains

### Wave 3 remaining (status: SELECTED)

| Task | Effort | Description                                                                                                                                                                                                                                                                                                                                              |
| ---- | ------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| T-13 | L      | Build `<WordEntryModal>` shell on W1 primitives — analogous to `<GlossaryEntryModal>` but for `AddWordModal` (destination picker + word/english/POS/dialect grid + example + needs-review banner). Use `forwardRef` for `WordEntryModalHandle`.                                                                                                          |
| T-14 | M      | Port ALUPEC validator (`/[çõñãêîôûàèìòù]/i`), reason picker for `suggest-fix` mode, edit-mode pre-fill from `DictEntry`/`UserWord`.                                                                                                                                                                                                                      |
| T-16 | S      | Swap `DictionaryWorkbench:1028` (and `/dictionary/new` route) from `<AddWordModal>` to `<WordEntryModal context='workbench' mode='add'>`.                                                                                                                                                                                                                |
| T-17 | M      | Swap `MobileDictionary:245` `<SuggestFixSheet>` → `<WordEntryModal context='mobile-dictionary' mode={fixMode === 'edit' ? 'edit' : 'suggest-fix'}>`.                                                                                                                                                                                                     |
| T-18 | L      | Swap `editor/[id]/page.tsx:2984` `<UserWordForm>` → `<WordEntryModal context='editor'>`. Migrate `handleUserWordSave` → `handleAddWord` writing to `db.collectionEntries` keyed on `DEFAULT_COLLECTION_ID` ("My words"). Add migration regression test (open editor against a pre-migration DB, trigger `+ Add to dictionary`, assert collection grows). |
| T-19 | S      | Delete `UserWordForm.tsx`, `Dictionary/AddWordModal.tsx`, `Dictionary/mobile/SuggestFixSheet.tsx`. Remove `handleUserWordSave`. Rename `AddWordModal.test.tsx` describe blocks.                                                                                                                                                                          |

### Wave 4 — Validation + a11y + docs + finalize (status: SELECTED)

| Task | Description                                                                                                         |
| ---- | ------------------------------------------------------------------------------------------------------------------- |
| T-20 | Playwright smoke at 375/768/1280px on 6 flows (×3 viewports = 18 spec runs).                                        |
| T-21 | A11y verification — tap targets ≥44px, focus rings, axe-core scan, focus trap, SR smoke.                            |
| T-22 | Real-device BottomSheet + keyboard check on Android. (Manual.)                                                      |
| T-23 | Docs update — `docs/skrebe/10-product/design-system.md` Modal pattern section + `CLAUDE.md` cross-link to ADR-0026. |
| T-24 | ADR-0026 → Accepted; spec.md → Complete; wave-4-context.md.                                                         |

---

## Important notes for the next session

1. **T-15 is DONE but UNCOMMITTED.** The v11 migration ships safe — it's
   idempotent and conflict-aware — but T-18 must land in the same release
   train, because the editor's `handleUserWordSave` still writes to the
   `userWords` table. Once a user opens the app on v11 with editor v11+
   shipping (T-18 done), there's nowhere for new editor writes to land
   except `db.collectionEntries`. Don't ship v11 to production without T-18.

2. **GlossaryEntryModal pattern is the W2 template for WordEntryModal.**
   The pattern of: `useResponsiveModalShell` + `<ModalHeader>` + primitives
   - `<ModalFooter>` + dual-mode submit (`onSubmit?` callback or default
     internal write) carried Glossary cleanly. WordEntryModal will follow the
     same shape; the differences are (a) destination collection picker —
     gate on `collections.length > 0 && context !== 'editor'`, (b) ALUPEC
     validator on Word field, (c) reason picker for `mode='suggest-fix'`.

3. **`matchMedia` mock pattern.** Any test that mounts a modal which uses
   `useResponsiveModalShell` needs a `matchMedia` stub. See
   `GlossaryEntryModal.test.tsx::stubDesktopMatchMedia` and the
   `EntryDetail-glossary-link.test.tsx::beforeEach` mock as templates.

4. **`CorrectionFlag` union now includes `"migrated-from-userwords"`** —
   already wired through `FLAG_DOT_TOKEN` and `FLAG_LABEL` maps. T-19's
   `AddWordModal` removal and `WordEntryModal` build can ignore this flag
   (it's only ever written by the migration, never by a form).

5. **FR-003 bundle-scope round-trip test (T-10) was deferred** to a
   post-W4 follow-up. The risk is mitigated by composition (modal tests
   verify scope flows through; `handleScopedGlossarySave` unchanged). See
   wave-2-context.md confession T-10 for the full rationale.

---

## Files changed this session (W2 + T-15)

```
NEW   packages/skrebe-web/src/components/Dictionary/GlossaryEntryModal.tsx
NEW   packages/skrebe-web/src/components/Dictionary/__tests__/GlossaryEntryModal.test.tsx
NEW   packages/skrebe-web/src/lib/storage/migrations/v11-userwords-into-mywords.ts
NEW   packages/skrebe-web/src/lib/storage/__tests__/v11-migration.test.ts
MOD   packages/skrebe-web/src/components/Dictionary/DictionaryWorkbench.tsx
MOD   packages/skrebe-web/src/components/Glossary/GlossaryEditor.tsx
MOD   packages/skrebe-web/src/components/ImportScopeDialog.tsx
MOD   packages/skrebe-web/src/app/(app)/editor/[id]/page.tsx
MOD   packages/skrebe-web/src/components/Dictionary/__tests__/EntryDetail-glossary-link.test.tsx
MOD   packages/skrebe-web/src/lib/storage/db.ts
MOD   packages/skrebe-web/src/lib/dictionary-constants.ts
MOD   packages/skrebe-web/src/components/Dictionary/EntryDetail.tsx
MOD   arkhe/specs/052-entry-modal-consolidation/tasks.md   (T-07..T-12 + T-15 → COMPLETED)
NEW   arkhe/specs/052-entry-modal-consolidation/wave-2-context.md
NEW   arkhe/specs/052-entry-modal-consolidation/wave-3-partial-context.md
DEL   packages/skrebe-web/src/components/GlossaryEntryForm.tsx
DEL   packages/skrebe-web/src/components/Dictionary/CreateGlossaryPolicyModal.tsx
DEL   packages/skrebe-web/src/components/Dictionary/__tests__/CreateGlossaryPolicyModal.test.tsx
```

W1 + W2 + T-15 are not yet committed — the user/next session decides when
to batch-commit.

---

## Resume Instructions

To continue with the rest of Wave 3 + Wave 4 in a fresh context window (recommended):

```bash
# /clear, then:
/core:develop @arkhe/specs/052-entry-modal-consolidation/
```

Next session starts at Wave 3 / T-13 (`<WordEntryModal>` shell). T-13/T-14
follow the W2 GlossaryEntryModal pattern; T-18 carries the most risk
(editor write-path migration + regression test against v11).

---

## Quality gates (final fresh evidence)

```
$ pnpm typecheck
> @papia/skrebe-web@0.1.0 typecheck
> tsc --noEmit
(clean)

$ pnpm lint
> @papia/skrebe-web@0.1.0 lint
> eslint .
(clean)

$ pnpm vitest run
 Test Files  126 passed (126)
      Tests  1458 passed (1458)
```
