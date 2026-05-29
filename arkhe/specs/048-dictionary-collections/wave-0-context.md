# Wave 0 Context — Branch baseline

**Date:** 2026-05-28
**Status:** COMPLETED
**Tasks shipped:** T-01

---

## Outcome

Green baseline confirmed on `feat/048-dictionary-collections` (branch pre-scaffolded with `626bb6d docs: scaffold spec 048 (dictionary collections) + ADR-0020`). All four quality gates passed:

| Gate                                                            | Result                                                                                  |
| --------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| `pnpm lint`                                                     | exit 0 — all 5 packages clean (text-core, llm-core, skrebe-web, text-cli, vscode-papia) |
| `pnpm -C packages/skrebe-web typecheck` + `text-core typecheck` | exit 0 — both clean                                                                     |
| `pnpm test:core`                                                | 51 files / **885 tests passed** in 1.17s                                                |
| `pnpm test:web`                                                 | 71 files / **833 tests passed** in 5.18s                                                |

## Branch genealogy notes

- Branch was scaffolded ahead of execution and already contains the spec/plan/data-models/tasks/ADR-0020 docs (commit `626bb6d`).
- Parent: HEAD of `main` after spec-047 merged (PR #116, commit `ce327c7 feat: implement dictionary workbench (spec 047) (#116)`).
- The original T-01 description said "branch off tip of `feat/047-dictionary-workbench-refresh`", which is now equivalent since 047 was merged to `main`.

## Design reference

Visual Direction & Design Assets sections were re-pointed in this wave's prep work (not in a separate task) at the high-fidelity handoff bundle:
`.claude-design/collections/design_handoff_dictionary/` — see `spec.md §Visual Direction` and `plan.md §Design Assets`.

## Confessions

None. Wave 0 is a baseline check; no code written.

## Next wave

**Wave 1 — Schema + migration foundation** (T-02, T-03, T-04):

- T-02: Add `Collection` + `CollectionEntry` interfaces in `packages/skrebe-web/src/lib/storage/db.ts`
- T-03: Implement Dexie v10 stores + first `upgrade()` callback (seed default collection, bulk-migrate `userWords` → `collectionEntries`)
- T-04: Unit test for migration idempotency + bulk-migration correctness

**Key invariants going in:**

- `db.userWords` table is **preserved untouched** in v10 (rollback safety; drop scheduled for v11+).
- Default collection has stable id `"default-user-collection"` (idempotency guard).
- Every existing `userWords` row migrates to exactly one `collectionEntries` row with `nanoid()` id, all fields preserved.
- Idempotency guard: bail if `collectionEntries` already non-empty for the default collection id.
