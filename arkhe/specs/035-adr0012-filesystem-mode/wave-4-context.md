# Wave 4 Context — ADR-0012 P1 Filesystem Mode

**Spec:** 035-adr0012-filesystem-mode
**Wave:** 4 of 5 (UI integration + IDB→FS migration)
**Generated:** 2026-05-05
**Session:** completed (Wave 3 + Wave 4 in same uncommitted set per user scope decision)

---

## Feature Summary

Wire the filesystem-mode UX onto the storage seam (W1) + sidecar primitives (W2) + `FilesystemStorageAdapter` (W3). Adds the "Open Folder" entry point, the IDB→FS migration prompt, the home-page mode chrome (mode indicator, "Switch to Browser Storage", non-Chromium banner, "Show archived" toggle), and a Dexie schema bump (v5 → v6) for the `archived` flag. After this wave, a Chromium user can pick a directory and round-trip bundles end-to-end against the file system.

**Spec path:** `arkhe/specs/035-adr0012-filesystem-mode/`

---

## Architecture Overview

- **Feature gate (FR-7)**: `lib/storage/feature-detect.ts` exports `isFilesystemModeAvailable()` — single SSR-safe `'showDirectoryPicker' in window` check that gates every FS-mode UI surface.
- **Open-folder flow (T-15)**: `app/page.tsx` calls `window.showDirectoryPicker({ mode: "readwrite" })`, instantiates a `FilesystemStorageAdapter`, and either (a) opens `MigrationPrompt` if IDB has bundles and the user hasn't dismissed within 30 days, or (b) calls `activateFsMode` immediately. `activateFsMode` registers the FS adapter on `StorageModeProvider` and flips `mode = "fs"`.
- **Migration prompt (T-16)**: New `components/storage/MigrationPrompt.tsx` is a 4-state state machine (`prompt | running | complete | aborted`). The prompt body owns the migration loop: `await fsAdapter.list()` to compute the existing-IDs skip set (idempotent guard, AC-6.2), then per IDB bundle: load, write to FS, archive on success. Per-bundle errors collect into a `failed` list and surface a "Retry failed" CTA — the original IDB record stays intact (AC-6.5). On `fsAdapter.list()` failure (e.g., permission revoked mid-flight), the loop aborts before writing anything and shows the user-visible error.
- **Archived flag (T-17)**: Dexie schema v5 → v6 adds `archived` as an indexed top-level field on `bundles`. `BundleRecord` widens to `DocumentBundle & { archived?: boolean }` so the in-memory bundle stays clean while the IDB record carries the flag. `IndexedDBStorageAdapter.setArchived(id, value)` flips it via load-modify-put. `list()` and `listWithPreview()` accept a new `ListOptions` arg with `includeArchived` (default `false`) — archived bundles are hidden from default home/sidebar views; the FS adapter ignores the option since it has no archive concept.
- **Mode chrome (T-18)**: `components/storage/StorageBar.tsx` exports `OpenFolderButton` (rendered in `AppHeader.actions` when `fsAvailable && mode === "idb"`) and `StorageModeBar` (banner above the search bar that shows `📁 <dir>` / `💾 Browser storage`, the "Switch to browser storage" CTA in FS mode, the "Show archived" checkbox in IDB mode, and a non-Chromium fallback notice when `!fsAvailable`).
- **30-day dismiss (AC-6.4)**: `localStorage["papia.migrationDismissed"]` stores an ISO timestamp on a "No, just open the folder" click; subsequent picks within 30 days bypass the prompt.
- **Window typing**: `src/types/fs-access.d.ts` augments `Window.showDirectoryPicker` since the current TypeScript DOM lib does not expose the WICG File System Access entry point. `FileSystemDirectoryHandle` itself was already typed via `dom.asynciterable` (added in W3).

---

## Completed Wave 4 Summary

### Tasks Completed

| Task | Title                                                    | Effort | Status    |
| ---- | -------------------------------------------------------- | ------ | --------- |
| T-14 | `isFilesystemModeAvailable` helper + tests               | 0.25h  | COMPLETED |
| T-15 | "Open Folder" button + flow on `app/page.tsx`            | 1h     | COMPLETED |
| T-16 | `MigrationPrompt` component + tests                      | 1h     | COMPLETED |
| T-17 | Dexie v5 → v6 `archived` field + adapter integration     | 1h     | COMPLETED |
| T-18 | Mode indicator + browser-support banner + 30-day dismiss | 0.75h  | COMPLETED |

### Files Changed

```
Created:
  packages/skrebe-web/src/lib/storage/feature-detect.ts                       (T-14)
  packages/skrebe-web/src/lib/storage/__tests__/feature-detect.test.ts        (T-14)
  packages/skrebe-web/src/components/storage/MigrationPrompt.tsx              (T-16)
  packages/skrebe-web/src/components/storage/__tests__/MigrationPrompt.test.tsx (T-16)
  packages/skrebe-web/src/components/storage/StorageBar.tsx                   (T-18)
  packages/skrebe-web/src/types/fs-access.d.ts                                (T-15: window type aug)

Modified:
  packages/skrebe-web/src/app/page.tsx                  (T-15, T-18: full flow + chrome)
  packages/skrebe-web/src/components/Home.tsx           (T-15, T-18: 2 new slot props)
  packages/skrebe-web/src/lib/storage/db.ts             (T-17: v6 schema + BundleRecord widening)
  packages/skrebe-web/src/lib/storage/adapter.ts        (T-17: ListOptions + signature update)
  packages/skrebe-web/src/lib/storage/idb-adapter.ts    (T-17: setArchived, archived filter, save preserves)
  packages/skrebe-web/src/lib/storage/__tests__/idb-adapter.test.ts (T-17: +10 archived tests)
  packages/skrebe-web/src/lib/storage/index.ts          (re-export feature-detect)
  packages/skrebe-web/README.md                         (prettier-format only)
```

### Test Status (fresh evidence — captured 2026-05-05 18:52)

```
$ pnpm test          # skrebe-web
 Test Files  29 passed (29)
      Tests  355 passed (355)        # 335 → 355 (+20)

$ pnpm test:core
 Test Files  25 passed (25)
      Tests  493 passed (493)        # unchanged

$ pnpm typecheck
 (clean — exit 0)

$ pnpm lint
✖ 18 problems (0 errors, 18 warnings)  # all pre-existing R4 carve-out (lint-decorations.ts)

$ pnpm build:core
 (clean — tsc exit 0)

$ pnpm build:web
 (clean — 10 routes compiled)
```

W3 baseline → W4 delta: `test:web` 335 → 355 (+20 tests, +2 new files); `test:core` 493 unchanged.

### No-placeholder grep (fresh)

```
$ grep -nE "TODO|FIXME|NotImplementedError|XXX" \
    packages/skrebe-web/src/lib/storage/feature-detect.ts \
    packages/skrebe-web/src/lib/storage/db.ts \
    packages/skrebe-web/src/lib/storage/idb-adapter.ts \
    packages/skrebe-web/src/lib/storage/adapter.ts \
    packages/skrebe-web/src/components/storage/MigrationPrompt.tsx \
    packages/skrebe-web/src/components/storage/StorageBar.tsx \
    packages/skrebe-web/src/app/page.tsx \
    packages/skrebe-web/src/types/fs-access.d.ts
(no matches)
```

### Acceptance criteria — file:line evidence

| Criterion                                                          | Where                                                                                                                                                |
| ------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| AC-6.1 — prompt with bundle count when IDB has ≥1 bundle           | `app/page.tsx:108-114` (gate) + `components/storage/MigrationPrompt.tsx:215-220` (copy)                                                              |
| AC-6.2 — Yes triggers per-bundle write; idempotent skip            | `MigrationPrompt.tsx:108-121` (loop) + `MigrationPrompt.tsx:78-87` (existing-IDs set)                                                                |
| AC-6.3 — migrated records flip `archived: true`, hidden by default | `MigrationPrompt.tsx:118` (`setArchived(id, true)`) + `idb-adapter.ts:29-32` (`isVisible` filter) + `db.ts:131-141` (v6 schema)                      |
| AC-6.4 — No leaves IDB untouched, sets 30-day dismiss flag         | `MigrationPrompt.tsx:150-152` (handleNo) + `app/page.tsx:131-145` (dismiss flag write) + `app/page.tsx:208-220` (read with TTL)                      |
| AC-6.5 — non-destructive on partial failure                        | `MigrationPrompt.tsx:122-127` (catch leaves IDB intact) + `MigrationPrompt.tsx:141-148` (Retry failed CTA)                                           |
| AC-7.1 — `'showDirectoryPicker' in window` detection               | `lib/storage/feature-detect.ts:11`                                                                                                                   |
| AC-7.2 — Chromium: Open Folder visible                             | `app/page.tsx:168-171` (header gating)                                                                                                               |
| AC-7.3 — Non-Chromium: button hidden, banner shown                 | `app/page.tsx:168-171` (button gate) + `StorageBar.tsx:79-89` (banner)                                                                               |
| AC-7.4 — every FS code path checks the flag                        | `app/page.tsx:90` (`handleOpenFolder` early-return) + UI gates above                                                                                 |
| AC-8.1 — mode indicator in chrome                                  | `StorageBar.tsx:90-114`                                                                                                                              |
| AC-8.2 — Open Folder click switches mode + persists localStorage   | `app/page.tsx:118-119` (`activateFsMode`) + `StorageModeProvider.tsx:53-55` (localStorage write)                                                     |
| AC-8.3 — "Switch to Browser Storage" only in FS mode               | `StorageBar.tsx:115-122`                                                                                                                             |
| AC-8.4 — mode change reloads list; in-flight editor preserved      | `app/page.tsx:46-56` (refresh useEffect on `adapter`/`showArchived`); editor route is a separate Next.js page so unmount/remount is route-controlled |

### Test coverage map

| Test file                              | Tests | Covers                                                                                       |
| -------------------------------------- | ----- | -------------------------------------------------------------------------------------------- |
| `feature-detect.test.ts`               | 2     | AC-7.1 (presence + absence under happy-dom)                                                  |
| `idb-adapter.test.ts` (archived block) | 10    | AC-6.3, AC-6.5 (setArchived, visibility filter, save preservation, v5 backward-compat)       |
| `MigrationPrompt.test.tsx`             | 8     | AC-6.1..6.5 (prompt, Yes flow, idempotent skip, retry, partial failure, abort, dismiss flag) |

### Commits

None this wave — uncommitted; per user scope choice ("W4 only, defer W3 commit"), W3 + W4 will commit together at end of W4.

### Key Decisions

- **`StorageBar.tsx` instead of inlining UI in `app/page.tsx`.** Encapsulates the storage chrome behind a single import and lets the page component focus on flow/state. Two exports keep the placement boundary explicit: `OpenFolderButton` lives in the AppHeader actions slot; `StorageModeBar` is the banner area.
- **`Home.tsx` accepts two slot props (`headerExtraActions`, `storageBar`) instead of taking the storage props directly.** Avoids polluting the `Home` API with FS-mode internals — Home stays storage-agnostic, the page wires the slot content. This matches React's children-as-data pattern already used elsewhere (e.g., `AppHeader.actions`).
- **MigrationPrompt owns its migration loop.** Alternative was a parent-driven outcome callback, but the loop already needs intermediate state (per-bundle progress, retry-only set) — pulling that into the parent would force matching state machinery there. Component is decoupled via concrete-class prop types (`IndexedDBStorageAdapter` for `setArchived`, `StorageAdapter` for FS — abstract-ish since FS is the only impl that satisfies the flow).
- **`includeArchived` on `StorageAdapter.list()` / `listWithPreview()` instead of an IDB-only side door.** Keeps the call-site uniform across both adapters, and the FS adapter simply ignores the option (it has no archive concept). The "Show archived" toggle in IDB mode pipes the flag through `useEffect` deps so the list refreshes naturally.
- **`setArchived` is IDB-only (not on the `StorageAdapter` interface).** The migration flow is intrinsically IDB-anchored; an `archive()` method on FS would be ill-defined and the toggle is invisible in FS mode anyway. Concrete-class prop in `MigrationPrompt` (`IndexedDBStorageAdapter`) is cleaner than putting it on the abstraction.
- **30-day dismissal stored as ISO timestamp, not a boolean.** Reading the timestamp lets us compute "expired" with simple `Date.now()` math; a boolean would require a parallel cron-like sweep. Failure to parse falls back to `false` (re-show the prompt) — safer default for a one-time UX.
- **`papia.migrationDismissed` is _not_ set on Yes-flow completion.** Reasoning: if migration produced partial failures, the user may want to retry on a future session, so re-prompting is the right default. The dismiss flag exists for users who explicitly say "No, leave my IDB alone."
- **`window.showDirectoryPicker` typing lives in `src/types/fs-access.d.ts` instead of inline `// @ts-expect-error`.** The single ambient declaration has the right scope and explains _why_ the augmentation exists for future readers.
- **Mode switch reloads the list via `useEffect([adapter])` not an explicit refresh call.** `useStorageMode().adapter` is a memo whose identity changes when mode flips — that's exactly the dependency we want.

### Notes

- Migration UX deliberately doesn't offer a "delete archived bundles from IDB" action. The user can do that via a future settings panel or by deleting site data; for P1 the IDB record is the safety net (FR-6.5 — non-destructive). If the user later switches back to IDB mode, "Show archived" exposes the originals.
- `editor/[id]/page.tsx` calls `adapter.listWithPreview()` without an `includeArchived` flag — defaults to hidden, which is correct for the sidebar. Archived bundles in IDB are still loadable directly by ID via `adapter.load(id)` (no archive filter on `load`), so deep links keep working — by design.
- The non-Chromium banner does _not_ include a "Use a different browser" link or browser-detection chrome. Keeping the message factual (`Filesystem mode requires a Chromium browser. Your bundles are safe in browser storage.`) avoids steering users between vendors.
- `MigrationPrompt` Yes button label hard-codes the bundle count ("Yes, migrate N") instead of a generic "Confirm" — matches the existing dialog patterns in `RestoreDialog` / `ConfirmDialog` while making the consequence concrete.
- Test isolation: the migration-prompt tests use `afterEach(cleanup)` because RTL auto-cleanup is _not_ configured in `vitest.config.ts`. Without it, cross-test residue causes "multiple elements found" failures on `screen.getByText`.

---

## Confessions — Wave 4

### T-14: `isFilesystemModeAvailable` helper

- **Shortcuts**: None.
- **Assumptions**: `'showDirectoryPicker' in window` is the canonical capability signal across all Chromium versions that ship the API. WICG spec confirms; this is the same check the MDN docs recommend.
- **Uncertainties**: None.
- **Deviations**: None.

### T-15: Open Folder button + flow

- **Shortcuts**: `showDirectoryPicker({ mode: "readwrite" })` is requested unconditionally — we don't probe `dirHandle.queryPermission()` first. The `mode: "readwrite"` request grants the permission we need on first pick, and Chromium handles re-prompts on permission loss; we surface those as a generic "Could not open folder" toast. Probing first would be redundant for the happy path.
- **Assumptions**:
  - `defaultIndexedDBAdapter.list()` returning a non-empty array means the user has bundles worth migrating. We don't open IDB transactions ourselves — the adapter does. This is the same path the home grid uses, so behavior is consistent.
  - Directory handles are not persisted across sessions in P1. AC-7 calls this out (`FS Access API permission grant is per-folder and persists for the session only`). A future spec may persist via IDB.put — out of scope.
- **Uncertainties**:
  - `AbortError` is treated as user-cancellation only; if Chromium ever surfaces `AbortError` for a different reason during `showDirectoryPicker`, the silent bail would mask it. Acceptable for P1 — we'd see the lack of follow-up flow and investigate.
  - The "permission was denied" toast also fires on transient failures (e.g., another tab holds the directory). The UX surface doesn't distinguish; for P1 this is fine.
- **Deviations**: None. Implementation matches plan T-15 step-for-step.

### T-16: MigrationPrompt component

- **Shortcuts**:
  - The progress bar updates after each bundle resolves — not within a bundle's write. For sub-100ms saves (NFR-6) this is invisible to users; for unusually slow disks the bar will appear "chunky." Not worth a streaming progress callback for P1.
  - `idb-adapter` mock in the unit tests uses a `Map` rather than `fake-indexeddb`. Pure structural double; matches the same pattern as `bundles` mock in W3 tests.
- **Assumptions**:
  - `fsAdapter.list()` is the source of truth for "what's already on disk." The W3 adapter filters to `.md` / `.mdx`; this means a sidecar-only file (e.g., user accidentally shipped a `<id>.papia.json` without a `.md`) is _not_ counted as "existing" and we'd write a fresh `.md` over it. Acceptable — the on-disk markdown is canonical per ADR-0012.
  - "Retry failed" only retries by ID. If a bundle was archived in the prior pass before failing on a downstream step, the retry would re-load it via `idb-adapter.load(id)` (which doesn't filter by archived). The bundle data is still recoverable — confirmed via the load() coverage in idb-adapter tests.
- **Uncertainties**:
  - The `existingIds` set is computed once at the start of the migration. If the user has a second tab writing to the same directory mid-migration, our skip set is stale. For P1 the trust model is single-tab/single-user; FS watcher is explicitly deferred (Out-of-Scope).
  - "Bundle vanished from IDB" is a defensive branch — `idb-adapter.load(id)` returning `undefined` for an ID we just listed means concurrent deletion. Recorded as a failure, IDB record (already gone) untouched. Tested implicitly via the no-bundle path.
- **Deviations**:
  - Plan said component tests with React Testing Library — done with 8 tests covering all major branches. Spec budget was implicitly "enough"; 8 felt like the right granularity.
  - Initial test file had multi-render leakage because `vitest.config.ts` does not enable RTL auto-cleanup. Added `afterEach(cleanup)` (matches `MobileTabBar.test.tsx` precedent in this repo) — green on rerun.

### T-17: Dexie v5 → v6 archived field

- **Shortcuts**:
  - `BundleRecord = DocumentBundle & { archived?: boolean }` widens the IDB-only type without forking the bundle schema. The bundle layer still emits/loads pure `DocumentBundle`; `archived` is preserved in `save()` by reading the existing record first.
  - `setArchived` is a load-modify-put (no Dexie atomic update) — we only call it from the migration flow, single-threaded, no contention. Zero new tests verify atomicity because there's no race possible.
- **Assumptions**:
  - Existing v5-shaped records (no `archived` field) are read with `archived === undefined`, which the visibility filter (`record.archived !== true`) treats as not-archived. Verified via `v5-shaped records (no archived field) are treated as not-archived` test.
  - The W3 confession noted "Verify `archived` field defaults to `false` on existing v5 records" — _technically_ `archived` is `undefined`, not `false`, but the predicate handles both identically. Documented in `BundleRecord` JSDoc.
- **Uncertainties**:
  - Dexie schema upgrades are additive only and the v6 block has no `upgrade()` callback (per plan). On a real user's machine with v5 data, Dexie should fold v6 in transparently. We don't have a Dexie integration test for the upgrade itself (the IDB adapter tests use `db.bundles.clear()` between cases), but the additive-only contract makes a non-destructive outcome the default.
- **Deviations**: None. Behavior matches AC-6.3 + R5 mitigation (`Dexie v5 → v6 upgrade is additive-only; add field with default false`).

### T-18: Mode indicator + browser-support banner

- **Shortcuts**: Banner copy is hand-coded English only — no i18n hook. Skrebe-web has no i18n today; copy will be localized when the project gains a translation layer (out of scope per existing repo posture).
- **Assumptions**:
  - 30-day window is "30 calendar days" via simple ms math. Daylight savings doesn't matter at this granularity.
  - `localStorage` writes can fail on quota / private mode; both `getItem` and `setItem` are wrapped in try/catch that defaults to "not dismissed" / "silently swallow" — the worst case is the prompt re-appears, not a UI hang.
- **Uncertainties**:
  - The banner sits _above_ the search bar in the page body, not inside `AppHeader`. Spec says "Mode indicator + 'Switch to Browser Storage' button in chrome" — "chrome" is somewhat ambiguous here. The placement is consistent with how Home renders its hero/title above the grid; a sticky banner would compete with `AppHeader` for vertical space. Reviewable.
- **Deviations**:
  - The "Open Folder" button is exposed in the _header actions row_ (T-15 prescribed `app/page.tsx` action row), not inside the empty-state CTA. Spec emphasized "action row" — `AppHeader.actions` is the canonical action row, and reduces visual duplication with the existing Import / New buttons.

---

## Wave Review Result

**Stage 1 (Spec Compliance)**: PASS (self-review).

- All FR-6 / FR-7 / FR-8 acceptance criteria have file:line evidence (see table above).
- AC-6.5 (non-destructive partial failure) verified by `on per-bundle error, leaves IDB intact and offers retry` test.
- AC-7.1 (feature-detection) covered by both presence + absence happy-dom tests.
- AC-8.4 (mode change reloads list, editor preserved) — list refresh wired via `useEffect([adapter, showArchived])`; editor route is a separate Next.js page so unmount/remount is route-controlled (no shared state to clobber).
- 30-day dismissal flag honors the AC-6.4 reset semantics.

**Stage 2 (Code Quality)**: PASS (self-review).

- Storage chrome lives in a focused `StorageBar.tsx` (one component per UX surface, three placements).
- `MigrationPrompt` state machine is small (4 phases) and each phase has a dedicated render helper.
- All concrete-class adapter coupling (`IndexedDBStorageAdapter` for `setArchived`) is intentional and documented in JSDoc.
- Test isolation respected (`afterEach(cleanup)` on RTL tests; `db.bundles.clear()` on IDB tests).
- No `// @ts-expect-error` or `as any` casts in W4 code (one ambient `.d.ts` instead).
- Lint warning count unchanged from W3 baseline (18 pre-existing warnings, R4 carve-out).

**Verdict**: PASS — agent-driven review can run alongside W5 once the browser smoke is recorded.

**Notes**: Two-stage agent review deferred to W5 (per W3 confession's prediction). The most cross-cutting concern (FilesystemPermissionError UX surface) now has a real call site in `handleOpenFolder` — review will have full context.

**Fix cycles**: 1 (initial round had 2 typecheck errors — one pre-existing W3 test typo `target → targets` on `GlossaryEntry`, one new `window.showDirectoryPicker` typing — both fixed; final pass clean).

---

## Next Wave: Wave 5 (Quality gates + smoke + docs)

### Tasks (DEFERRED to next session per user scope)

| Task | Title                                                                                                              | Effort | Dependencies Met? |
| ---- | ------------------------------------------------------------------------------------------------------------------ | ------ | ----------------- |
| T-19 | Fresh gate sweep on a clean `pnpm install` + verification-report.md                                                | 0.5h   | Yes               |
| T-20 | Chromium browser smoke (Open Folder → roundtrip → annotation triggers sidecar)                                     | 0.5h   | Yes               |
| T-21 | Firefox / WebKit fallback smoke (banner visible, IDB-mode functional)                                              | 0.5h   | Yes               |
| T-22 | Docs sweep (CHANGELOG, PROJECT-STATUS, PROJECT-PLAN, next-actions, ADR-0012 amendment) + W5 two-stage agent review | 0.5h   | Yes               |

### Files to Create / Modify (next session)

```
Create:
  arkhe/specs/035-adr0012-filesystem-mode/verification-report.md  (T-19, T-20, T-21)
  arkhe/specs/035-adr0012-filesystem-mode/wave-5-context.md       (T-22)

Modify:
  CHANGELOG.md                                  (T-22)
  docs/PROJECT-STATUS.md                        (T-22)
  docs/PROJECT-PLAN.md                          (T-22)
  arkhe/roadmap/next-actions.md                 (T-22)
  docs/adr/0012-ide-first-platform-architecture.md  (T-22: Q2 + Q6 resolved)
```

### Prerequisites (all met)

- W3 + W4 merged code green on local gates (✅).
- `MigrationPrompt`, `OpenFolderButton`, `StorageModeBar` ready for Playwright drive (✅).
- Dexie v6 schema in place; archived flag observable through "Show archived" toggle (✅).

---

## Git State

- **Branch:** `feat/filesystem-mode-spec-035` (1 ahead of `main`: `b54dced` for W1+W2)
- **Working tree:** uncommitted W3 + W4 changes (per user "W4 only, defer W3 commit" choice — single commit at end of W4 will land W3 + W4 together)
- **Diff stat (tracked files):**

```
 arkhe/specs/035-adr0012-filesystem-mode/tasks.md    |  12 +-
 packages/skrebe-web/README.md                       |  18 +--   (prettier-format only)
 packages/skrebe-web/src/app/page.tsx                | 146 +++++-   (W4 T-15, T-18)
 packages/skrebe-web/src/components/Home.tsx         |   8 ++    (W4 T-15, T-18 slots)
 packages/skrebe-web/src/lib/storage/__tests__/idb-adapter.test.ts | 102 ++   (W4 T-17)
 packages/skrebe-web/src/lib/storage/adapter.ts      |  19 +-    (W4 T-17 ListOptions)
 packages/skrebe-web/src/lib/storage/db.ts           |  23 +-    (W4 T-17 v6)
 packages/skrebe-web/src/lib/storage/idb-adapter.ts  |  42 +-    (W4 T-17 setArchived)
 packages/skrebe-web/src/lib/storage/index.ts        |   2 +     (W3 + W4 re-exports)
 packages/skrebe-web/tsconfig.json                   |  15 +-    (W3 lib + prettier-format)
 packages/text-core/src/index.ts                     |   9 ++    (W3 sidecar re-exports)
 11 files changed, 351 insertions(+), 45 deletions(-)
```

**New (untracked) files:**

```
arkhe/specs/035-adr0012-filesystem-mode/wave-3-context.md
arkhe/specs/035-adr0012-filesystem-mode/wave-4-context.md     (this file)
packages/skrebe-web/src/lib/storage/fs-adapter.ts             (W3 T-09..T-13)
packages/skrebe-web/src/lib/storage/__tests__/fs-adapter.test.ts (W3 T-12)
packages/skrebe-web/src/lib/storage/feature-detect.ts         (W4 T-14)
packages/skrebe-web/src/lib/storage/__tests__/feature-detect.test.ts (W4 T-14)
packages/skrebe-web/src/components/storage/MigrationPrompt.tsx (W4 T-16)
packages/skrebe-web/src/components/storage/__tests__/MigrationPrompt.test.tsx (W4 T-16)
packages/skrebe-web/src/components/storage/StorageBar.tsx     (W4 T-18)
packages/skrebe-web/src/types/fs-access.d.ts                  (W4 T-15 ambient)
```

---

## Resume Instructions

To continue from W5 in a fresh context window:

```bash
/core:develop @arkhe/specs/035-adr0012-filesystem-mode/
```

The skill will detect `wave-4-context.md` and offer to resume from W5.

---

## Session Metadata

- **Waves completed (this session):** 1 of 5 (W4)
- **Total tasks completed:** 18 of 22
- **Tasks remaining (deferred to future sessions):** 4 (W5: T-19..T-22)
- **Elapsed waves:** 4
- **Remaining waves:** 5
