# Plan 035: ADR-0012 P1 — Filesystem Mode in skrebe-web

**Spec:** 035-adr0012-filesystem-mode
**Status:** Draft
**Created:** 2026-05-05

---

## Approach

Single spec, single PR (or one PR per wave with merge-on-green if it grows), sequenced into 5 independently reviewable waves. The work is layered:

```
W1  StorageAdapter interface + IDB adapter        (no-op refactor — behavior unchanged)
        │
W2  Sidecar Zod schema + lazy-create helper       (text-core change, no UI yet)
        │
W3  Filesystem adapter (FS Access API)            (new code, mocked-handle tests)
        │
W4  UI: Open Folder, mode toggle, IDB→FS prompt   (UX surface)
        │
W5  Quality gates + browser smoke + docs          (release-readiness)
```

Each wave ends with a quality gate (lint + tests + build), confessions in `wave-{N}-context.md`, and a two-stage review (spec compliance, then code quality). W5 also performs the cross-browser smoke (Chromium + Firefox + WebKit via Playwright CLI).

---

## Wave 1 — StorageAdapter seam (no behavior change)

**Goal:** Insert the seam without changing any user-visible behavior. Existing 335 `test:web` tests must remain green.

| Task     | Description                                                                                                                                                                                                                                                           | Effort |
| -------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ |
| **T-01** | Define `StorageAdapter` interface in `packages/skrebe-web/src/lib/storage/adapter.ts`. Methods: `list()`, `load(id)`, `save(bundle)`, `delete(id)`, `listWithPreview()`, `addReviewEvent(id, event)`. Document return shapes with JSDoc.                              | 0.5h   |
| **T-02** | Implement `IndexedDBStorageAdapter` in `idb-adapter.ts` by extracting current Dexie code from `bundles.ts`. `bundles.ts` becomes thin wrappers over the active adapter.                                                                                               | 2h     |
| **T-03** | Add `StorageModeProvider` React context in `packages/skrebe-web/src/components/storage/StorageModeProvider.tsx`. Reads/writes `papia.storageMode` localStorage key. Default `"idb"`.                                                                                  | 0.5h   |
| **T-04** | Wire `useStorageAdapter()` hook returning the active adapter. Migrate call sites: `app/page.tsx`, `app/editor/[id]/page.tsx`, `useVersionHistory.ts`.                                                                                                                 | 1h     |
| **T-05** | Parity test in `packages/skrebe-web/src/lib/storage/idb-adapter.test.ts` — adapter operations vs direct Dexie calls produce identical output for list/load/save/delete on a fixture bundle. **Quality gate:** all 335 `test:web` + 474 `test:core` green; lint clean. | 1h     |

**Wave-end gate:**

- [ ] `pnpm lint` clean
- [ ] `pnpm test:web` 335 → 336+ tests, all green (parity test added)
- [ ] `pnpm test:core` 474 unchanged, all green
- [ ] `pnpm build:web` clean
- [ ] Grep audit: zero direct `import .* db .* lib/storage/db` outside `idb-adapter.ts`
- [ ] `wave-1-context.md` confessions recorded

---

## Wave 2 — Sidecar schema + lazy-create

**Goal:** Drop the sidecar Zod schema into `text-core` and the lazy-create helper, ahead of the FS adapter that consumes them.

| Task     | Description                                                                                                                                                                                                                                                                             | Effort |
| -------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ |
| **T-06** | Author Zod schema in `packages/text-core/src/bundle/sidecar.ts`. Mirror `packages/text-core/src/config/schema.ts` style (`.strict()`, `.optional()`, discriminated unions where needed). Export `sidecarSchema`, `type Sidecar`, `migrateSidecar(raw): Sidecar`.                        | 1h     |
| **T-07** | Unit tests in `packages/text-core/src/bundle/sidecar.test.ts` — schema accepts valid v1.0, rejects unknown top-level fields (`.strict()`), `migrateSidecar` handles unversioned input by setting `sidecarVersion: "1.0"`.                                                               | 0.5h   |
| **T-08** | Helper `splitBundleSidecar(bundle): { markdown: string; sidecar?: Sidecar }` in same file. Returns `{ markdown }` only when no sidecar payload exists (lazy-create path). Tests cover: empty annotations + empty glossaryRefs + no TM → no sidecar; first annotation → sidecar emerges. | 1h     |

**Wave-end gate:**

- [ ] `pnpm test:core` 474 → 484+ tests, all green
- [ ] `pnpm build:core` clean (NodeNext + `.js` extensions preserved per PR #70)
- [ ] `text-core` re-exports (`packages/text-core/src/bundle/index.ts`) include `Sidecar`, `sidecarSchema`, `migrateSidecar`, `splitBundleSidecar`
- [ ] `wave-2-context.md` confessions recorded

---

## Wave 3 — FilesystemStorageAdapter

**Goal:** Implement `FilesystemStorageAdapter` against File System Access API, using the W2 sidecar helpers. All tests use mocked handles — no real filesystem.

| Task     | Description                                                                                                                                                                                                                                                                                                            | Effort |
| -------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ |
| **T-09** | Implement `FilesystemStorageAdapter` in `packages/skrebe-web/src/lib/storage/fs-adapter.ts`. Constructor takes `FileSystemDirectoryHandle`. `list()` iterates `dirHandle.values()`, filters `.md`/`.mdx`. `save()` uses `getFileHandle(name, { create: true })` + `createWritable()`. `delete()` uses `removeEntry()`. | 2h     |
| **T-10** | `splitBundleSidecar` integration: `save(bundle)` writes `<id>.md` always; writes `<id>.papia.json` only if sidecar payload non-empty. Verify lazy-create end-to-end.                                                                                                                                                   | 0.5h   |
| **T-11** | `load(id)` reads `<id>.md`, optionally reads `<id>.papia.json`, reconstructs in-memory bundle. Bundle ID derived from filename (sans extension); other metadata defaults applied if no sidecar.                                                                                                                        | 1h     |
| **T-12** | Mocked-handle tests in `packages/skrebe-web/src/lib/storage/fs-adapter.test.ts`. Vitest `vi.fn()` factories build fake `FileSystemDirectoryHandle` / `FileSystemFileHandle` / `FileSystemWritableFileStream`. Cover all FR-3 ACs (3.1–3.6).                                                                            | 1.5h   |
| **T-13** | Round-trip parity test: a bundle saved through `IndexedDBStorageAdapter` then re-loaded through `FilesystemStorageAdapter` (after a migration step) yields identical content.                                                                                                                                          | 0.5h   |

**Wave-end gate:**

- [ ] `pnpm test:web` ~336 → ~351+ tests, all green
- [ ] `pnpm build:web` clean
- [ ] `wave-3-context.md` confessions recorded

---

## Wave 4 — UI integration + IDB→FS migration

**Goal:** User-facing surface for filesystem mode + the migration prompt.

| Task     | Description                                                                                                                                                                                                                                       | Effort |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ |
| **T-14** | Browser-support feature detection helper `isFilesystemModeAvailable()` in `packages/skrebe-web/src/lib/storage/feature-detect.ts`. Returns `'showDirectoryPicker' in window`.                                                                     | 0.25h  |
| **T-15** | "Open Folder" button on `app/page.tsx`. Hidden if `!isFilesystemModeAvailable()`. Click → `showDirectoryPicker()` → if IDB has bundles → show migration prompt; otherwise switch mode immediately.                                                | 1h     |
| **T-16** | Migration prompt component `packages/skrebe-web/src/components/storage/MigrationPrompt.tsx`. Yes/No actions; Yes runs per-bundle migration with progress (toast or inline progress bar). On any error: abort with retry option, leave IDB intact. | 1h     |
| **T-17** | Dexie schema bump v5 → v6: add `archived: boolean` field to bundles table. Update `db.ts` upgrade block. Migration writes flip `archived: true` on IDB records after FS write succeeds. Filter list views to hide archived by default.            | 1h     |
| **T-18** | Mode indicator + "Switch to Browser Storage" button in chrome on `app/page.tsx`. Banner for non-Chromium browsers.                                                                                                                                | 0.75h  |

**Wave-end gate:**

- [ ] `pnpm test:web` adds component tests for `MigrationPrompt`, all green
- [ ] `pnpm build:web` clean
- [ ] Manual browser walkthrough on Chromium dev server: Open Folder → migrate prompt → verify files written
- [ ] `wave-4-context.md` confessions recorded

---

## Wave 5 — Quality gates + smoke + docs

**Goal:** Release-readiness. All gates fresh, browser smoke recorded, docs synced.

| Task     | Description                                                                                                                                                                                                                                                                | Effort |
| -------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ |
| **T-19** | Run all gates fresh: `pnpm lint`, `pnpm test:core`, `pnpm test:web`, `pnpm build:core`, `pnpm build:web`, repo-root pre-push typecheck. Capture command output into `verification-report.md`.                                                                              | 0.5h   |
| **T-20** | Browser smoke (Chromium via Playwright CLI): "Open Folder" → pick an empty dir → create new doc → edit → Cmd+S → verify `.md` lands on disk → reload page in FS mode → verify content roundtrips. Capture screenshots.                                                     | 0.5h   |
| **T-21** | Firefox/Safari fallback verification (Playwright CLI with `firefox` / `webkit` engine): banner visible, "Open Folder" hidden, IDB-mode functional. Capture screenshots.                                                                                                    | 0.5h   |
| **T-22** | Update `CHANGELOG.md`, `docs/PROJECT-STATUS.md` (Phase row 5 (ADR-0012 P1)), `docs/PROJECT-PLAN.md` (Phase 5 detail), `arkhe/roadmap/next-actions.md` (move P1 to Done; surface P2 / Modal endpoint as next). **Two-stage wave review** + `wave-5-context.md` confessions. | 0.5h   |

**Wave-end gate / Spec acceptance:**

- [ ] All FR-1..FR-8 acceptance criteria pass
- [ ] All NFR-1..NFR-6 honored
- [ ] `verification-report.md` written with command outputs
- [ ] Two-stage wave review (spec compliance, then code quality) passes
- [ ] `wave-5-context.md` confessions recorded

---

## Critical Files Map

### Create

```
packages/skrebe-web/src/lib/storage/
├── adapter.ts                 (T-01)  StorageAdapter interface
├── idb-adapter.ts             (T-02)  IndexedDBStorageAdapter
├── idb-adapter.test.ts        (T-05)  Parity tests
├── fs-adapter.ts              (T-09)  FilesystemStorageAdapter
├── fs-adapter.test.ts         (T-12)  Mocked-handle tests
└── feature-detect.ts          (T-14)  isFilesystemModeAvailable()

packages/skrebe-web/src/components/storage/
├── StorageModeProvider.tsx    (T-03)  React context + localStorage
└── MigrationPrompt.tsx        (T-16)  IDB→FS migration dialog

packages/text-core/src/bundle/
├── sidecar.ts                 (T-06, T-08)  Zod schema, types, lazy-create helpers
└── sidecar.test.ts            (T-07)  Schema validation tests
```

### Modify

```
packages/skrebe-web/src/
├── lib/storage/bundles.ts            delegate to adapter (T-02)
├── lib/storage/db.ts                 Dexie v5 → v6 (T-17)
├── lib/storage/index.ts              re-export new types (T-01)
├── lib/storage/export.ts             adapter-aware import path (T-04)
├── app/page.tsx                      "Open Folder" UI, mode indicator, migration trigger (T-15, T-18)
├── app/editor/[id]/page.tsx          load/save via adapter (T-04)
└── hooks/useVersionHistory.ts        adapter-aware version pruning if it touches bundle table (T-04)

packages/text-core/src/bundle/
└── index.ts                          re-export sidecar types (T-06)

CHANGELOG.md                          (T-22)
docs/PROJECT-STATUS.md                (T-22)
docs/PROJECT-PLAN.md                  (T-22)
arkhe/roadmap/next-actions.md         (T-22)
```

---

## Verification (per wave)

| Wave | Verification                                                                                                                       |
| ---- | ---------------------------------------------------------------------------------------------------------------------------------- |
| W1   | `pnpm test:web` (no test count change at minimum, parity test added), `pnpm build:web` clean, parity test green, grep audit passes |
| W2   | `pnpm test:core` adds ~10 tests, all green; `pnpm build:core` clean                                                                |
| W3   | `pnpm test:web` adds ~15 tests (mocked handles), all green                                                                         |
| W4   | Manual browser walkthrough on Chromium dev server (no automated yet)                                                               |
| W5   | Full gate sweep + Playwright smoke (Chromium + Firefox + WebKit) + docs synced + `verification-report.md`                          |

---

## Reused Patterns (see also `reuse-matrix.md`)

- **Zod schema style:** mirror `packages/text-core/src/config/schema.ts` (`.strict()`, `.optional()`, `z.infer<typeof>`, discriminated unions where needed).
- **Migration pattern:** sidecar gets its own `migrateSidecar()` mirroring `migrateBundle()` shape in `packages/text-core/src/bundle/migrate.ts`.
- **Spec format:** copy headings + section order from `arkhe/specs/029-adr0012-target-optional/spec.md`.
- **Task structure:** copy wave layout from `arkhe/specs/034-adr0012-papia-text-cli/tasks.md`.
- **Adapter pattern:** existing service-style modules (`TranslationMemoryService`, `UserWordService`, `WordCorrectionService`, `GlobalGlossaryService`) already follow an "object with methods" pattern — `StorageAdapter` is the same idea, lifted to interface so two implementations can swap at runtime.

---

## ADR Open Questions Closed by This Spec

| Question                                                                           | Resolution                                                                                                                                                                                                    |
| ---------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Q2** — Migration story for existing IndexedDB bundles when filesystem mode lands | FR-6: auto-prompt on first "Open Folder" with IDB bundles; non-destructive (IDB record persists, marked `archived: true`); idempotent (skip files that already exist); dismissible with 30-day reminder reset |
| **Q6** — Sidecar schema vs bundle schema                                           | FR-4: bundle stays at v0.3; sidecar versioned independently as `sidecarVersion: "1.0"`; `migrateSidecar()` pattern established now for future versioning                                                      |

ADR-0012 will need a follow-up note marking Q2 and Q6 resolved (work item: T-22 docs sweep, or a separate ADR amendment if the reviewer prefers).
