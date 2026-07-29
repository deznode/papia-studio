# Spec 036 Component Reuse Matrix

**Spec:** [`spec.md`](./spec.md) | **Plan:** [`plan.md`](./plan.md)
**Analysis Date:** 2026-05-06

---

## Summary

| Decision | Count | Components                                                                                                          |
| -------- | ----- | ------------------------------------------------------------------------------------------------------------------- |
| REUSE    | 6     | `MigrationPrompt`, `isFilesystemModeAvailable`, `GlossaryCheck`, `parsePapiaConfig`, `findConfigUp`, `MobileTabBar` |
| ENHANCE  | 5     | `Sidebar.tsx`, `StorageAdapter`, `fs-adapter.ts`, `ALUPECLinter.lint()`, text-cli `loadConfig()`                    |
| CREATE   | 14    | See below                                                                                                           |

---

## REUSE — Use Existing As-Is

### MigrationPrompt

**Location:** `packages/skrebe-web/src/components/storage/MigrationPrompt.tsx`
**Current Purpose:** IDB-bundle → folder migration UX shipped in spec 035 W4.
**Why Reuse:** Spec 036 doesn't change migration behavior; once migration succeeds and the user lands in filesystem mode, `<FileTree/>` renders the resulting folder.

### isFilesystemModeAvailable

**Location:** `packages/skrebe-web/src/lib/storage/fs-availability.ts` (per spec 035 T-14)
**Current Purpose:** Feature-detect File System Access API (false on mobile, false in unsupported browsers).
**Why Reuse:** P4 mobile fallback (spec 036 §Mobile fallback) relies on this exact predicate.

### GlossaryCheck

**Location:** `packages/text-core/src/qc/glossary.ts:28`
**Current Purpose:** Implements `must` / `should` / `avoid` glossary policy as a `Check` returning `Annotation[]`.
**Why Reuse:** Pattern A folds its existing output into `ALUPECLinter.lint()` — no behavior change to the check itself.

### parsePapiaConfig

**Location:** `packages/text-core` (re-exported)
**Current Purpose:** Validates `papia.config.json` against the Q4 Zod schema.
**Why Reuse:** New `papia-glossary-schema.ts` and `papia-tm-schema.ts` follow the same Zod-validator pattern; no refactor needed.

### findConfigUp

**Location:** `packages/text-cli/src/config/walk-up.ts`
**Current Purpose:** Walk-up search for `papia.config.json` from a starting cwd.
**Why Reuse:** New glossary loader can call the same walk-up logic — either by reusing `findConfigUp` or by parameterizing it on filename.

### MobileTabBar

**Location:** `packages/skrebe-web/src/components/MobileTabBar.tsx` (existing)
**Current Purpose:** Mobile navigation primitive used by the IDB-mode bundle list.
**Why Reuse:** Spec 036 explicitly does not add new responsive work; mobile users continue with this path unchanged.

---

## ENHANCE — Extend Existing

### Sidebar.tsx (γ extraction)

**Location:** `packages/skrebe-web/src/components/Sidebar.tsx` (480L)
**Current Purpose:** Renders the IDB bundle list plus chrome (header / collapse / theme / footer).
**Enhancement Needed:** Extract chrome into a ~150L shell; move bundle-list body into `<BundleList/>`; let pages slot either `<BundleList/>` or `<FileTree/>` into the body.
**Why Enhance:** Wholesale rewrite would lose the existing internal sub-components (`SidebarHeader`, `CollapsedNav`, `SidebarNav`, `SidebarFooter`); they keep working, just become the shell.

**Proposed Changes:**

- Extract bundle-list rendering into `packages/skrebe-web/src/components/sidebar/BundleList.tsx`
- Add a `body` slot prop or render-children pattern to `Sidebar.tsx`
- Page-level wiring chooses `<BundleList/>` vs `<FileTree/>` based on `mode`

### StorageAdapter

**Location:** `packages/skrebe-web/src/lib/storage/adapter.ts`
**Current Purpose:** Bundle-level CRUD (`list/load/save/delete/listWithPreview/create/addReviewEvent`).
**Enhancement Needed:** Add file-level CRUD (`listFiles`, `readFile`, `writeFile`) with `FileNode` tree shape.
**Why Enhance:** The interface is the obvious place for filesystem CRUD; creating a parallel `FileAdapter` would force consumers to know about two adapters.

**Proposed Changes:**

- Add `listFiles(): Promise<FileNode[]>`
- Add `readFile(path: string): Promise<string>`
- Add `writeFile(path: string, contents: string): Promise<void>`
- IDB adapter throws `NotSupportedError` (UI mode-gates so this never fires)

### fs-adapter.ts

**Location:** `packages/skrebe-web/src/lib/storage/fs-adapter.ts`
**Current Purpose:** Filesystem-mode bundle CRUD via File System Access API.
**Enhancement Needed:** Implement `listFiles/readFile/writeFile` against `dirHandle`.
**Why Enhance:** Same handle, same lifecycle — natural extension.

### ALUPECLinter.lint()

**Location:** `packages/text-core/src/alupec/linter.ts:122`
**Current Purpose:** ALUPEC orthography linter; returns `Annotation[]`.
**Enhancement Needed:** Extend signature with optional `glossary?: GlossaryEntry[]` and `source?: string`; when both provided, fold `GlossaryCheck` output into return.
**Why Enhance:** Pattern A — consolidates glossary integration in one signature; backward-compatible (no glossary param = current behavior).

### text-cli `loadConfig()`

**Location:** `packages/text-cli/src/config/load.ts` (NOT `lib/runtime.ts` as spec.md states)
**Current Purpose:** Walks up from cwd to find `papia.config.json`, parses + validates, bridges API key from env.
**Enhancement Needed:** Also load `papia.glossary.json` from same walk-up directory and return it alongside config. Likely factored as a new `load-glossary.ts` adjacent to `load.ts`.
**Why Enhance:** The walk-up infrastructure already exists; adding a second filename to the same walk is one short helper.

---

## CREATE — Build New

### `<FileTree/>` + sub-components

**Why New:** No existing tree component renders sectioned `.md`/`.mdx` files with active-file highlight + ProjectPanel footer.
**Similar Components Considered:** `Sidebar.tsx` bundle list — flat, not sectioned, doesn't carry the project-config affordances.
**Proposed Design:** `<FileTree/>` (~280L) → `<FileTreeSection/>` (per-section header + items) → `<FileItem/>` (single row with active state) → `<ProjectPanel/>` (~80L bottom-pinned glossary + TM rows).

### `<BundleList/>` (extraction)

**Why New:** Born from γ extraction — moves the existing bundle-list JSX out of `Sidebar.tsx` so the slot pattern works.
**Proposed Design:** ~300L; pure cut-and-paste of the current bundle-list rendering.

### `<ProjectPanel/>`

**Why New:** No existing component owns project-root config affordances (Add glossary, Add TM lazy-create flow).
**Similar Components Considered:** Settings dialog — wrong scope (per-user not per-project).
**Proposed Design:** `<GlossaryRow count={N}/>` + `<TMRow count={N}/>`; opens existing GlossaryManager / TM browser dialogs.

### `lib/storage/project-config.ts`

**Why New:** No existing module reads project-root configs from the browser via `StorageAdapter`.
**Proposed Design:** `loadProjectConfig(adapter)` returns `{ config, glossary, tm }`; calls `adapter.readFile()` for each known filename; returns `null` for missing files (lazy posture).

### `lib/project/section-classifier.ts`

**Why New:** Pure function that doesn't fit any existing module; takes flat file list → grouped sections.
**Proposed Design:** `classifySections(files, configOverride?)` runs picomatch globs; returns `{ title, files }[]`.

### `lib/project/session-state.ts`

**Why New:** No existing session-state primitive; `Map<filePath, {cursor, scroll}>` lives in memory only, resets on reload.
**Proposed Design:** Hook + helpers to capture/restore cursor + scroll on file switch.

### `lib/project/active-file.ts`

**Why New:** URL routing helpers for `?file=` query-param scoping in FS mode.
**Proposed Design:** `setActiveFile(path)` / `getActiveFile()` / `clearActiveFile()` against `window.location`.

### `lib/glossary/project-glossary-source.ts`

**Why New:** Existing IDB glossary source needs a project-root counterpart with precedence rules.
**Proposed Design:** Source resolver: project-root file when present, IDB otherwise.

### `text-core/src/config/papia-glossary-schema.ts`

**Why New:** New file format `papia.glossary.json`; no existing Zod schema.
**Proposed Design:** Mirrors `papia.config.json` Zod patterns; literal `version: "1.0"` for forward migration.

### `text-core/src/config/papia-tm-schema.ts`

**Why New:** New file format `papia.tm.json`; no existing Zod schema.
**Proposed Design:** Same pattern as glossary schema.

### `text-core/src/config/load-glossary.ts`

**Why New:** Node-side reader for `papia.glossary.json` consumed by text-cli + vscode-papia.
**Proposed Design:** `loadProjectGlossary(projectRoot)` via `fs.promises`.

### `text-core/src/config/load-tm.ts`

**Why New:** Same pattern, TM file.

### `vscode-papia/src/workspace-config.ts`

**Why New:** vscode-papia has no current notion of project-root config; needs `FileSystemWatcher` for `**/papia.glossary.json`.
**Proposed Design:** Extension-side loader + watcher that hot-reloads glossary when the file changes.

---

## Integration Points

| Existing Component                                             | Integration Type            | Notes                                                                                       |
| -------------------------------------------------------------- | --------------------------- | ------------------------------------------------------------------------------------------- |
| `Sidebar.tsx`                                                  | Restructured (γ extraction) | Becomes shell; body slot accepts `<BundleList/>` or `<FileTree/>`                           |
| `app/page.tsx` (skrebe-web)                                    | Calls                       | Page-level mode detection picks which body to slot                                          |
| `app/editor/[id]` route                                        | Coexists                    | IDB mode keeps `[id]` route; FS mode uses `?file=` query param                              |
| `StorageAdapter` consumers                                     | Extended                    | Existing call sites unchanged; new file-CRUD methods only called from FS mode               |
| `ALUPECLinter` callers                                         | Extended                    | All three surfaces gain optional `glossary` parameter; existing tests stay green without it |
| `loadConfig()` callers (text-cli `lint`/`fix`/`suggest`)       | Extended                    | New return shape includes optional glossary                                                 |
| `vscode-papia` `commands/lint-active.ts` + `lint-workspace.ts` | Modified                    | Pass workspace glossary into `linter.lint()` call                                           |
| `MigrationPrompt` flow                                         | Coexists                    | Migration produces flat files in root → land in `Other` section                             |
