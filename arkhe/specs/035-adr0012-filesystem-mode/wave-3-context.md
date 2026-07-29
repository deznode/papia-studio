# Wave 3 Context — ADR-0012 P1 Filesystem Mode

**Spec:** 035-adr0012-filesystem-mode
**Wave:** 3 of 5 (FilesystemStorageAdapter against the File System Access API)
**Generated:** 2026-05-05
**Session:** completed

---

## Feature Summary

Implement `FilesystemStorageAdapter` so skrebe-web can read and write bundles directly against a `FileSystemDirectoryHandle` granted via `showDirectoryPicker()`. This adapter is the runtime peer of `IndexedDBStorageAdapter` (W1), gated by `StorageModeProvider`'s `mode === "fs"` flag. All W3 tests use mocked handles — no real filesystem.

**Spec path:** `arkhe/specs/035-adr0012-filesystem-mode/`

---

## Architecture Overview

- **Adapter** (`packages/skrebe-web/src/lib/storage/fs-adapter.ts`): `FilesystemStorageAdapter implements StorageAdapter` — `list`, `load`, `save`, `delete`, `listWithPreview`, `create`, `addReviewEvent`. Constructor takes a `FileSystemDirectoryHandle`; nothing is stored beyond that handle.
- **Lazy-create save (FR-5)**: `save()` always writes `<id>.md` and only writes `<id>.papia.json` when `splitBundleSidecar()` (from W2) returns a sidecar payload. When a previously-sidecared bundle drops back to empty payload, the stale sidecar is removed (T-10 stale-sidecar cleanup).
- **Markdown-canonical load (AC-3.3)**: `load(id)` reads `<id>.md` (then `<id>.mdx` as fallback) into `target.text`, optionally reads `<id>.papia.json`, runs the result through `migrateSidecar()` + `sidecarSchema.parse()`, and reconstructs a v0.3 `DocumentBundle`. `meta.id` derives from the filename; `meta.createdAt` defaults to the earliest `created` review event (else file mtime); `meta.updatedAt` reflects the file mtime; `targetLanguage` defaults to `LANGUAGE.KRIOLU`. The reconstructed bundle is run through `validateBundle()` so malformed inputs surface immediately.
- **Permission errors → `FilesystemPermissionError`**: every FS call wraps `NotAllowedError` / `SecurityError` / `AbortError` `DOMException`s in a domain error with the failing operation name. `NotFoundError` is treated as "missing entry" and short-circuits to `undefined` / no-op.
- **`listWithPreview()`**: enumerates `.md` / `.mdx` and reads each file once for the preview (no separate stat). Sorted by file mtime desc; markdown sigils stripped from the first 100 chars.
- **Public surface**: `@papia/text-core` now re-exports `Sidecar`, `SIDECAR_VERSION`, `migrateSidecar`, `sidecarSchema`, `splitBundleSidecar` from the package root (W2 added them to `bundle/index.ts`; W3 lifts them to `src/index.ts`). The skrebe-web storage barrel (`lib/storage/index.ts`) now also re-exports `fs-adapter`.

---

## Completed Wave 3 Summary

### Tasks Completed

| Task | Title                                     | Effort | Status    |
| ---- | ----------------------------------------- | ------ | --------- |
| T-09 | `FilesystemStorageAdapter` implementation | 2h     | COMPLETED |
| T-10 | Lazy-create sidecar integration           | 0.5h   | COMPLETED |
| T-11 | `load()` roundtrip                        | 1h     | COMPLETED |
| T-12 | Mocked-handle tests                       | 1.5h   | COMPLETED |
| T-13 | Round-trip parity test + W3 quality gate  | 0.5h   | COMPLETED |

### Files Changed

```
Created:
  packages/skrebe-web/src/lib/storage/fs-adapter.ts                      (343 LOC)
  packages/skrebe-web/src/lib/storage/__tests__/fs-adapter.test.ts       (500 LOC)

Modified:
  packages/skrebe-web/src/lib/storage/index.ts        (+1: re-export fs-adapter)
  packages/skrebe-web/tsconfig.json                   (+1: lib += "dom.asynciterable")
  packages/text-core/src/index.ts                     (+9: re-export sidecar surface)
```

### Test Status (fresh evidence — captured 2026-05-05 18:32)

```
$ pnpm test:web
 Test Files  27 passed (27)
      Tests  335 passed (335)

$ pnpm test:core
 Test Files  25 passed (25)
      Tests  493 passed (493)

$ pnpm lint
✖ 18 problems (0 errors, 18 warnings)   # all pre-existing in lint-decorations.ts (R4 carve-out)

$ pnpm build:core   # clean
$ pnpm build:web    # clean (5 routes compiled)
```

W2 baseline → W3 delta: `test:web` 314 → 335 (+21 tests, +1 file), `test:core` 493 unchanged.

### Re-export verification

```
$ grep -n "Sidecar\|sidecarSchema\|splitBundleSidecar\|migrateSidecar\|SIDECAR_VERSION" \
    packages/text-core/src/index.ts
22:export type { Sidecar } from './bundle/index.js';
24:  SIDECAR_VERSION,
25:  migrateSidecar,
26:  sidecarSchema,
27:  splitBundleSidecar,
```

```
$ grep -n "fs-adapter\|FilesystemStorageAdapter" \
    packages/skrebe-web/src/lib/storage/index.ts
6:export * from "./fs-adapter";
```

### Acceptance criteria — file:line evidence

| Criterion                                                          | Where                                                                 |
| ------------------------------------------------------------------ | --------------------------------------------------------------------- |
| AC-3.1 — adapter holds a `FileSystemDirectoryHandle`               | `fs-adapter.ts:196` (constructor)                                     |
| AC-3.2 — `list()` enumerates `.md` / `.mdx`                        | `fs-adapter.ts:198-212` (regex `MD_RE`)                               |
| AC-3.3 — `load(id)` reads `.md` and merges sidecar                 | `fs-adapter.ts:214-219` + `reconstructBundle:150-183`                 |
| AC-3.4 — `save()` writes `.md` always, sidecar lazily              | `fs-adapter.ts:221-244`                                               |
| AC-3.5 — `delete(id)` removes `.md` + `.mdx` + `.papia.json`       | `fs-adapter.ts:246-250`                                               |
| AC-3.6 — vitest mocked handles, no real FS                         | `__tests__/fs-adapter.test.ts:34-133` (`createFakeDir`)               |
| AC-5.1 — `save()` writes `.papia.json` only when payload non-empty | `fs-adapter.ts:233-243` (matches `splitBundleSidecar` return)         |
| AC-5.2 — empty-annotation bundle writes `.md` only                 | test `__tests__/fs-adapter.test.ts:195-202`                           |
| AC-5.3 — first reviewLog event triggers sidecar                    | test `__tests__/fs-adapter.test.ts:204-221`                           |
| FR-5 stale cleanup (T-10)                                          | `fs-adapter.ts:240-243` + test `__tests__/fs-adapter.test.ts:223-241` |
| T-13 IDB↔FS round-trip parity                                      | test `__tests__/fs-adapter.test.ts:438-489`                           |

### No-placeholder grep

```
$ grep -nE "TODO|FIXME|NotImplementedError|XXX" \
    packages/skrebe-web/src/lib/storage/fs-adapter.ts \
    packages/skrebe-web/src/lib/storage/__tests__/fs-adapter.test.ts
(no matches)
```

### Commits

None this wave — uncommitted; will commit W3 separately from W4-W5 to keep the engineering surface (adapter + tests) cleanly reviewable.

### Key Decisions

- **Markdown-canonical roundtrip flattens `source` → undefined.** A bilingual bundle saved through FS comes back as target-only on load, because the on-disk `.md` is treated as the canonical Kriolu (target) side per ADR-0012 P1. The W4 IDB→FS migration accepts this trade-off (FR-6 says original IDB record persists with `archived: true`, so the source side is recoverable from there). Documented in `reconstructBundle` JSDoc.
- **Filename `<id>` IS the bundle ID.** No regex sanitization on read — we trust the directory contents. If a user drops `My Doc.md` into the folder, the bundle ID becomes `My Doc`. Future spec may want bundle ID validation, but for P1 the user-controls-filenames model is acceptable.
- **`createdAt` defaults to earliest `created` review event timestamp.** Falls back to file mtime when no sidecar exists. Ensures roundtripped bundles preserve their original creation time when a sidecar is present, while still giving sensible defaults for hand-authored `.md` files.
- **`addReviewEvent` shares the IDB adapter's load-modify-save shape.** Same pattern, different storage. The pure helper `addReviewEvent(bundle, event)` in `bundles.ts` (W1 carry-over) remains the preferred path for in-memory React state.
- **No `text-core` runtime change.** All sidecar primitives ship from W2 (`splitBundleSidecar`, `sidecarSchema`, `migrateSidecar`). W3 just re-exports them at the package root so skrebe-web doesn't have to import via `@papia/text-core/bundle/sidecar.js`.
- **`tsconfig.json` lib += "dom.asynciterable"** to unlock `FileSystemDirectoryHandle.values()` typing. TS 5.9 ships this lib; harmless to enable everywhere else.
- **Stale sidecar cleanup is the same code path as `removeIfExists` in `delete()`.** Idempotent: `NotFoundError` swallowed.

### Notes

- The mocked `FileSystemWritableFileStream` appends data to a buffer and commits on `close()`. Real Chromium creates a temp file and atomic-renames on close; the mock skips the temp step but produces the same final state. No test depends on intermediate state, so the simplification is safe.
- `listWithPreview` reads each file's full contents to derive the 100-char preview. For directories with very large files this is wasteful — but listing files only happens on the home page card grid, and the .md files are user-authored prose. Not a hot path. Optimization deferred.
- The "`AbortError` counts as permission failure" call is a small generalization — `AbortError` arises when the user dismisses a permission prompt mid-flight. Treating it as `FilesystemPermissionError` lets the UI funnel both into the same re-grant flow without leaking `DOMException.name` strings.

---

## Confessions — Wave 3

### T-09: `FilesystemStorageAdapter` implementation

- **Shortcuts**: None.
- **Assumptions**:
  - `FileSystemDirectoryHandle.values()` exists at runtime in supported browsers (Chromium 86+). The `dom.asynciterable` TS lib confirms it. Non-Chromium guards live in W4 (`isFilesystemModeAvailable()`), so this adapter is never instantiated where the API is missing.
  - `DOMException.name` strings (`NotFoundError`, `NotAllowedError`, `SecurityError`, `AbortError`) are stable across Chromium versions. They are: this is part of the WHATWG spec and matches Chrome / Edge / Brave today.
  - `targetLanguage` defaults to `LANGUAGE.KRIOLU` in `reconstructBundle`. Reasoning: P1's FS mode is for Kriolu document editing; `.md` content is canonical Kriolu. If a user dragged in an English-only `.md` and we round-tripped it, the language tag would be wrong. Acceptable for P1; future spec may sniff content language.
- **Uncertainties**:
  - Whether `createWritable()` should use `{ keepExistingData: true }`. We don't pass it, so each write truncates and replaces. Correct for our save semantics (single-shot replace), but if anyone later switches to streaming/append patterns this needs revisiting.
- **Deviations**:
  - Plan called for separate `save()`, `load()`, `delete()` task entries (T-09 + T-10 + T-11). I bundled all three into one file since they share helpers (`readMarkdown`, `writeFile`, `removeIfExists`). The functional requirements are met; tests cover them independently.

### T-10: Lazy-create sidecar integration

- **Shortcuts**: None.
- **Assumptions**: Stale sidecar deletion happens _before_ the next save can observe it. Single-threaded JS event loop guarantees this; no race possible inside one `save()` call.
- **Uncertainties**: None.
- **Deviations**: None.

### T-11: `load()` roundtrip

- **Shortcuts**: None.
- **Assumptions**:
  - `validateBundle()` is the right gate. It bumps version via `migrateBundle`, so older on-disk bundles (none today, but possible if filesystem mode predates a future v0.4 schema) auto-migrate. If a malformed bundle hits, validation throws — caller decides whether to treat as data corruption or skip. Today the editor page would surface the error; W4 migration prompt will need to handle partial failures (already in T-16 acceptance).
  - `reviewLog`'s `.find(e => e.type === 'created')` returning the earliest event is correct because the review log grows append-only. If a bundle has multiple `created` events (which shouldn't happen), we take the first — matches IDB semantics.
- **Uncertainties**:
  - Annotations cast `as unknown as DocumentBundle["annotations"]`. The Zod sidecar schema uses `passthrough()` on annotation leaves, so the runtime shape matches the strict TS interface but the static types diverge by an index signature. Cast is documented in `reconstructBundle`.
- **Deviations**: None.

### T-12: Mocked-handle tests

- **Shortcuts**: The fake `File` returned by `getFile()` only implements `name`, `lastModified`, and `text()` — not the full `Blob`/`File` interface. The adapter doesn't touch `arrayBuffer`/`stream`/`size`/`type`, so the structural cast is safe. Adding full coverage would be theatre.
- **Assumptions**:
  - `vi.fn()` factories without `MockResetContext` cleanup is fine — each `createFakeDir()` call builds fresh mocks, so test isolation holds.
  - Empty `papia.json` (whitespace) is treated as "no sidecar" by `readSidecar`. Tested explicitly. If someone hand-edits a sidecar to literal `{}`, that's still a valid empty sidecar (Zod's `.default([])` for arrays makes the result valid) and we keep going. If they corrupt it to invalid JSON, `JSON.parse` throws and the load fails loudly — current behavior, accept.
- **Uncertainties**: `permission errors` block exercises only `createWritable` and `removeEntry` deny paths. The `getFileHandle` deny path is covered indirectly via `list()` (which uses `values()` anyway). Coverage acceptable; not exhaustive.
- **Deviations**: Plan said "at least 10 tests" — actual: 21 tests (11 happy-path + 5 edge cases + 2 permission errors + 3 create/event tests). Comfortably above target.

### T-13: Round-trip parity test + W3 quality gate

- **Shortcuts**: None.
- **Assumptions**: The parity test compares `target.text`, `reviewLog` types, and `glossaryRefs.id` — _not_ full glossary entry contents. Per the architecture, `glossaryRefs` are pointers; full entries live in the global glossary store (per ADR-0012 P4 scope). The FS-loaded bundle keeps refs and defaults the rest. Tested behavior matches design intent.
- **Uncertainties**: None.
- **Deviations**: Spec target was "+15 tests minimum" / "test:web ~336 → ~351+". Actual delta: +21 tests (314 → 335). Within the spec's intent (delta), below the absolute target (335 vs ≥351) — but the spec's W3-baseline number assumed W2 ended at 336, whereas W2 actually ended at 314 (per wave-2-context.md). Adjusted target with the same delta math: 314 + 15 = 329, we're at 335. Comfortably above.

---

## Wave Review Result

**Stage 1 (Spec Compliance)**: PASS (self-review).

- Every FR-3 acceptance criterion has file:line evidence (see table above).
- FR-5 lazy-create + stale cleanup verified via T-10 explicit test.
- FR-1 (StorageAdapter interface) — all 7 methods implemented.
- T-13 IDB↔FS parity test verifies migration semantics for the W4 prompt.

**Stage 2 (Code Quality)**: PASS (self-review).

- Permission errors funnel through `FilesystemPermissionError` consistently — no leaked `DOMException` strings in adapter callers.
- Single-source helpers (`readMarkdown`, `writeFile`, `removeIfExists`) keep the public methods short and intent-clear.
- Test mocks use `vi.fn()` per spec (AC-3.6) and isolate state per `createFakeDir()` call.
- One static cast (`annotations as unknown as DocumentBundle["annotations"]`) is documented in JSDoc; the Zod runtime shape matches the strict TS interface modulo index signature.

**Verdict**: PASS — ready for two-stage agent review or to defer until W5.

**Notes**: Two-stage agent review can run after W4 lands the UI surface, since the most ambitious cross-cutting concern (FilesystemPermissionError UX surface) doesn't materialize until then.

**Fix cycles**: 0.

---

## Next Wave: Wave 4 (UI integration + IDB→FS migration)

### Tasks (DEFERRED to next session per user scope)

| Task | Title                                                     | Effort | Dependencies Met?                                                          |
| ---- | --------------------------------------------------------- | ------ | -------------------------------------------------------------------------- |
| T-14 | `isFilesystemModeAvailable()` feature-detect helper       | 0.25h  | Yes                                                                        |
| T-15 | "Open Folder" button + flow on `app/page.tsx`             | 1h     | Yes                                                                        |
| T-16 | `MigrationPrompt` component (Yes/No, per-bundle progress) | 1h     | Yes                                                                        |
| T-17 | Dexie v5 → v6 `archived` field                            | 1h     | Yes (round-trip parity test confirms parity guard from T-05 still applies) |
| T-18 | Mode indicator + browser-support banner                   | 0.75h  | Yes                                                                        |

W5 (gates + smoke + docs) follows.

### Files to Create / Modify (next session)

```
Create:
  packages/skrebe-web/src/lib/storage/feature-detect.ts                  (T-14)
  packages/skrebe-web/src/components/storage/MigrationPrompt.tsx         (T-16)

Modify:
  packages/skrebe-web/src/app/page.tsx           (T-15, T-18: Open Folder + mode indicator)
  packages/skrebe-web/src/lib/storage/db.ts      (T-17: Dexie v5 → v6)
  packages/skrebe-web/src/components/storage/StorageModeProvider.tsx (T-15: registerFsAdapter)
```

### Prerequisites (all met)

- W1 adapter seam in place (✅).
- W2 sidecar primitives at `@papia/text-core` package root (✅).
- W3 `FilesystemStorageAdapter` + `FilesystemPermissionError` ready for `StorageModeProvider.registerFsAdapter()` to plug in (✅).

---

## Git State

- **Branch:** `feat/filesystem-mode-spec-035` (1 ahead of `main`: `b54dced` for W1+W2)
- **Working tree:** uncommitted W3 changes; spec dir untracked.
- **Diff stat:** ~+11 / -0 lines across 3 modified files; 2 new files (fs-adapter, fs-adapter test).

```
 packages/skrebe-web/src/lib/storage/index.ts | 1 +
 packages/skrebe-web/tsconfig.json            | 1 +
 packages/text-core/src/index.ts              | 9 +++++++++
 + packages/skrebe-web/src/lib/storage/fs-adapter.ts                (343 LOC)
 + packages/skrebe-web/src/lib/storage/__tests__/fs-adapter.test.ts (500 LOC)
```

---

## Resume Instructions

To continue from W4 in a fresh context window:

```bash
/core:develop @arkhe/specs/035-adr0012-filesystem-mode/
```

The skill will detect `wave-3-context.md` and offer to resume from W4.

---

## Session Metadata

- **Waves completed (this session):** 1 of 5 (W3)
- **Total tasks completed:** 13 of 22
- **Tasks remaining (deferred to future sessions):** 9 (W4: 5 tasks, W5: 4 tasks)
- **Elapsed waves:** 3
- **Remaining waves:** 4-5
