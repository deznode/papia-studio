# Spec 036 Implementation Plan

**Spec:** [`spec.md`](./spec.md)
**ADR:** [0012](../../../docs/adr/0012-ide-first-platform-architecture.md) (P2 + P4)
**Created:** 2026-05-06
**Architecture:** Slotted-shell Sidebar (γ) + project-config layer + Pattern A linter extension

---

## Overview

Spec 036 turns the filesystem-mode foundation shipped in spec 035 into a translator-grade workspace. The architecture has three load-bearing pieces, each chosen during the 2026-05-06 brainstorm:

1. **Slotted-shell Sidebar (γ).** `Sidebar.tsx` becomes a ~150L shell that owns header / collapse / theme / footer; the body is a slot filled by `<BundleList/>` (IDB mode) or `<FileTree/>` (FS mode) at the page level. Picked over inline conditional branching because it scales cleanly when more modes (workspace) arrive later.
2. **Two-layer storage seam.** `StorageAdapter` gets file-level CRUD (`listFiles`, `readFile`, `writeFile`); a separate `project-config` layer reads `papia.config.json` / `.glossary.json` / `.tm.json` via the adapter (browser) or `fs.promises` (Node). One Zod schema set, two IO paths.
3. **Pattern A linter extension.** `ALUPECLinter.lint()` gains an optional `glossary` parameter and folds `GlossaryCheck` output internally. One API surface serves all three consumers (skrebe-web, text-cli, vscode-papia) — picked over per-surface adapters because there is no `LinterService` class today and creating one for three callers would be premature.

Full architecture detail (file layout, signatures, semantics) lives in [`spec.md` §Architecture](./spec.md#architecture). This plan documents the rationale and the deltas from the spec discovered during pre-implementation verification.

---

## Technical Architecture

See [`spec.md` §Architecture](./spec.md#architecture) for the canonical design. Key seams:

| Seam                                          | Lives in                                                       | Consumers                 |
| --------------------------------------------- | -------------------------------------------------------------- | ------------------------- |
| `StorageAdapter.listFiles/readFile/writeFile` | `packages/skrebe-web/src/lib/storage/adapter.ts`               | `<FileTree/>`, autosave   |
| Project-config layer (browser)                | `packages/skrebe-web/src/lib/storage/project-config.ts`        | `useProjectConfig()` hook |
| Project-config readers (Node)                 | `packages/text-core/src/config/load-glossary.ts`, `load-tm.ts` | text-cli, vscode-papia    |
| `ALUPECLinter.lint()` extension               | `packages/text-core/src/alupec/linter.ts`                      | All three surfaces        |

Component tree, section-classifier shape, read-on-load + write-back semantics, and active-file routing are all specified in spec.md.

---

## Implementation Phases (Waves)

Five waves, ~27–35h total, matching spec.md Wave Breakdown.

| Wave | Scope                                                                                                                                                                                                   | Effort |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ |
| 1    | Sidebar shell refactor — extract `Sidebar.tsx` into shell + `<BundleList/>` slot. No behavior change for IDB users. Target: existing `test:web` suite stays green with zero new tests required to pass. | 4–5h   |
| 2    | `StorageAdapter.listFiles/readFile/writeFile` + `<FileTree/>` + `<FileTreeSection/>` + `<FileItem/>` + section-classifier + picomatch dependency                                                        | 7–9h   |
| 3    | Project-config layer + Zod schemas (`papia.glossary.json`, `papia.tm.json`) + `useProjectConfig` hook + `<ProjectPanel/>` lazy-create flow                                                              | 6–8h   |
| 4    | Session-state map + autosave-on-switch + active-file routing (`?file=` query param)                                                                                                                     | 4–5h   |
| 5    | Pattern A linter extension + skrebe-web wiring + text-cli wiring + vscode-papia wiring + `FileSystemWatcher`                                                                                            | 6–8h   |

Each wave gets its own quality gate (test:core + test:web + lint + build) and confessions doc following the spec 035 pattern.

---

## Dependencies & Risks

### Dependencies

- **Spec 035 (filesystem mode)** — already shipped. We extend its `StorageAdapter` and reuse its `MigrationPrompt` / `isFilesystemModeAvailable()` / mode-gating posture.
- **Spec 034 (`@papia/text-cli`)** — already shipped. We extend its `loadConfig()` walk-up to also load `papia.glossary.json`. **Note: file path correction below.**
- **picomatch** — net-new dependency for `packages/skrebe-web`. Wave 2 verifies bundle-size impact.

### Risks (carried from spec.md, unchanged)

| Risk                                                  | Mitigation                                                                                                    |
| ----------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| picomatch bundle-size in skrebe-web                   | Wave 2 quality gate measures contribution; fall back to hand-rolled minimal matcher if >10KB gzipped.         |
| External-edit conflict UX is best-effort              | Stat-mtime compare on flush; surface non-blocking toast, never auto-overwrite. Document in skrebe-web README. |
| `papia.glossary.json` schema lock-in                  | Schema includes literal `version: "1.0"` for forward migration. Same posture as spec 035's `sidecarVersion`.  |
| picomatch glob semantics may surprise users           | Document `drafts/**/*.md` vs `drafts/*.md` semantics explicitly in README.                                    |
| vscode-papia FileSystemWatcher cost on huge monorepos | Scope watcher to `workspaceFolders[0]` root only.                                                             |

### Verification deltas (discovered 2026-05-06 during plan write-up)

Spec.md's "File layout" claims one path that does not match the post-spec-034 reality. Plan corrects:

| Spec.md says                                    | Reality                                                                                                                                                      | Plan correction                                                                                                                  |
| ----------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------- |
| `packages/text-cli/src/lib/runtime.ts` MODIFIED | No `lib/` subdirectory exists. `loadConfig()` lives in `packages/text-cli/src/config/load.ts`; walk-up logic is in `packages/text-cli/src/config/walk-up.ts` | Wave 5 will modify `packages/text-cli/src/config/load.ts` (and possibly add `load-glossary.ts` adjacent) — NOT `lib/runtime.ts`. |

All other spec claims verified accurate (Sidebar.tsx 480L, StorageAdapter 7-method shape, ALUPECLinter signature, GlossaryCheck at line 28, no `LinterService` class, no existing `workspace-config.ts` in vscode-papia, picomatch not yet a dependency).

---

## Decision Rationale

**Selected Approach:** Slotted-shell Sidebar + two-layer config seam + Pattern A linter extension (γ + project-config + Pattern A from brainstorm)

**Alternatives Considered:**

1. **α — Inline conditional in `Sidebar.tsx`.** `if (mode === "fs") { /* file tree JSX */ } else { /* bundle list */ }` directly inside the existing component. Faster to ship (no extraction). **Rejected because:** `Sidebar.tsx` is already 480 lines; adding ~280 more for the FS path bloats it past the maintainability cliff. Future "workspace mode" or other slot consumers compound the problem.
2. **β — Two separate sidebar components routed at the page level.** `<IdbSidebar/>` and `<FsSidebar/>` chosen at page render. Cleanest separation. **Rejected because:** duplicates the header/collapse/theme/footer chrome (~150L of identical code). γ keeps the chrome in one place.
3. **Pattern B — Per-surface glossary adapters (linter integration).** Each consumer (skrebe-web hook, text-cli command, vscode-papia extension) does its own `GlossaryCheck` call adjacent to the linter call. **Rejected because:** spreads the same wiring code across three places; future check changes need three edits. Pattern A consolidates to one signature change.
4. **Workspace-root model (Q1 alternative).** Multiple projects in one folder, top-level switcher. **Rejected because:** triples the routing complexity for a single-project use case the user actually has. Q1 explicit choice — one folder = one project; workspace mode can be added later.

**Key Factors:**

- **Maintainability over write-time speed.** γ extraction adds ~2h to Wave 1 but pays itself back across Waves 2–5 because every change to the file tree happens in `<FileTree/>`, not in a shared 700-line file.
- **Single linter contract surface.** Pattern A means glossary checks ship to all three surfaces with one signature change in text-core; Pattern B would need three follow-up PRs.
- **Lazy config creation.** No `papia.config.json` is auto-created on Open Folder — users opt in via `<ProjectPanel/>` "Add glossary" button. Keeps the empty-folder experience clean and matches spec 035's lazy-sidecar posture.
- **Convention-first section discovery.** Default `drafts/**/*.md` → Drafts; root → Other. Picomatch globs for the `papia.config.json` override. Convention works for the skola use case without any config; override exists for power users.

---

## Research References

**Topic:** N/A — research skipped. Architecture was decided during 2026-05-06 `/core:discuss` + `/brainstorming` sessions; no external research was needed because the design extends already-shipped patterns from specs 029, 031, 032, 034, 035.

**Source:** Skipped (in-conversation brainstorm)

---

## Cross-Links

- [`spec.md`](./spec.md) — full requirements, architecture detail, testing strategy, risks
- [`tasks.md`](./tasks.md) — wave-organized task breakdown
- [`reuse-matrix.md`](./reuse-matrix.md) — REUSE / ENHANCE / CREATE classifications
- [ADR-0012](../../../docs/adr/0012-ide-first-platform-architecture.md) — IDE-First Platform Architecture (P2 + P4 land here)
- [Spec 035](../035-adr0012-filesystem-mode/spec.md) — filesystem mode foundation this builds on
- [Spec 034](../034-adr0012-papia-text-cli/spec.md) — text-cli `loadConfig()` walk-up extended in Wave 5
