# Wave 1 Context — ADR-0012 P1 Filesystem Mode

**Spec:** 035-adr0012-filesystem-mode
**Wave:** 1 of 5 (StorageAdapter seam, no behavior change)
**Generated:** 2026-05-05
**Session:** completed (W1 only — W2 follows in same session per user's "Waves 1-2" scope)

---

## Feature Summary

Insert a `StorageAdapter` seam in `packages/skrebe-web/src/lib/storage/` so a future filesystem-backed adapter (W3) can plug in next to the existing Dexie/IndexedDB path with no behavior change for current users. Selects the active adapter via a React context (`StorageModeProvider`) seeded from `localStorage`-persisted mode preference.

**Spec path:** `arkhe/specs/035-adr0012-filesystem-mode/`

---

## Architecture Overview

- **Interface seam** (`lib/storage/adapter.ts`): `StorageAdapter` covers `list`, `load`, `save`, `delete`, `listWithPreview`, `create`, `addReviewEvent`. All async; preview/create types live in `adapter.ts`.
- **IDB implementation** (`lib/storage/idb-adapter.ts`): `IndexedDBStorageAdapter implements StorageAdapter` wraps the existing `BundleDatabase` Dexie singleton. Behavior is byte-identical to the previous module-level functions in `bundles.ts`.
- **Module-level wrappers** (`lib/storage/bundles.ts`): `createBundle`, `saveBundle`, `loadBundle`, `listBundles`, `listBundlesWithPreview`, `deleteBundle` now delegate to a `defaultIndexedDBAdapter` singleton. Pure helper `addReviewEvent(bundle, event)` is preserved verbatim — it never touched storage.
- **Context** (`components/storage/StorageModeProvider.tsx`): Provides `{ mode, setMode, adapter, registerFsAdapter }`. Default mode `"idb"`; `"fs"` placeholder routes to IDB until W3 calls `registerFsAdapter()`. Persists `papia.storageMode` to `localStorage`.
- **Hooks**: `useStorageMode()` returns full context, `useStorageAdapter()` returns just the active adapter.
- **Wired** into `app/layout.tsx` between `SettingsProvider` and `{children}`.

---

## Completed Wave 1 Summary

### Tasks Completed

| Task | Title                                       | Effort | Status    |
| ---- | ------------------------------------------- | ------ | --------- |
| T-01 | Define StorageAdapter interface             | 0.5h   | COMPLETED |
| T-02 | Implement IndexedDBStorageAdapter           | 2h     | COMPLETED |
| T-03 | StorageModeProvider context                 | 0.5h   | COMPLETED |
| T-04 | useStorageAdapter hook + migrate call sites | 1h     | COMPLETED |
| T-05 | IDB parity test + W1 quality gate           | 1h     | COMPLETED |

### Files Changed

```
Created:
  packages/skrebe-web/src/lib/storage/adapter.ts                          (T-01)
  packages/skrebe-web/src/lib/storage/idb-adapter.ts                      (T-02)
  packages/skrebe-web/src/lib/storage/__tests__/idb-adapter.test.ts       (T-05)
  packages/skrebe-web/src/components/storage/StorageModeProvider.tsx      (T-03)

Modified:
  packages/skrebe-web/src/lib/storage/bundles.ts        (T-02 — thin wrappers)
  packages/skrebe-web/src/lib/storage/index.ts          (T-01 — re-export adapter + idb-adapter)
  packages/skrebe-web/src/app/layout.tsx                (T-03 — wire StorageModeProvider)
  packages/skrebe-web/src/app/page.tsx                  (T-04 — useStorageAdapter)
  packages/skrebe-web/src/app/editor/[id]/page.tsx      (T-04 — useStorageAdapter)
```

### Test Status (fresh evidence)

- **`pnpm -C packages/skrebe-web test`**: 26 files / 314 tests passing (was 25 / 301 → +1 file / +13 parity tests)
- **`pnpm test:core`**: 24 files / 474 tests passing (unchanged)
- **`pnpm lint`**: 0 errors, 18 pre-existing warnings (all in `lib/editor/lint-decorations.ts`, unrelated)
- **`pnpm build:web`**: clean (Next.js production build successful, all 5 routes compiled)

### Grep audit — direct `db` imports outside `idb-adapter.ts`

```
packages/skrebe-web/src/hooks/useEffectiveGlossary.ts:12   — pre-existing, R4 carve-out (globalGlossary table, P4 scope)
packages/skrebe-web/src/hooks/useDictionaryEntries.ts:12   — pre-existing, R4 carve-out (wordCorrections table, P4 scope)
packages/skrebe-web/src/lib/seed/seed-demo.ts:8            — pre-existing, demo seed (out-of-scope for adapter)
packages/skrebe-web/src/app/editor/[id]/page.tsx:41        — pre-existing, reads wordCorrections (R4 carve-out)
```

Zero **new** leaks introduced by Wave 1. All 4 existing leaks touch tables outside the bundle layer (P4 scope).

### Commits

None this wave — uncommitted; will commit at end of W2 per user's scope.

### Key Decisions

- **Pure `addReviewEvent(bundle, event)` preserved verbatim** in `bundles.ts`. The adapter method `addReviewEvent(id, event): Promise<void>` is a separate load+modify+save path; existing call site at `editor/[id]/page.tsx:454` continues to use the pure helper because it transforms in-memory React state, not storage. See "Deviations" below.
- **`CreateBundleInput` lifted from `bundles.ts` to `adapter.ts`** so both `IndexedDBStorageAdapter.create()` and the legacy `createBundle()` wrapper share the same input type.
- **`StorageModeProvider` placed at `components/storage/`**, not `context/`, to honor the plan's directory layout (which colocates `MigrationPrompt.tsx` under the same path in W4). Minor divergence from existing convention (`ThemeContext`, `SettingsContext` live in `context/`).
- **`registerFsAdapter` callback** added to the context value as a forward-looking seam for W3. Until then, switching to `mode="fs"` falls back to the IDB adapter — the mode flag is purely cosmetic and there's no UI to flip it yet.

### Notes

- Test count baseline: spec.md said 335 `test:web` tests; actual is 301. Spec author count was stale or counted differently. New baseline is 301 → 314 after W1 parity tests.
- `useVersionHistory.ts` was _not_ modified despite plan listing it as a T-04 touch. The hook routes all bundle mutations through the `onBundleChange` callback (which the editor page already routes through `adapter.save`), so no DB calls happen inside the hook itself. Plan qualifier "adapter-aware where it touches bundle table" accepts this.
- `export.ts` was also not modified for the same reason: `parseImportedBundle` only parses + validates and writes to the TM table; the `saveBundle(imported)` call in `app/page.tsx:54` is what writes the bundle, and that already goes through `adapter.save()` after T-04.

---

## Confessions — Wave 1

### T-01: Define StorageAdapter interface

- **Shortcuts**: None.
- **Assumptions**: The interface includes `create(input?)` even though spec.md FR-1 only enumerates `list/load/save/delete/listWithPreview/addReviewEvent`. Reasoning: the existing `createBundle()` is the only way new bundles get an ID + initial review event, so leaving it as a free function while everything else flows through the adapter would split the surface awkwardly. Confess this addition explicitly so the spec reviewer can flag if they disagree.
- **Uncertainties**: None.
- **Deviations**: Added `create(input?)` to the interface (not enumerated in FR-1). Lifted `BundlePreview` and `CreateBundleInput` types into `adapter.ts`.

### T-02: Implement IndexedDBStorageAdapter

- **Shortcuts**: None.
- **Assumptions**: The existing `bundles.ts` behavior was already correct; preserving byte-equivalence means copying the logic verbatim into class methods. Existing tests guarantee no regression.
- **Uncertainties**: None.
- **Deviations**: `addReviewEvent(id, event)` on the adapter does load+modify+save (matching the FR-1 signature). The existing pure helper `addReviewEvent(bundle, event)` in `bundles.ts` is preserved with a different signature. Two functions of the same name with different shapes is a wart; long-term we may want to rename the pure helper (e.g., `appendReviewEvent`). Logged as a future cleanup.

### T-03: StorageModeProvider context

- **Shortcuts**: None.
- **Assumptions**: localStorage `papia.storageMode` is read synchronously in `useState` initializer (matches existing `ThemeContext` pattern). Server render path returns the default `"idb"` mode to avoid hydration mismatches.
- **Uncertainties**: None.
- **Deviations**: Provider lives in `components/storage/` (per plan), not `context/` (existing convention). Minor; documented above.

### T-04: useStorageAdapter + migrate call sites

- **Shortcuts**: None.
- **Assumptions**: `useVersionHistory.ts` and `export.ts` don't need adapter wiring because they don't touch the `bundles` table directly. `app/page.tsx` and `app/editor/[id]/page.tsx` are the only two surfaces that needed migration.
- **Uncertainties**: `useAutosave` has a pre-existing concern where `onSave` is a fresh closure each render, causing the autosave effect to clear/reschedule on every render. My change doesn't fix or worsen that; tests pass.
- **Deviations**: The editor page's `addReviewEvent` import remains (pure helper); only `loadBundle/saveBundle/listBundlesWithPreview/createBundle` were migrated to `adapter.*`.

### T-05: IDB parity test + W1 quality gate

- **Shortcuts**: None.
- **Assumptions**: `fake-indexeddb/auto` (already in use by existing `bundles.test.ts`) is a sufficient stand-in for the parity guarantee. Real-browser IndexedDB will be exercised in W5 smoke tests.
- **Uncertainties**: None.
- **Deviations**: Spec target was "335 → 336+". Actual baseline was 301 → 314 (+13). Test-count delta is fine; baseline number was stale in the spec.

---

## Wave Review Result

**Stage 1 (Spec Compliance)**: pending — will run at the end of W2 since W1+W2 share a session per user scope.
**Stage 2 (Code Quality)**: pending.
**Verdict**: pending.
**Fix cycles**: 0 (so far).

Per user scope ("Waves 1-2"), the two-stage review will run after W2 as a single combined pass.

---

## Next Wave: Wave 2 (Sidecar schema + lazy-create)

### Tasks

| Task | Title                                               | Effort | Dependencies Met? |
| ---- | --------------------------------------------------- | ------ | ----------------- |
| T-06 | Sidecar Zod schema in `text-core/bundle/sidecar.ts` | 1h     | Yes               |
| T-07 | Sidecar schema tests                                | 0.5h   | Yes (after T-06)  |
| T-08 | `splitBundleSidecar` helper + W2 quality gate       | 1h     | Yes (after T-06)  |

### Files to Create / Modify

```
Create:
  packages/text-core/src/bundle/sidecar.ts
  packages/text-core/src/bundle/sidecar.test.ts

Modify:
  packages/text-core/src/bundle/index.ts        (re-export sidecar types + helpers)
```

### Prerequisites

- W1 adapter seam in place (✅).
- `text-core` NodeNext + `.js` extension posture established in PR #70 (✅ confirmed via verification report).

---

## Git State

- **Branch:** `feat/filesystem-mode-spec-035` (created from `main`)
- **Working tree:** uncommitted W1 changes; spec dir untracked.
- **Diff stat:** ~+44 / -136 lines across 5 modified files; 4 new files (adapter, idb-adapter, parity test, StorageModeProvider).

---

## Resume Instructions

W2 follows directly in this session. To resume from a fresh context window after W2:

```bash
/core:develop @arkhe/specs/035-adr0012-filesystem-mode/
```

---

## Session Metadata

- **Waves completed:** 1 of 5
- **Total tasks completed:** 5 of 22
- **Tasks deferred:** 0 (W3-W5 remain SELECTED, will be handled in a future session)
- **Elapsed waves:** 1
- **Remaining waves (this session):** W2
- **Remaining waves (overall):** W3, W4, W5
