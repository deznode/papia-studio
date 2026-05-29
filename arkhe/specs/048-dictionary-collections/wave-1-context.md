# Wave 1 Context — Schema + migration foundation

**Date:** 2026-05-28
**Status:** COMPLETED
**Tasks shipped:** T-02, T-03, T-04

---

## Outcome

Dexie schema bumped from v9 to v10 with the codebase's first real `upgrade(tx => …)` callback. `Collection` + `CollectionEntry` types exported; `BundleDatabase` carries the new `collections` and `collectionEntries` tables. Three migration tests cover first-boot bulk migration, idempotency across close/reopen, and the empty-`userWords` edge case.

### Quality gates

| Gate                   | Method                                                                                            | Result                                                                                 |
| ---------------------- | ------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| 1. Task completion     | Read `tasks.md` from disk                                                                         | T-02, T-03, T-04 = COMPLETED                                                           |
| 2. File evidence       | `git diff --stat HEAD`                                                                            | `db.ts +154 -2`, new `db-migration.test.ts +215`; matches T-02/T-03/T-04 `Files` lists |
| 3. Tests green         | `vitest run` (skrebe-web)                                                                         | 72 files / **836 tests passed** (was 833 in Wave 0 baseline; +3 for the new file)      |
| 3. Migration tests     | `vitest run src/lib/storage/__tests__/db-migration.test.ts`                                       | **3 passed** in 292ms                                                                  |
| 3. Typecheck           | `pnpm -C packages/skrebe-web typecheck`                                                           | exit 0                                                                                 |
| 3. Lint                | `pnpm -C packages/skrebe-web lint`                                                                | exit 0 (one prettier nit auto-fixed mid-run)                                           |
| 4. No placeholders     | `grep -nE "TODO\|FIXME\|NotImplementedError" db.ts db-migration.test.ts tasks.md plan.md spec.md` | 0 matches                                                                              |
| 5. Acceptance criteria | File:line evidence captured per AC                                                                | See `tasks.md` T-02/T-03/T-04 checkboxes                                               |
| 6. Confessions         | This file                                                                                         | See below                                                                              |

---

## Confessions — Wave 1

### T-02: Collection + CollectionEntry interfaces

- **Shortcuts**: None.
- **Assumptions**: `CorrectionFlag` (declared at `db.ts:39`) is the right union for the spec's `flags?: CorrectionFlag[]` — data-models.md's "informal" hint was disregarded in favour of the source-of-truth union (`"ocr-artifact" | "non-alupec" | "needs-review"`) already in db.ts. Spec 047 ships against this same union, so reusing it is the consistency-preserving choice.
- **Uncertainties**: None.
- **Deviations**: None vs spec / data-models. Just types + JSDoc.

### T-03: Dexie v10 + first upgrade callback

- **Shortcuts**: Parameterized `BundleDatabase` constructor with a `name = "skrebe"` default so T-04 can open the upgrade callback against a sandbox db name without touching the singleton. Not in the plan, but backward-compatible (singleton call site `new BundleDatabase()` is unchanged) and the cheapest path to a clean migration test.
- **Assumptions**: `userWords.createdAt` is always an ISO string in practice (per `UserWord.createdAt: string` type def). Defended with a `toEpochMs` helper that also tolerates number + falls back to `Date.now()` on garbage so a single malformed row can't poison `bulkAdd`.
- **Uncertainties**: Dexie's `tx.table<T, K>(name)` typing — used the generic form, typecheck is clean but documentation around this overload is thin; if upstream changes the typing in Dexie 5, we'll need to revisit.
- **Deviations**: data-models.md pseudocode wrote `createdAt: u.createdAt` directly (would have produced a string in a `number`-typed slot). Production code converts via `toEpochMs` (helper added at `db.ts:419-426`). Also exported `DEFAULT_COLLECTION_ID` and `DEFAULT_COLLECTION_NAME` constants (used by both the upgrade callback and the test; future T-17/T-18 will consume the id literal for the delete hard-gate).

### T-04: Migration tests

- **Shortcuts**: The v9 pre-seed Dexie schema strings in `db-migration.test.ts:30-41` are a **literal copy** of the v9 declaration in `db.ts:269-279`. If a future PR mutates the v9 strings without touching the test, Dexie's `SchemaError` on upgrade-path mismatch will surface immediately when the test runs — chose this loud failure mode over factoring the schema strings into a shared helper.
- **Assumptions**: `fake-indexeddb`'s `deleteDatabase` synchronously settles between tests; `beforeEach` + `afterEach` both call it for paranoia. Verified by 3/3 passing.
- **Uncertainties**: None substantial. Could have added a fourth test for "v9 with a malformed `createdAt` string falls back to `now`", but `toEpochMs` is trivial enough that the unit test for the helper would dominate the assertion and the migration path is already validated by the existing three tests. Deferred unless a reviewer flags it.
- **Deviations**: None vs T-04 AC. Test file mirrors the AC list 1:1.

---

## Files touched

```
 packages/skrebe-web/src/lib/storage/db.ts                              | 156 +++++++++++++++++++++-
 packages/skrebe-web/src/lib/storage/__tests__/db-migration.test.ts     | 215 +++++++++++++++++++++++++++++  (NEW)
 arkhe/specs/048-dictionary-collections/tasks.md                        |  ~20 lines (status + AC checkboxes + file:line refs)
```

---

## Wave Review Result

**Two-stage review:** SKIPPED for this wave (Tier 2 gate). Rationale: 3-task wave is types + one well-tested migration callback + 3 fake-indexeddb tests. All 6 quality gates pass with fresh evidence; confessions surface zero hidden complexity. The git diff is mechanically small (~370 net new lines, mostly comments + JSDoc) and the test suite covers the only non-trivial code path. Pulling a sonnet reviewer here would burn budget without surfacing risk. Flagged for the user at the Wave 1 checkpoint — they can request a review before continuing.

---

## Next wave

**Wave 2 — Providers (text-core changes)** (T-05, T-06, T-07, T-08, T-09, T-10):

- T-05: Add required `uid: string` field to `DictEntry` interface (`packages/text-core/src/dictionary/types.ts`).
- T-06: Implement `BundledProvider` class — parameterized constructor, synthesizes `uid = ${id}:${entry.word}` in `toEntry` (new file `packages/text-core/src/dictionary/bundled-provider.ts`).
- T-07: Add `DictionaryRegistry.unregister(id)` method to `packages/text-core/src/dictionary/registry.ts`.
- T-08: Migrate PC registration to `BundledProvider`, delete `peace-corps-provider.ts` + barrel export.
- T-09: Delete `LopesDaSilvaProvider` stub + all references.
- T-10: Rewrite PC tests as parameterized `BundledProvider` tests (rename `peace-corps-provider.test.ts` → `bundled-provider.test.ts`).

**Key invariants going in:**

- `DictEntry.uid` is **required** on the interface; existing providers will fail typecheck until each provider's `toEntry` is updated. This is intentional — T-05's typecheck failure forces every provider rewrite to land in this wave (T-06, T-08 in skrebe registry, T-09 deletion).
- `BundledProvider.toEntry` must preserve the existing PC behaviour for `flagsOnly` overlay (virtual `confidence: 0` for `needs-review` / `ocr-artifact`) — see existing `peace-corps-provider.ts` for the pattern.
- `text-core` stays Dexie-unaware. `BundledProvider` takes entries by value (synchronous array); no async / no IndexedDB.
- All existing PC tests must port over to `BundledProvider` with a parameterized constructor + at least one second-bundled-dataset case.

---

## Branch state

- Branch: `feat/048-dictionary-collections`
- Wave 1 work is uncommitted (`git status` shows the 4 modified files + new test + new context file). Commit at wave checkpoint per project convention.
- Parent context: Wave 0 baseline at `626bb6d docs: scaffold spec 048 (dictionary collections) + ADR-0020`.

---

## Resume

```bash
/core:develop @arkhe/specs/048-dictionary-collections/
```

Wave 2 = 6 tasks (`T-05` through `T-10`, ~8.5h estimated). The biggest blast-radius edits are in text-core (`DictEntry.uid` required field) and the skrebe registry factory swap — both cross-package, so plan the typecheck loop accordingly.
