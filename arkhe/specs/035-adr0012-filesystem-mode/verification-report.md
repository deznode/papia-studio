# Verification Report: 035-adr0012-filesystem-mode

**Generated:** 2026-05-05
**Mode:** VERIFY_ARCH
**Spec Path:** `arkhe/specs/035-adr0012-filesystem-mode/`

---

## Summary

| Dimension                   | Score | Status          |
| --------------------------- | ----- | --------------- |
| Architecture Alignment      | 0%    | FAIL            |
| Implementation Completeness | n/a   | (not requested) |
| **Overall Confidence**      | 0%    | FAIL            |

**Status Legend:**

- **PASS** (≥85%): Verification complete, no action needed
- **REVIEW** (65-84%): Items flagged for manual review
- **FAIL** (<65%): Significant issues found

> **Headline:** This is a **pre-implementation** spec. `tasks.md` declares all 22 tasks `Status: SELECTED` and the Resume Notes state "No implementation has started." The verification confirms that baseline — **none of the files, components, or seams the plan calls out have been created yet.** This is not a regression; it is the expected state for a spec that has not yet been executed. The "FAIL" score reflects nothing more than that fact.

---

## Architecture Alignment

### Key Files

Files the plan's "Critical Files Map → Create" section requires:

| File                                                                 | Expected Purpose                     | Found | Status  |
| -------------------------------------------------------------------- | ------------------------------------ | ----- | ------- |
| `packages/skrebe-web/src/lib/storage/adapter.ts`                     | T-01 — `StorageAdapter` interface    | no    | MISSING |
| `packages/skrebe-web/src/lib/storage/idb-adapter.ts`                 | T-02 — `IndexedDBStorageAdapter`     | no    | MISSING |
| `packages/skrebe-web/src/lib/storage/idb-adapter.test.ts`            | T-05 — IDB parity tests              | no    | MISSING |
| `packages/skrebe-web/src/lib/storage/fs-adapter.ts`                  | T-09 — `FilesystemStorageAdapter`    | no    | MISSING |
| `packages/skrebe-web/src/lib/storage/fs-adapter.test.ts`             | T-12 — mocked-handle tests           | no    | MISSING |
| `packages/skrebe-web/src/lib/storage/feature-detect.ts`              | T-14 — `isFilesystemModeAvailable()` | no    | MISSING |
| `packages/skrebe-web/src/components/storage/StorageModeProvider.tsx` | T-03 — React context + localStorage  | no    | MISSING |
| `packages/skrebe-web/src/components/storage/MigrationPrompt.tsx`     | T-16 — IDB→FS migration dialog       | no    | MISSING |
| `packages/text-core/src/bundle/sidecar.ts`                           | T-06, T-08 — Zod schema + helpers    | no    | MISSING |
| `packages/text-core/src/bundle/sidecar.test.ts`                      | T-07 — schema validation tests       | no    | MISSING |

**Result:** 0 / 10 expected files exist.

Files the plan's "Critical Files Map → Modify" section touches (all already exist; the plan is to **modify**, not create them):

| File                                                 | Expected Modification                         | Exists Today | Status                                     |
| ---------------------------------------------------- | --------------------------------------------- | ------------ | ------------------------------------------ |
| `packages/skrebe-web/src/lib/storage/bundles.ts`     | delegate to adapter (T-02)                    | yes          | UNCHANGED                                  |
| `packages/skrebe-web/src/lib/storage/db.ts`          | Dexie v5 → v6 + `archived` (T-17)             | yes          | UNCHANGED (still `version(5)` at line 122) |
| `packages/skrebe-web/src/lib/storage/index.ts`       | re-export new types (T-01)                    | yes          | UNCHANGED                                  |
| `packages/skrebe-web/src/lib/storage/export.ts`      | adapter-aware import path (T-04)              | yes          | UNCHANGED                                  |
| `packages/skrebe-web/src/app/page.tsx`               | "Open Folder" UI, mode indicator (T-15, T-18) | yes          | UNCHANGED                                  |
| `packages/skrebe-web/src/app/editor/[id]/page.tsx`   | load/save via adapter (T-04)                  | yes          | UNCHANGED                                  |
| `packages/skrebe-web/src/hooks/useVersionHistory.ts` | adapter-aware (T-04)                          | yes          | UNCHANGED                                  |
| `packages/text-core/src/bundle/index.ts`             | re-export sidecar types (T-06)                | yes          | UNCHANGED                                  |

**Result:** All target files for modification are present (good — no upstream rename has invalidated the plan), but none of the planned modifications have been applied.

### Component Structure

| Component                                                             | Expected Location                                                    | Found                                                          | Status  |
| --------------------------------------------------------------------- | -------------------------------------------------------------------- | -------------------------------------------------------------- | ------- |
| `StorageAdapter` (interface)                                          | `packages/skrebe-web/src/lib/storage/adapter.ts`                     | not found                                                      | MISSING |
| `IndexedDBStorageAdapter` (class)                                     | `packages/skrebe-web/src/lib/storage/idb-adapter.ts`                 | not found                                                      | MISSING |
| `FilesystemStorageAdapter` (class)                                    | `packages/skrebe-web/src/lib/storage/fs-adapter.ts`                  | not found                                                      | MISSING |
| `StorageModeProvider` (React context)                                 | `packages/skrebe-web/src/components/storage/StorageModeProvider.tsx` | not found — `components/storage/` directory does not exist yet | MISSING |
| `useStorageAdapter` (hook)                                            | hooks dir                                                            | not found                                                      | MISSING |
| `MigrationPrompt` (component)                                         | `packages/skrebe-web/src/components/storage/MigrationPrompt.tsx`     | not found                                                      | MISSING |
| `sidecarSchema` / `Sidecar` / `migrateSidecar` / `splitBundleSidecar` | `packages/text-core/src/bundle/sidecar.ts`                           | not found                                                      | MISSING |
| `isFilesystemModeAvailable()`                                         | `packages/skrebe-web/src/lib/storage/feature-detect.ts`              | not found                                                      | MISSING |

Symbol grep across `packages/skrebe-web/src` and `packages/text-core/src` for the eight identifiers above returned **zero matches** — confirming no partial implementation has leaked in.

### API Contract Accuracy

**SKIPPED.** No `api-contract.md` in the spec directory. Spec 035 is a client-side storage refactor; no HTTP API surface is introduced or changed.

### Pattern Consistency

Patterns the plan promises to reuse (per `plan.md` "Reused Patterns" section). These are checked against existing precedent — they confirm the plan is _consistent with existing code_, even though no new code yet implements them:

| Pattern                      | Expected Source                                                         | Status of Precedent                                                  |
| ---------------------------- | ----------------------------------------------------------------------- | -------------------------------------------------------------------- |
| Zod `.strict()` schema style | `packages/text-core/src/config/schema.ts`                               | Precedent confirmed (already in use)                                 |
| `migrateSidecar()` shape     | mirrors `migrateBundle()` in `packages/text-core/src/bundle/migrate.ts` | Precedent confirmed (`migrate.ts` exists in `text-core/src/bundle/`) |
| Spec headings/section order  | copied from `arkhe/specs/029-adr0012-target-optional/spec.md`           | Confirmed (visible in 035 spec.md structure)                         |
| Wave layout                  | copied from `arkhe/specs/034-adr0012-papia-text-cli/tasks.md`           | Confirmed (5-wave structure mirrors 034)                             |
| Adapter-as-object pattern    | mirrors `TranslationMemoryService`, `UserWordService`, etc.             | Precedent confirmed (services exist with method-bag shape)           |
| ESM posture                  | NodeNext + `.js` extensions per PR #70 (auto-memory entry)              | Precedent confirmed in `text-core` and `llm-core`                    |

**Status:** CONSISTENT — all reuse claims in the plan match existing codebase patterns. When implementation lands, it has stable templates to follow.

### UI-Contract Alignment

**SKIPPED.** No `api-contract.md`; the storage layer is purely client-side. Cross-layer alignment between `Sidecar` (text-core) and the FS adapter (skrebe-web) will need verification once W2 + W3 land.

### Property Naming Consistency

**SKIPPED.** No `api-contract.md`. One pre-emptive note for when implementation begins:

- The plan uses `archived: boolean` on the Dexie `bundles` table (T-17). The FR-6 acceptance criterion (AC-6.3) and the Risks table (R5) both use the same name. ✅ self-consistent within the spec.
- The plan uses `sidecarVersion: "1.0"` literal across spec.md (FR-4), plan.md (T-06), and tasks.md (T-06). ✅ self-consistent.

No drift between spec/plan/tasks artifacts on the names that _will_ cross layers — but no code yet to compare them against.

### Data Flow

Per the plan, the target flow is:

```
React component (page.tsx, editor/[id]/page.tsx)
  → useStorageAdapter() hook
    → StorageModeProvider context (mode-selected adapter)
      → StorageAdapter interface
        ├── IndexedDBStorageAdapter → Dexie → IndexedDB
        └── FilesystemStorageAdapter → File System Access API → disk
              ↑
              └── splitBundleSidecar() (text-core) — for lazy .papia.json create
```

Today the actual flow (verified by reading the existing files) is:

```
React component → bundles.ts (direct module functions) → Dexie (db.ts) → IndexedDB
```

| Flow Step            | Expected (post-spec)                                           | Actual (today)                       | Status                                   |
| -------------------- | -------------------------------------------------------------- | ------------------------------------ | ---------------------------------------- |
| 1 — UI calls storage | `useStorageAdapter()` hook                                     | direct `bundles.ts` function imports | DEVIATED (expected — pre-implementation) |
| 2 — Mode selection   | React context (`StorageModeProvider`) seeded from localStorage | n/a (single mode)                    | DEVIATED (expected — pre-implementation) |
| 3 — Adapter dispatch | `StorageAdapter` interface                                     | none                                 | DEVIATED (expected — pre-implementation) |
| 4 — IDB path         | `IndexedDBStorageAdapter` → Dexie                              | inline Dexie calls in `bundles.ts`   | DEVIATED (expected — pre-implementation) |
| 5 — FS path          | `FilesystemStorageAdapter` → FS Access API                     | does not exist                       | MISSING                                  |
| 6 — Sidecar split    | `splitBundleSidecar()` from `text-core`                        | does not exist                       | MISSING                                  |

---

## Items Requiring Manual Review

| Item                                                   | Reason                                                                                                               | Confidence | Suggested Action                                                                                                                                                                                          |
| ------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------- | ---------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Spec is unimplemented                                  | All 22 tasks `SELECTED`, zero new files exist, no `feat/filesystem-mode-spec-035` branch present                     | 99%        | This verification report establishes the **baseline** before implementation. Re-run `/core:develop @arkhe/specs/035-adr0012-filesystem-mode/ --verify-arch` after each wave checkpoint to track progress. |
| Dexie still at v5                                      | `db.ts:122` shows `this.version(5).stores({ ... })` — unchanged from main                                            | 100%       | Expected. T-17 (Wave 4) bumps to v6. No action.                                                                                                                                                           |
| `components/storage/` directory does not exist         | Required by T-03 and T-16                                                                                            | 100%       | Created in W1 (T-03). No action now.                                                                                                                                                                      |
| All "Modify" target files still exist                  | No upstream rename or deletion has invalidated the plan since 2026-05-05                                             | 100%       | None — plan is still actionable as written.                                                                                                                                                               |
| Sidecar lives in `text-core/bundle/`, not `skrebe-web` | Plan keeps validation/types in shared `text-core` (FR-4) — correct since both `text-cli` and skrebe-web will need it | 95%        | None — choice is consistent with the established `bundle/` colocation pattern (`migrate.ts`, `validate.ts`, `segments.ts` already live there).                                                            |

---

## Evidence Log

### Architecture Evidence

```
Files expected to be CREATED (per plan.md "Critical Files Map"):
  - packages/skrebe-web/src/lib/storage/adapter.ts             : MISSING
  - packages/skrebe-web/src/lib/storage/idb-adapter.ts         : MISSING
  - packages/skrebe-web/src/lib/storage/idb-adapter.test.ts    : MISSING
  - packages/skrebe-web/src/lib/storage/fs-adapter.ts          : MISSING
  - packages/skrebe-web/src/lib/storage/fs-adapter.test.ts     : MISSING
  - packages/skrebe-web/src/lib/storage/feature-detect.ts      : MISSING
  - packages/skrebe-web/src/components/storage/StorageModeProvider.tsx : MISSING
  - packages/skrebe-web/src/components/storage/MigrationPrompt.tsx     : MISSING
  - packages/text-core/src/bundle/sidecar.ts                   : MISSING
  - packages/text-core/src/bundle/sidecar.test.ts              : MISSING

Files expected to be MODIFIED (all present, none yet modified per plan):
  - packages/skrebe-web/src/lib/storage/bundles.ts             : EXISTS (unchanged)
  - packages/skrebe-web/src/lib/storage/db.ts                  : EXISTS (still version(5) at line 122)
  - packages/skrebe-web/src/lib/storage/index.ts               : EXISTS (unchanged)
  - packages/skrebe-web/src/lib/storage/export.ts              : EXISTS (unchanged)
  - packages/skrebe-web/src/app/page.tsx                       : EXISTS (unchanged)
  - packages/skrebe-web/src/app/editor/[id]/page.tsx           : EXISTS (unchanged)
  - packages/skrebe-web/src/hooks/useVersionHistory.ts         : EXISTS (unchanged)
  - packages/text-core/src/bundle/index.ts                     : EXISTS (unchanged)

Symbol search across packages/skrebe-web/src + packages/text-core/src:
  - StorageAdapter | FilesystemStorageAdapter | IndexedDBStorageAdapter
  - StorageModeProvider | sidecarSchema | migrateSidecar | splitBundleSidecar
  - isFilesystemModeAvailable | MigrationPrompt
  → Zero matches. No partial implementation present.

Git state:
  - Branch: main
  - Working tree: only the new spec directory is untracked (?? arkhe/specs/035-adr0012-filesystem-mode/)
  - No feat/filesystem-mode-spec-035 branch exists.

tasks.md status declarations:
  - All 22 tasks: Status: SELECTED
  - Resume Notes: "No implementation has started."
```

---

## Recommendation

**This verification establishes the pre-implementation baseline.** No action is required against the report itself — the absence of files is the expected state for a Draft spec.

When implementation begins, re-run `--verify-arch` after each wave checkpoint:

| Wave | Re-run after    | Expected delta                                                                                                                               |
| ---- | --------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| W1   | T-05 gate green | `adapter.ts`, `idb-adapter.ts`, `idb-adapter.test.ts`, `StorageModeProvider.tsx` should turn green                                           |
| W2   | T-08 gate green | `text-core/bundle/sidecar.ts` + `sidecar.test.ts` should turn green                                                                          |
| W3   | T-13 gate green | `fs-adapter.ts` + `fs-adapter.test.ts` should turn green                                                                                     |
| W4   | T-18 gate green | `feature-detect.ts`, `MigrationPrompt.tsx`, `db.ts` v6 bump should turn green                                                                |
| W5   | T-22 done       | All 10 "Create" files green; data-flow rows shift from DEVIATED to CORRECT; pair this report with `--verify-impl` for final acceptance gate. |

The plan is **internally consistent** (Critical Files Map ↔ tasks ↔ ACs all line up), all "Modify" target files still exist, and reuse patterns trace to confirmed precedent in the existing codebase. There is nothing in the plan to revise before W1 starts.

---

**Report generated by:** `/core:develop @arkhe/specs/035-adr0012-filesystem-mode/ --verify-arch`
**Artifacts analyzed:** `spec.md`, `plan.md`, `tasks.md` (no `api-contract.md` — not applicable to this spec)
