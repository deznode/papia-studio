# Spec 035: ADR-0012 P1 — Filesystem Mode in skrebe-web

**Spec ID:** 035-adr0012-filesystem-mode
**Status:** Complete
**Created:** 2026-05-05
**ADR:** [0012](../../../docs/adr/0012-ide-first-platform-architecture.md) (P1)
**Predecessors:** Spec 029 (P0.5 — optional source/target), Spec 031 (P0 — vscode-papia v0.1.0), Spec 034 (P1.5 — `@papia/text-cli`)

---

## Summary

Land the third pillar of ADR-0012's IDE-first platform: skrebe-web edits files on disk via the File System Access API, with a `StorageAdapter` seam that lets the engine reach the filesystem the same way it reaches IndexedDB. Closes ADR-0012 open questions Q2 (IDB→FS migration) and Q6 (sidecar schema).

---

## Context

ADR-0012 amends ADR-0004 ("local-first IndexedDB") so that the on-disk `.md` file is canonical and `.papia.json` becomes optional metadata sidecar. Five sub-phases of the ADR have already shipped:

| Phase   | Spec                           | Outcome                                                                        |
| ------- | ------------------------------ | ------------------------------------------------------------------------------ |
| P0.5    | 029                            | Bundle schema v0.2 → v0.3 with optional source/target sides                    |
| Q4/Q8   | (commits `1b31c16`, `6368f95`) | `papia.config.json` Zod schema + `PAPIA_LOCAL_MODE` flag                       |
| P0      | 031                            | `vscode-papia` v0.1.0 — inline ALUPEC squiggles, quick-fix actions, status bar |
| Phase 2 | 032                            | `vscode-papia` v0.2.0 — Kriolu detection gate, `@papia/cspell-kea`             |
| P1.5    | 034                            | `@papia/text-cli` v0.1.0 — pure-stateless `papia` CLI                          |

**P1 is the only documented IDE-first arc step still unscoped.** Two outcomes load-bear on it:

1. **Skrebe-web becomes a real editor of files on disk.** Markdown content edited in skrebe is git-trackable, IDE-visible, and lives where the rest of the toolchain expects it.
2. **Pipeline-app handoff (Track 2) collapses Stages 2.0–2.1.** Per the [skola integration strategy doc](https://github.com/joaquimscosta/skola-claude-plugins/blob/main/docs/papia-studio-integration-strategy.md), P1 lets skrebe-web open a folder directly instead of needing drag-and-drop bundle import or a `/api/bundles/import` endpoint.

ADR-0012 Author's Notes called out that the original 10h estimate was optimistic — `packages/skrebe-web/src/lib/storage/` (11 files) has no `StorageAdapter` seam. Re-budget: **14–16h** (10h FS mode + 4–6h seam pre-work).

User decisions made 2026-05-05 during `/core:discuss`:

- **Scope:** full P1 in one spec, 5 waves
- **Q6 (sidecar schema):** bundle stays at v0.3; sidecar versioned independently as `sidecarVersion: "1.0"` — cleanest separation; bundle = data, sidecar = additive metadata; no migration code in bundle layer
- **Q2 (migration story):** auto-prompt on first "Open Folder" when IDB has existing bundles
- **Sync model:** save-on-Cmd+S only; no FS watcher; matches `next dev`-class trust model

---

## Goals

- Make the on-disk `.md` file canonical; bundle becomes optional sidecar.
- Allow skrebe-web (Chromium) users to edit a folder of `.md` files with full ALUPEC linting + glossary + TM features.
- Provide a clean migration path off IndexedDB for existing users.
- Land a `StorageAdapter` seam so future surfaces (LSP, text-server) can plug in without re-implementing storage.

## Non-Goals (deferred to later P-phases)

- Multi-file project model (P2)
- Local `text-server` HTTP/WS (P2.5)
- LSP server (P3)
- Project-scoped `papia.glossary.json` / `papia.tm.json` (P4)
- VS Code extension changes (`vscode-papia` stays on its own release cadence)
- File watcher / external-change detection (deferred per user decision: save-on-Cmd+S only)
- Auto-save / debounced save (deferred)
- Conflict resolution for concurrent external edits (deferred — `next dev`-class trust model)
- Firefox/Safari filesystem support (FS Access API is Chromium-only; non-Chromium users stay on IDB with banner)

---

## Functional Requirements

### FR-1: StorageAdapter interface

Define `StorageAdapter` in `packages/skrebe-web/src/lib/storage/adapter.ts` covering bundle CRUD: `list`, `load`, `save`, `delete`, `listWithPreview`, `addReviewEvent`. Implementations are interchangeable.

- **AC-1.1:** Interface exists and is exported from `lib/storage/index.ts`.
- **AC-1.2:** All current call sites in `bundles.ts`, `app/page.tsx`, `app/editor/[id]/page.tsx`, `useVersionHistory.ts` route through the active adapter.
- **AC-1.3:** Active adapter is selected via React context (`StorageModeProvider`) seeded from `localStorage`-persisted mode preference (`"idb"` | `"fs"`); default `"idb"`.

### FR-2: IndexedDBStorageAdapter

Wrap current Dexie code in `packages/skrebe-web/src/lib/storage/idb-adapter.ts`. **No behavior change.**

- **AC-2.1:** Existing `test:web` Vitest suite (28 files, 335 tests) passes unchanged.
- **AC-2.2:** Parity test asserts adapter calls produce byte-identical output to direct Dexie calls for `list`, `load`, `save`, `delete` on a sample bundle.

### FR-3: FilesystemStorageAdapter

Implement in `packages/skrebe-web/src/lib/storage/fs-adapter.ts` using File System Access API.

- **AC-3.1:** Adapter holds a `FileSystemDirectoryHandle` obtained via `showDirectoryPicker()`.
- **AC-3.2:** `list()` enumerates `*.md` (and `*.mdx`) in the directory; one file = one bundle.
- **AC-3.3:** `load(id)` reads `<id>.md` (file content → `target.text`) and merges optional `<id>.papia.json` sidecar (annotations, glossary refs, TM pointers).
- **AC-3.4:** `save(bundle)` writes `<id>.md` (markdown content) and lazily writes `<id>.papia.json` only if the bundle has any sidecar-eligible metadata.
- **AC-3.5:** `delete(id)` removes both `<id>.md` and `<id>.papia.json` (if present).
- **AC-3.6:** Test coverage uses mocked `FileSystemDirectoryHandle` / `FileSystemFileHandle` (vitest `vi.fn()` factories — no real FS).

### FR-4: Sidecar schema (closes ADR-0012 Q6)

Define Zod schema in `packages/text-core/src/bundle/sidecar.ts`.

- **AC-4.1:** Schema declares `sidecarVersion: "1.0"` literal, plus `annotations`, `glossaryRefs`, `tmPointers`, `reviewLog` (typed against existing primitives in `text-core/bundle/types.ts`).
- **AC-4.2:** Bundle schema **stays at v0.3** (per user decision). No `migrateBundle` v0.3→v0.4 changes.
- **AC-4.3:** `migrateSidecar()` helper exists for future versions (returns input unchanged for v1.0; sets pattern).
- **AC-4.4:** Type inference works: `type Sidecar = z.infer<typeof sidecarSchema>`.
- **AC-4.5:** Zod `.strict()` mode rejects unknown top-level fields (matches `papiaConfigSchema` pattern).

### FR-5: Lazy-create sidecar (per ADR-0012 Q7, already resolved)

- **AC-5.1:** `save(bundle)` writes `.papia.json` only when sidecar payload is non-empty.
- **AC-5.2:** A bundle saved with no annotations + empty glossaryRefs + no TM pointers writes `.md` only.
- **AC-5.3:** First annotation/glossary write triggers sidecar creation.

### FR-6: IDB→FS migration (closes ADR-0012 Q2)

Auto-prompt on first "Open Folder" when IDB has existing bundles.

- **AC-6.1:** When user clicks "Open Folder" and `idb-adapter.list()` returns ≥1 bundle, show a dialog: _"We found N bundles in browser storage. Write them as files into this folder?"_
- **AC-6.2:** "Yes" → for each IDB bundle, write `<id>.md` + (if sidecar-eligible) `<id>.papia.json` into the chosen directory. Idempotent: skip files that already exist.
- **AC-6.3:** Migrated IDB records are tagged `archived: true` (new field on `BundleDatabase` schema, requires Dexie schema bump v5 → v6 with empty `upgrade()` block — additive only) and hidden from IDB-mode list by default; reachable via "Show archived" toggle.
- **AC-6.4:** "No" → just opens the folder; IDB bundles untouched. Dialog dismissible with localStorage flag (`papia.migrationDismissed`) so it doesn't re-show within 30 days.
- **AC-6.5:** Migration is non-destructive: original IDB record persists.

### FR-7: Browser-support gating

Feature-detect FS Access API.

- **AC-7.1:** On `app/page.tsx` mount, detect `'showDirectoryPicker' in window`.
- **AC-7.2:** Chromium: "Open Folder" button visible.
- **AC-7.3:** Firefox/Safari: "Open Folder" button hidden, banner shown: _"Filesystem mode requires a Chromium browser. Your bundles are safe in browser storage."_
- **AC-7.4:** No silent failures — every code path that requires FS Access checks the feature flag.

### FR-8: Storage-mode UI

Mode indicator + explicit toggle.

- **AC-8.1:** Home page (`app/page.tsx`) shows current mode in chrome (e.g., "📁 ./papers" for FS or "💾 Browser storage" for IDB).
- **AC-8.2:** "Open Folder" button on home page action row; success switches mode to `"fs"` and persists to localStorage.
- **AC-8.3:** "Switch to Browser Storage" button (visible only when in FS mode) reverts mode to `"idb"`.
- **AC-8.4:** Mode change reloads the bundle list; in-flight editor is preserved (mode change doesn't clobber an open editor view).

---

## Non-Functional Requirements

- **NFR-1: Bundle schema unchanged.** Stays at v0.3. No `migrateBundle` v0.3→v0.4 work.
- **NFR-2: No Dexie destructive migrations.** New `archived` field is additive; existing IDB bundles read as-is.
- **NFR-3: Strict ESM-clean.** New `text-core` exports follow NodeNext + `.js`-extension posture established in PR #70.
- **NFR-4: Test parity.** All existing 335 `test:web` + 474 `test:core` tests must remain green. New tests added per FR.
- **NFR-5: No new top-level package.** All new code lives in existing `skrebe-web` and `text-core` packages.
- **NFR-6: Save latency.** P95 save (`.md` + sidecar) under 100ms on a 5KB document on commodity Chromium hardware.

---

## Constraints / Assumptions

- File System Access API permission grant is per-folder and persists for the session only; user re-prompts on next browser session. Acceptable for a dev tool.
- Sidecar files use `<bundleId>.papia.json` naming. Bundle ID generation (nanoid) is unchanged.
- One-folder-at-a-time. Multi-folder workspace = P2.
- ALUPEC linting, glossary, TM, annotations all continue to work identically — no UX changes outside storage layer + home page chrome.

---

## Out of Scope (explicit)

| Item                                     | Reason                                           | Lands in       |
| ---------------------------------------- | ------------------------------------------------ | -------------- |
| Multi-file project model                 | Larger UX surface                                | P2             |
| Local `text-server` HTTP/WS              | Different transport, separate ADR section        | P2.5           |
| LSP server                               | Different protocol                               | P3             |
| Project-scoped glossary/TM               | Lives at project root, separate semantics        | P4             |
| VS Code extension changes                | Independent release cadence                      | n/a            |
| File watcher / external-change detection | Per user decision (`next dev`-class trust model) | future spec    |
| Auto-save / debounced save               | Per user decision                                | future spec    |
| Conflict resolution                      | Per user decision                                | future spec    |
| Firefox/Safari filesystem                | FS Access API not available; banner instead      | when API lands |

---

## Risks

| #   | Risk                                                                                      | Likelihood | Impact | Mitigation                                                                                       |
| --- | ----------------------------------------------------------------------------------------- | ---------- | ------ | ------------------------------------------------------------------------------------------------ |
| R1  | FS Access API `verifyPermission()` quirks (some Chromium versions re-prompt unexpectedly) | Medium     | Low    | Document in skrebe-web README; surface clear "Re-grant access" UI on permission loss             |
| R2  | Sidecar schema breakage if future fields added without migration                          | Low        | Medium | `migrateSidecar()` pattern + `sidecarVersion` field in v1.0 establish the seam now               |
| R3  | IDB→FS migration writes corrupt files on permission loss mid-write                        | Low        | Medium | Wrap each per-bundle write in try/catch; on failure, abort migration with partial-failure report |
| R4  | StorageAdapter abstraction leaks (some hook still imports `db` directly)                  | Medium     | Low    | Wave 1 task includes grep-audit for `import .* from '.*lib/storage/db'` outside adapter          |
| R5  | `archived` Dexie field breaks existing browser data                                       | Low        | High   | Dexie v5 → v6 upgrade is additive-only; add field with default `false`; covered by parity test   |
| R6  | Effort blow-out (originally 10h, re-budgeted to 14–16h)                                   | Medium     | Low    | 5-wave structure with quality gates per wave; abort wave-by-wave if estimates slip badly         |

---

## Estimate

~14–16h (matches ADR-0012 re-budget per Author's Notes).

| Wave                                      | Effort |
| ----------------------------------------- | ------ |
| W1 — StorageAdapter seam (no-op refactor) | 4–5h   |
| W2 — Sidecar Zod schema + lazy-create     | 2–3h   |
| W3 — FilesystemStorageAdapter             | 4–5h   |
| W4 — UI integration + IDB→FS migration    | 3–4h   |
| W5 — Quality gates + smoke + docs         | 1–2h   |

---

## Acceptance Gate

Spec 035 is complete when:

- [ ] All 8 FR acceptance criteria pass
- [ ] All 6 NFR criteria are honored (verified by quality gates in W5)
- [ ] `pnpm lint`, `pnpm test:core`, `pnpm test:web`, `pnpm build:core`, `pnpm build:web` all green on a fresh `pnpm install`
- [ ] Browser smoke (Chromium): open folder → create doc → edit → save → roundtrip on reload
- [ ] Browser smoke (Firefox + WebKit): banner visible, IDB-mode functional
- [ ] CHANGELOG, PROJECT-STATUS, PROJECT-PLAN, next-actions.md all updated
- [ ] Two-stage wave review pass on W5
- [ ] `verification-report.md` recorded in spec dir

---

## References

- ADR-0012: [`docs/adr/0012-ide-first-platform-architecture.md`](../../../docs/adr/0012-ide-first-platform-architecture.md)
- Spec 029 (closest precedent — same ADR, same touch surface): [`arkhe/specs/029-adr0012-target-optional/`](../029-adr0012-target-optional/)
- Spec 034 (most recent precedent — same ADR, similar test posture): [`arkhe/specs/034-adr0012-papia-text-cli/`](../034-adr0012-papia-text-cli/)
- Skola integration strategy: <https://github.com/joaquimscosta/skola-claude-plugins/blob/main/docs/papia-studio-integration-strategy.md>
- File System Access API: <https://developer.mozilla.org/en-US/docs/Web/API/File_System_Access_API>
