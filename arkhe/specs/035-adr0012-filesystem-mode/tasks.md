# Tasks — 035-adr0012-filesystem-mode

**Spec:** [`spec.md`](./spec.md) | **Plan:** [`plan.md`](./plan.md) | **Reuse Matrix:** [`reuse-matrix.md`](./reuse-matrix.md)

**Total Effort:** ~14–16h across 22 tasks in 5 waves
**Branch (planned):** `feat/filesystem-mode-spec-035` (create from `main` after spec sign-off)

---

## ⏸ Resume Notes

**Resume command:**

```
/core:develop @arkhe/specs/035-adr0012-filesystem-mode/
```

**State:** Waves 1 & 2 committed in `b54dced`; Wave 3 (FilesystemStorageAdapter + mocked-handle tests + IDB↔FS round-trip parity) and Wave 4 (UI integration + IDB→FS migration + Dexie v6 archived flag) both implemented 2026-05-05 on branch `feat/filesystem-mode-spec-035` (uncommitted — single commit at end of W4 will land W3 + W4 together per user scope choice). T-01..T-18 `Status: COMPLETED`; T-19..T-22 remain `Status: SELECTED` for a future session (Wave 5: gate sweep, browser smoke, docs sweep). Quality gates fresh: `pnpm test:core` 493/493 (unchanged), `pnpm test:web` 355/355 (+20 over W3 baseline), `pnpm typecheck` clean, `pnpm lint` clean (0 errors, 18 pre-existing warnings carved out per R4), `pnpm build:core` + `pnpm build:web` clean. ADR-0012 Q6 (sidecar schema) closed via W2; Q2 (IDB→FS migration) closed via W4.

---

## Status Legend

- **SELECTED** — included in upcoming wave
- **DEFERRED** — explicitly postponed
- **COMPLETED** — done and verified

---

## Dependency Graph

```mermaid
graph LR
    subgraph W1[Wave 1 — StorageAdapter seam]
        T01[T-01: StorageAdapter interface]
        T02[T-02: IndexedDBStorageAdapter]
        T03[T-03: StorageModeProvider context]
        T04[T-04: useStorageAdapter + migrate call sites]
        T05[T-05: IDB parity test + W1 gate]
    end
    subgraph W2[Wave 2 — Sidecar schema]
        T06[T-06: Sidecar Zod schema]
        T07[T-07: Sidecar tests]
        T08[T-08: splitBundleSidecar + W2 gate]
    end
    subgraph W3[Wave 3 — FS adapter]
        T09[T-09: FilesystemStorageAdapter]
        T10[T-10: Lazy-create integration]
        T11[T-11: load roundtrip]
        T12[T-12: Mocked-handle tests]
        T13[T-13: Round-trip parity + W3 gate]
    end
    subgraph W4[Wave 4 — UI + migration]
        T14[T-14: feature-detect helper]
        T15[T-15: Open Folder button]
        T16[T-16: MigrationPrompt component]
        T17[T-17: Dexie v5→v6 archived field]
        T18[T-18: Mode indicator + banner]
    end
    subgraph W5[Wave 5 — Gates + smoke + docs]
        T19[T-19: Fresh gate sweep]
        T20[T-20: Chromium browser smoke]
        T21[T-21: Firefox/WebKit fallback smoke]
        T22[T-22: Docs sweep + W5 review]
    end

    T01 --> T02 --> T03 --> T04 --> T05
    T05 --> T06 --> T07 --> T08
    T08 --> T09 --> T10 --> T11 --> T12 --> T13
    T13 --> T14 --> T15 --> T16 --> T17 --> T18
    T18 --> T19 --> T20 --> T21 --> T22
```

---

## Wave 1 — StorageAdapter seam (no behavior change)

**Goal:** Insert the seam without changing any user-visible behavior. Existing 335 `test:web` tests must remain green.

**Wave-end gate:**

- [ ] `pnpm lint` clean
- [ ] `pnpm test:web` 335 → 336+ tests, all green (parity test added)
- [ ] `pnpm test:core` 474 unchanged, all green
- [ ] `pnpm build:web` clean
- [ ] Grep audit: no new direct `import db .* lib/storage/db` outside `idb-adapter.ts` (existing leaks in `useEffectiveGlossary`, `useDictionaryEntries` are out-of-scope per reuse-matrix R4)
- [ ] `wave-1-context.md` confessions recorded

---

### T-01: Define StorageAdapter interface

**Status:** COMPLETED
**Effort:** 0.5h
**Wave:** 1

Define `StorageAdapter` interface in `packages/skrebe-web/src/lib/storage/adapter.ts`. Methods:

```ts
export interface StorageAdapter {
  list(): Promise<string[]>; // bundle IDs
  load(id: string): Promise<DocumentBundle>;
  save(bundle: DocumentBundle): Promise<void>;
  delete(id: string): Promise<void>;
  listWithPreview(): Promise<BundlePreview[]>;
  addReviewEvent(id: string, event: ReviewEvent): Promise<void>;
}
```

Document return shapes with JSDoc. Re-export from `packages/skrebe-web/src/lib/storage/index.ts`.

**Acceptance:** AC-1.1 (interface exported from index.ts).

---

### T-02: Implement IndexedDBStorageAdapter

**Status:** COMPLETED
**Effort:** 2h
**Wave:** 1

Create `packages/skrebe-web/src/lib/storage/idb-adapter.ts`. Extract current Dexie code from `bundles.ts` into class `IndexedDBStorageAdapter implements StorageAdapter`. Refactor `bundles.ts` to thin wrappers that delegate to a default `IndexedDBStorageAdapter` instance (preserves backward compatibility for any direct `bundles.ts` callers we miss in T-04).

**Verification:** `pnpm test:web` test count unchanged at 335; behavior identical.

---

### T-03: StorageModeProvider context

**Status:** COMPLETED
**Effort:** 0.5h
**Wave:** 1

Create `packages/skrebe-web/src/components/storage/StorageModeProvider.tsx`:

- React context exposing `{ mode: 'idb' | 'fs', setMode, adapter }`
- Reads `papia.storageMode` localStorage key on mount; default `"idb"`
- Persists changes back to localStorage
- Wrap `app/layout.tsx` (or equivalent root) with the provider

**Acceptance:** AC-1.3 (active adapter selected via React context, default `"idb"`).

---

### T-04: useStorageAdapter hook + migrate call sites

**Status:** COMPLETED
**Effort:** 1h
**Wave:** 1

Add `useStorageAdapter()` hook returning the active adapter from context. Migrate consumers:

- `packages/skrebe-web/src/app/page.tsx` — replace direct `listBundlesWithPreview/createBundle/deleteBundle` calls with adapter
- `packages/skrebe-web/src/app/editor/[id]/page.tsx` — replace `loadBundle/saveBundle` (lines 46–47, 206, 256)
- `packages/skrebe-web/src/hooks/useVersionHistory.ts` — adapter-aware where it touches bundle table
- `packages/skrebe-web/src/lib/storage/export.ts` — adapter-aware import path

**Acceptance:** AC-1.2 (all current call sites route through active adapter).

---

### T-05: IDB parity test + W1 quality gate

**Status:** COMPLETED
**Effort:** 1h
**Wave:** 1

Create `packages/skrebe-web/src/lib/storage/idb-adapter.test.ts`:

- Parity test: adapter operations vs direct Dexie calls produce identical output for `list`, `load`, `save`, `delete` on a fixture bundle
- Edge cases: empty database, single bundle, multiple bundles
- Verify `archived` field defaults to `false` on existing v5 records (forward-compatibility check for T-17)

**W1 gate:** Run all 5 wave-end gate items above. Record `wave-1-context.md` with confessions about any abstraction leaks discovered.

**Acceptance:** AC-2.1 (suite passes unchanged), AC-2.2 (parity test green).

---

## Wave 2 — Sidecar schema + lazy-create

**Goal:** Drop the sidecar Zod schema into `text-core` and the lazy-create helper, ahead of the FS adapter that consumes them.

**Wave-end gate:**

- [ ] `pnpm test:core` 474 → 484+ tests, all green
- [ ] `pnpm build:core` clean (NodeNext + `.js` extensions preserved per PR #70)
- [ ] `text-core` re-exports include `Sidecar`, `sidecarSchema`, `migrateSidecar`, `splitBundleSidecar`
- [ ] `wave-2-context.md` confessions recorded

---

### T-06: Sidecar Zod schema

**Status:** COMPLETED
**Effort:** 1h
**Wave:** 2

Author `packages/text-core/src/bundle/sidecar.ts`. Mirror `packages/text-core/src/config/schema.ts` style:

```ts
export const sidecarSchema = z
  .object({
    sidecarVersion: z.literal("1.0"),
    annotations: z.array(annotationSchema).default([]),
    glossaryRefs: z.array(glossaryRefSchema).default([]),
    tmPointers: z.array(tmPointerSchema).default([]),
    reviewLog: z.array(reviewEventSchema).default([]),
  })
  .strict();

export type Sidecar = z.infer<typeof sidecarSchema>;
export function migrateSidecar(raw: unknown): Sidecar {
  /* v1.0 = passthrough */
}
```

Reuse existing primitives from `packages/text-core/src/bundle/types.ts` for `annotationSchema`, `glossaryRefSchema`, etc. Re-export from `packages/text-core/src/bundle/index.ts`.

**Acceptance:** AC-4.1, AC-4.3, AC-4.4, AC-4.5.

---

### T-07: Sidecar schema tests

**Status:** COMPLETED
**Effort:** 0.5h
**Wave:** 2

Create `packages/text-core/src/bundle/sidecar.test.ts`. Cover:

- Valid v1.0 sidecar passes
- Unknown top-level field rejected by `.strict()`
- Missing `sidecarVersion` rejected
- `migrateSidecar(unversioned)` returns object with `sidecarVersion: "1.0"`
- Empty `annotations`/`glossaryRefs`/`tmPointers`/`reviewLog` accepted

---

### T-08: splitBundleSidecar helper + W2 quality gate

**Status:** COMPLETED
**Effort:** 1h
**Wave:** 2

Add helper to `packages/text-core/src/bundle/sidecar.ts`:

```ts
export function splitBundleSidecar(bundle: DocumentBundle): {
  markdown: string;
  sidecar?: Sidecar;
};
```

Returns `{ markdown }` only when no sidecar payload exists (lazy-create path). Tests cover:

- Bundle with empty annotations + empty glossaryRefs + no TM pointers + no review log → `{ markdown }` only
- Bundle with one annotation → `{ markdown, sidecar }`
- Bundle with only `reviewLog` events → `{ markdown, sidecar }`

**W2 gate:** Run all 4 wave-end gate items. Record `wave-2-context.md`.

**Acceptance:** AC-5.1, AC-5.2, AC-5.3.

---

## Wave 3 — FilesystemStorageAdapter

**Goal:** Implement `FilesystemStorageAdapter` against File System Access API, using the W2 sidecar helpers. All tests use mocked handles — no real filesystem.

**Wave-end gate:**

- [ ] `pnpm test:web` ~336 → ~351+ tests, all green
- [ ] `pnpm build:web` clean
- [ ] `wave-3-context.md` confessions recorded

---

### T-09: FilesystemStorageAdapter implementation

**Status:** COMPLETED
**Effort:** 2h
**Wave:** 3

Create `packages/skrebe-web/src/lib/storage/fs-adapter.ts`. `class FilesystemStorageAdapter implements StorageAdapter`. Constructor takes `FileSystemDirectoryHandle`.

- `list()` — iterate `dirHandle.values()`, filter for `.md`/`.mdx` entries
- `save()` — `getFileHandle(name, { create: true })` + `createWritable()` + `write` + `close`
- `delete()` — `dirHandle.removeEntry(name)`
- Error handling: wrap permission failures in clear domain errors (e.g., `FilesystemPermissionError`)

**Acceptance:** AC-3.1, AC-3.2, AC-3.5.

---

### T-10: Lazy-create sidecar integration

**Status:** COMPLETED
**Effort:** 0.5h
**Wave:** 3

In `fs-adapter.ts` `save()`:

- Always write `<id>.md` (markdown content from `splitBundleSidecar`)
- Write `<id>.papia.json` only if `splitBundleSidecar` returned a sidecar
- If a stale `<id>.papia.json` exists but new bundle has no sidecar → delete the stale sidecar

**Acceptance:** AC-3.4, AC-5.1.

---

### T-11: load roundtrip

**Status:** COMPLETED
**Effort:** 1h
**Wave:** 3

Implement `load(id)` in `fs-adapter.ts`:

- Read `<id>.md` for markdown content
- Optionally read `<id>.papia.json` (gracefully handle missing)
- Reconstruct `DocumentBundle`: bundle ID derived from filename (sans extension); other metadata defaults applied if no sidecar
- Run reconstructed bundle through `validateBundle()` to catch malformed inputs

**Acceptance:** AC-3.3.

---

### T-12: Mocked-handle tests

**Status:** COMPLETED
**Effort:** 1.5h
**Wave:** 3

Create `packages/skrebe-web/src/lib/storage/fs-adapter.test.ts`. Vitest `vi.fn()` factories build:

- Fake `FileSystemDirectoryHandle` (with `.values()`, `.getFileHandle()`, `.removeEntry()`)
- Fake `FileSystemFileHandle` (with `.getFile()`, `.createWritable()`)
- Fake `FileSystemWritableFileStream` (with `.write()`, `.close()`)

Cover all FR-3 ACs (3.1–3.6) — at least 10 tests.

**Acceptance:** AC-3.6.

---

### T-13: Round-trip parity + W3 quality gate

**Status:** COMPLETED
**Effort:** 0.5h
**Wave:** 3

Add a parity test where:

1. A bundle is saved through `IndexedDBStorageAdapter`
2. The same bundle is "migrated" (re-saved) through `FilesystemStorageAdapter` (mocked)
3. Loading via the FS adapter yields identical content (modulo timestamps if any)

**W3 gate:** Run all 3 wave-end gate items. Record `wave-3-context.md`.

---

## Wave 4 — UI integration + IDB→FS migration

**Goal:** User-facing surface for filesystem mode + the migration prompt.

**Wave-end gate:**

- [ ] `pnpm test:web` adds component tests for `MigrationPrompt`, all green
- [ ] `pnpm build:web` clean
- [ ] Manual browser walkthrough on Chromium dev server: Open Folder → migrate prompt → verify files written
- [ ] `wave-4-context.md` confessions recorded

---

### T-14: Feature detection helper

**Status:** COMPLETED
**Effort:** 0.25h
**Wave:** 4

Create `packages/skrebe-web/src/lib/storage/feature-detect.ts`:

```ts
export function isFilesystemModeAvailable(): boolean {
  return typeof window !== "undefined" && "showDirectoryPicker" in window;
}
```

Unit test with happy-dom mock for both presence and absence.

**Acceptance:** AC-7.1.

---

### T-15: Open Folder button + flow

**Status:** COMPLETED
**Effort:** 1h
**Wave:** 4

In `packages/skrebe-web/src/app/page.tsx`:

- Hide the button if `!isFilesystemModeAvailable()`
- Click handler: `await window.showDirectoryPicker()` → if `idb-adapter.list()` returns ≥1 bundle → show `MigrationPrompt`; otherwise switch mode immediately
- On success: persist mode `"fs"` and the directory handle (in-memory; FS Access API can also persist via `IndexedDB.put` for next session, but defer to later spec)

**Acceptance:** AC-7.2, AC-8.2.

---

### T-16: MigrationPrompt component

**Status:** COMPLETED
**Effort:** 1h
**Wave:** 4

Create `packages/skrebe-web/src/components/storage/MigrationPrompt.tsx`:

- Yes/No actions
- Yes runs per-bundle migration with progress (toast or inline progress bar)
- On any error: abort with retry option, leave IDB intact
- Idempotent: skip files that already exist in target dir
- Track per-bundle outcome and surface a partial-failure report if some bundles fail

Component tests with React Testing Library.

**Acceptance:** AC-6.1, AC-6.2, AC-6.5, R3 mitigation.

---

### T-17: Dexie v5 → v6 archived field

**Status:** COMPLETED
**Effort:** 1h
**Wave:** 4

In `packages/skrebe-web/src/lib/storage/db.ts`:

- Bump Dexie schema version to v6
- Add `archived: boolean` (default `false`) to `bundles` table
- Empty `upgrade()` block (additive only)
- Migration handler in `MigrationPrompt` flips `archived: true` on IDB records after FS write succeeds
- Filter list views to hide archived by default; expose "Show archived" toggle in `app/page.tsx`

**Verification:** Re-run T-05 IDB parity test against an existing v5-shaped fixture to confirm upgrade is non-destructive.

**Acceptance:** AC-6.3.

---

### T-18: Mode indicator + browser-support banner

**Status:** COMPLETED
**Effort:** 0.75h
**Wave:** 4

In `packages/skrebe-web/src/app/page.tsx` chrome:

- Mode indicator: "📁 ./papers" (FS) or "💾 Browser storage" (IDB)
- "Switch to Browser Storage" button (FS mode only)
- Non-Chromium banner: "Filesystem mode requires a Chromium browser. Your bundles are safe in browser storage." (visible when `!isFilesystemModeAvailable()`)
- Migration "doesn't re-prompt within 30 days" via localStorage flag `papia.migrationDismissed`

**W4 gate:** Run all 4 wave-end gate items. Record `wave-4-context.md`.

**Acceptance:** AC-6.4, AC-7.3, AC-7.4, AC-8.1, AC-8.3, AC-8.4.

---

## Wave 5 — Quality gates + smoke + docs

**Goal:** Release-readiness. All gates fresh, browser smoke recorded, docs synced.

**Wave-end gate / Spec acceptance:**

- [ ] All FR-1..FR-8 acceptance criteria pass
- [ ] All NFR-1..NFR-6 honored
- [ ] `verification-report.md` written with command outputs
- [ ] Two-stage wave review (spec compliance, then code quality) passes
- [ ] `wave-5-context.md` confessions recorded

---

### T-19: Fresh gate sweep

**Status:** SELECTED
**Effort:** 0.5h
**Wave:** 5

From repo root, on a fresh `pnpm install`:

```bash
pnpm lint
pnpm test:core
pnpm test:web
pnpm build:core
pnpm build:web
```

Plus repo-root pre-push typecheck (`lefthook run pre-push`). Capture command output into `verification-report.md`.

---

### T-20: Chromium browser smoke

**Status:** SELECTED
**Effort:** 0.5h
**Wave:** 5

Via `playwright:playwright-cli` skill (Chromium):

1. `pnpm dev:web` (port 3001)
2. Navigate to `localhost:3001`
3. Click "Open Folder", pick an empty dir
4. Create new doc → edit → Cmd+S
5. Verify `<id>.md` lands on disk (read via fs)
6. Reload page in FS mode → verify content roundtrips
7. Add an annotation → save → verify `<id>.papia.json` lazily emerges

Capture screenshots into `verification-report.md`.

---

### T-21: Firefox/WebKit fallback smoke

**Status:** SELECTED
**Effort:** 0.5h
**Wave:** 5

Via `playwright:playwright-cli` skill with `firefox` and `webkit` engines:

1. `pnpm dev:web` (already running)
2. Navigate to `localhost:3001`
3. Verify "Open Folder" button is hidden
4. Verify banner is shown
5. Verify IDB-mode CRUD still works
6. Capture screenshots into `verification-report.md`

**Acceptance:** AC-7.3, AC-7.4.

---

### T-22: Docs sweep + W5 review

**Status:** SELECTED
**Effort:** 0.5h
**Wave:** 5

Update:

- `CHANGELOG.md` — `[Unreleased]` section: filesystem mode landed, sidecar schema, IDB→FS migration
- `docs/PROJECT-STATUS.md` — Phase 5 (ADR-0012 P1) row → Done with PR link
- `docs/PROJECT-PLAN.md` — Phase 5 detail (P1 entry) marked Complete with spec 035 reference
- `arkhe/roadmap/next-actions.md` — move "Plan ADR-0012 P1" to Done; surface next priority (P2 multi-file project? P2.5 text-server? Hardening prod health/rate limiter? Modal endpoint?)
- `docs/adr/0012-ide-first-platform-architecture.md` — annotate Q2 + Q6 as resolved with link to spec 035 (per ADR-0012 amendment convention)

Two-stage wave review:

1. **Stage 1 — Spec compliance:** verify every FR/NFR/AC traces to a passing test or browser smoke
2. **Stage 2 — Code quality:** delegate to `code-reviewer` agent over the diff

Record `wave-5-context.md` with confessions.

---

## Out-of-Scope (DEFERRED)

| Item                                   | Reason                                      | Target              |
| -------------------------------------- | ------------------------------------------- | ------------------- |
| Auto-save / debounced save             | User decision: save-on-Cmd+S only           | Future spec         |
| FS watcher / external-change detection | User decision: `next dev`-class trust model | Future spec         |
| Conflict resolution                    | Same as above                               | Future spec         |
| Multi-file project model               | ADR-0012 P2                                 | Spec 036 (or later) |
| Project-scoped glossary/TM             | ADR-0012 P4                                 | Future spec         |
| LSP server                             | ADR-0012 P3                                 | Future spec         |
| Local `text-server` HTTP/WS            | ADR-0012 P2.5                               | Future spec         |
