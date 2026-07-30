# Spec 036: ADR-0012 P2 + P4 — Project-Level Workspace

**Spec ID:** 036-adr0012-phase5-workspace
**Status:** Complete
**Created:** 2026-05-06
**Completed:** 2026-05-06
**ADR:** [0012](../../../docs/adr/0012-ide-first-platform-architecture.md) (P2 + P4)
**Predecessors:** Spec 029 (P0.5 — optional source/target), Spec 031 (P0 — vscode-papia v0.1.0), Spec 032 (Phase 2 — Kriolu detection gate), Spec 034 (P1.5 — `@papia/text-cli`), Spec 035 (P1 — Filesystem mode)

---

## Summary

Land ADR-0012 Phase 5: turn the filesystem-mode foundation shipped in spec 035 into a real translator-grade workspace. A folder is now a project. The sidebar shows that project's files grouped by purpose (`drafts/` → Drafts, root → Other, configs → Project). Project-level glossary and TM (`papia.glossary.json`, `papia.tm.json`) live at the project root and are honored by all three surfaces — `skrebe-web`, `@papia/text-cli`, `@papia/vscode-papia` — with project-root configs taking precedence over IDB. Switching between files in skrebe-web preserves cursor and scroll position; pending edits autosave on switch.

---

## Context

ADR-0012 amends ADR-0004 and ADR-0005 to make the on-disk `.md` file canonical and the engine reachable from every surface. Six sub-phases of the ADR have already shipped:

| Phase   | Spec                         | Outcome                                                                |
| ------- | ---------------------------- | ---------------------------------------------------------------------- |
| P0.5    | 029                          | Bundle schema v0.2 → v0.3 with optional source/target sides            |
| Q4/Q8   | commits `1b31c16`, `6368f95` | `papia.config.json` Zod schema + `PAPIA_LOCAL_MODE` flag               |
| P0      | 031                          | `vscode-papia` v0.1.0 — inline ALUPEC squiggles, quick-fix, status bar |
| Phase 2 | 032                          | `vscode-papia` v0.2.0 — Kriolu detection gate, `@papia/cspell-kea`     |
| P1.5    | 034                          | `@papia/text-cli` v0.1.0 — pure-stateless `papia` CLI                  |
| P1      | 035                          | Filesystem mode + `StorageAdapter` seam in skrebe-web                  |

**Phase 5 (P2 + P4) is the next architectural beat in the ADR.** Three outcomes load-bear on it:

1. **Skrebe-web becomes a folder-aware editor.** Today (post-035) the user opens a folder, but the sidebar still treats each `.md` file as a flat bundle in a list. P2 introduces the file-tree structure that makes a folder feel like a project.
2. **Glossary and TM accumulate value across files.** Today's IDB-scoped glossary is per-browser-per-bundle. With `papia.glossary.json` at the project root, a glossary travels with the project, lives in git, and is consumed by all three surfaces.
3. **Multi-surface coverage realizes ADR Principle 3 ("engine reachable from every surface").** `text-cli` and `vscode-papia` already do `loadConfig()` walk-up (spec 034); extending that walk-up to include glossary + TM makes their lint/suggest output project-aware without any UI change in those surfaces.

ADR-0012's effort estimate for Phase 5 was 15–20h, gut-feel. Re-budgeted to **27–35h** after the brainstorm:

- The sidebar refactor needs proper component decomposition (γ slotted shell) rather than inline conditional branching to stay maintainable.
- vscode-papia integration is bigger than initially sized: `ALUPECLinter.lint()` does **not** currently accept a glossary, and there is no `LinterService` class — Wave 5 must extend the linter's contract to fold `GlossaryCheck` output before vscode-papia can show glossary-aware squiggles.

User decisions made 2026-05-06 during `/core:discuss` and `/brainstorming`:

- **Surface coverage (P4):** All three surfaces — skrebe-web + text-cli + vscode-papia
- **TM topology:** Project-root TM is canonical when present; IDB TM is fallback for IDB mode and greenfield work (parallels ADR-0012 Principle 1: file is canonical)
- **Glossary topology:** Same pattern as TM — project-root file canonical when present, IDB fallback otherwise
- **P2 UI gating:** Filesystem mode only; IDB mode keeps the current bundle-list sidebar unchanged
- **Project scope (Q1):** One folder = one project. User opens e.g. `~/projects/skola/topics/intro-to-vars/drafts/`. To work on a different project, reopen a different folder.
- **Sidebar shape (Q2):** Sectioned — `Drafts` / `Other` / `Project` semantic headers, no chevrons, always-expanded
- **Session-state depth (Q3):** Cursor + scroll position only. Per-file `Map<filePath, {cursor, scroll}>` in memory; resets on page reload
- **Dirty-buffer behavior (Q4):** Autosave on switch with debounced ~500ms idle write-back. No prompts, no dirty dot
- **Section discovery (Q5):** Convention defaults (`drafts/**/*.md` → Drafts; root → Other), with `papia.config.json` `sidebar.sections` glob map as override. Use `picomatch` for glob semantics
- **Sidebar architecture (γ):** Slotted shell — `Sidebar.tsx` becomes ~150L shell (header, collapse, footer); body is a slot filled by either `<BundleList/>` (IDB mode) or `<FileTree/>` (FS mode) chosen at the page level
- **Linter glossary integration (Pattern A):** Extend `ALUPECLinter.lint()` signature to accept `glossary?: GlossaryEntry[]`, internally fold `GlossaryCheck` output into the returned `Annotation[]`. Single API surface for all three consumers

---

## Goals

1. **Sidebar shows project files grouped by purpose.** When a folder is open in filesystem mode, the sidebar renders a sectioned tree (`Drafts` / `Other` / `Project`) that reflects the project layout without exposing raw directory plumbing.
2. **Switching files preserves cursor and scroll position.** Switching back to a previously-opened file restores its caret and scroll exactly. Per-file undo history is intentionally out of scope (resets on switch).
3. **Pending edits autosave on file switch.** Debounced 500ms-idle write-back; no prompts, no dirty indicators. The user never has to think about saving.
4. **`papia.glossary.json` and `papia.tm.json` are first-class project-root artifacts.** All three surfaces (skrebe-web, text-cli, vscode-papia) honor them, with project-root files taking precedence over IDB-stored equivalents.
5. **`ALUPECLinter` becomes glossary-aware.** Extending the linter's contract once means skrebe-web linting, text-cli `papia lint`, and vscode-papia squiggles all surface glossary-policy violations without per-surface work.
6. **No regressions in IDB mode or mobile.** IDB-mode users see the existing sidebar unchanged; mobile (where filesystem mode isn't available) continues to use `MobileTabBar` + IDB bundle list.

---

## Non-Goals

- **Per-file undo history.** Each file's undo stack resets on switch (Q3 explicit choice). Future work can add an in-memory `EditorState` cache; not load-bearing for the first ship.
- **Live cross-client file watching.** No `chokidar`-style watcher; sidebar refreshes on focus regain only. The browser File System Access API offers no native watch primitive.
- **Pessimistic locking against external editors.** Stat-mtime conflict detection on flush is best-effort. Users running parallel edits in VS Code + Skrebe should rely on git, not in-app coordination.
- **Editing glossary/TM from the CLI.** `papia glossary list/add/remove` deferred to a future spec; v1 consumes the project file but doesn't write to it.
- **Translating from the CLI.** `papia translate` doesn't exist yet; project TM has no consumer in text-cli for v1.
- **Workspace-root model (multiple projects in one folder).** Q1 explicit choice — one folder = one project. Workspace mode can be added later.
- **Configurable section ordering.** Sections always render as `Drafts` → `Other` → `Project`. Custom ordering is not in scope.
- **Auto-creating `papia.config.json` on Open Folder.** Configs are lazy — created only when the user explicitly opts in (e.g., clicks "Add glossary" in `<ProjectPanel/>`).

---

## Architecture

### File layout (new + modified)

```
packages/skrebe-web/src/
├─ components/
│  ├─ Sidebar.tsx                    # MODIFIED — shell only (~150L) — header, collapse, theme, footer slot
│  ├─ sidebar/                       # NEW directory
│  │  ├─ BundleList.tsx              # NEW — extracted from current Sidebar.tsx (~300L)
│  │  ├─ FileTree.tsx                # NEW — sectioned file tree (~280L)
│  │  ├─ FileTreeSection.tsx         # NEW — per-section header + items
│  │  ├─ FileItem.tsx                # NEW — single file row with active highlight
│  │  └─ ProjectPanel.tsx            # NEW — Glossary + TM rows under "Project" section
│
├─ lib/
│  ├─ storage/
│  │  ├─ adapter.ts                  # MODIFIED — adds listFiles() / readFile() / writeFile()
│  │  ├─ fs-adapter.ts               # MODIFIED — directory traversal + file CRUD
│  │  ├─ idb-adapter.ts              # MODIFIED — listFiles() throws NotSupportedError (UI mode-gates)
│  │  └─ project-config.ts           # NEW — reads papia.config.json, papia.glossary.json, papia.tm.json
│  ├─ project/
│  │  ├─ section-classifier.ts       # NEW — convention defaults + config override → which section
│  │  ├─ session-state.ts            # NEW — Map<filePath, {cursor, scroll}> + helpers
│  │  └─ active-file.ts              # NEW — URL routing helpers (?file= query param for FS mode)
│  └─ glossary/
│     └─ project-glossary-source.ts  # NEW — file-backed glossary; falls back to existing IDB source

packages/text-core/src/
├─ alupec/
│  └─ linter.ts                      # MODIFIED — lint() accepts glossary?, folds GlossaryCheck output
├─ config/
│  ├─ papia-config-schema.ts         # MODIFIED — extends with sidebar.sections override
│  ├─ papia-glossary-schema.ts       # NEW — Zod schema for papia.glossary.json
│  ├─ papia-tm-schema.ts             # NEW — Zod schema for papia.tm.json
│  ├─ load-glossary.ts               # NEW — Node fs.promises-based loader
│  └─ load-tm.ts                     # NEW — Node fs.promises-based loader

packages/text-cli/src/
└─ lib/
   └─ runtime.ts                     # MODIFIED — extend loadConfig walk-up to also load glossary

packages/vscode-papia/src/
├─ workspace-config.ts               # NEW — load papia.glossary.json + watcher
├─ commands/lint-active.ts           # MODIFIED — pass project glossary to linter
├─ commands/lint-workspace.ts        # MODIFIED — pass project glossary to linter
└─ extension.ts                      # MODIFIED — wire workspace config + FileSystemWatcher
```

### Two key seams

**Seam 1: `StorageAdapter` extensions.** Adds file-level CRUD to the adapter. FS adapter implements via File System Access API; IDB adapter throws `NotSupportedError` (UI is mode-gated, never calls these methods in IDB mode).

```ts
interface FileNode {
  path: string; // POSIX-style relative to project root ("drafts/lesson-01.md")
  name: string; // "lesson-01.md"
  kind: "file" | "directory";
  children?: FileNode[]; // populated for directories
}

interface StorageAdapter {
  // ... existing: list, load, save, delete, listWithPreview, create, addReviewEvent

  /** Filesystem-mode only. Tree of .md / .mdx leaves + their parent directories. */
  listFiles(): Promise<FileNode[]>;

  /** Filesystem-mode only. Read text contents by relative path. */
  readFile(path: string): Promise<string>;

  /** Filesystem-mode only. Write text contents; creates parents as needed. */
  writeFile(path: string, contents: string): Promise<void>;
}
```

**Seam 2: project-config layer.** Separate from `StorageAdapter`. Reads project-root config files via `adapter.readFile()` (browser) or `fs.promises` (Node — for text-cli + vscode-papia). Same Zod schemas; two IO paths.

```ts
// lib/storage/project-config.ts (skrebe-web — browser)
async function loadProjectConfig(adapter: StorageAdapter): Promise<{
  config: PapiaConfig | null;
  glossary: ProjectGlossary | null;
  tm: ProjectTM | null;
}>;

// text-core/src/config/load-glossary.ts (Node)
async function loadProjectGlossary(
  projectRoot: string
): Promise<ProjectGlossary | null>;
async function loadProjectTM(projectRoot: string): Promise<ProjectTM | null>;
```

### Component tree (skrebe-web)

```
<Sidebar>                              # shell: header, collapse, footer (~150L)
  ├─ if (mode === "idb"):
  │     <BundleList/>                  # extracted from current Sidebar.tsx (~300L)
  │
  └─ if (mode === "fs"):
        <FileTree>                     # ~280L
          ├─ <FileTreeSection title="Drafts">
          │    └─ <FileItem path=".../lesson-01.md" active={true}/>  ← cursor+scroll preserved
          ├─ <FileTreeSection title="Other">
          │    └─ <FileItem path="outline.md"/>
          └─ <ProjectPanel>            # ~80L — bottom-pinned
                ├─ <GlossaryRow count={48}/>      # opens existing GlossaryManager
                └─ <TMRow count={312}/>           # opens existing TM browser
```

### Section classification

```ts
interface SectionDef {
  title: string;
  patterns: string[]; // picomatch globs relative to project root
}

const DEFAULT_SECTIONS: SectionDef[] = [
  { title: "Drafts", patterns: ["drafts/**/*.md", "drafts/**/*.mdx"] },
  // "Other" is implicit — anything .md/.mdx not matched above falls through
];

function classifySections(
  files: FileNode[],
  configOverride?: PapiaConfig["sidebar"]["sections"]
): { title: string; files: FileNode[] }[];
```

If `papia.config.json` declares a `sidebar.sections` map, it **replaces** the defaults. The classifier walks the flat list of `.md`/`.mdx` leaves once, runs each pattern via picomatch, and assigns each leaf to the first matching section. Unmatched → `Other`. Empty sections are hidden.

### Linter glossary integration (Pattern A)

`ALUPECLinter.lint()` signature today:

```ts
lint(text: string, options?: { dialect?: DialectPreference; userWords?: UserWordEntry[] }): Annotation[]
```

Extended to:

```ts
lint(text: string, options?: {
  dialect?: DialectPreference;
  userWords?: UserWordEntry[];
  glossary?: GlossaryEntry[];     // NEW
  source?: string;                // NEW — required when glossary provided (GlossaryCheck needs source+target)
}): Annotation[]
```

When `glossary` and `source` are both provided, the linter constructs a `CheckContext` and runs the existing `GlossaryCheck` (`packages/text-core/src/qc/glossary.ts:28`), folding its `Annotation[]` into the linter's return value. Annotations are de-duplicated by `(start, end, type, severity)` tuple to avoid double-flagging when ALUPEC and glossary agree on the same span.

When `glossary` is provided but `source` is not (target-only documents per spec 029), `GlossaryCheck` is silently skipped — `GlossaryCheck` requires source/target pairs to evaluate `must` / `should` / `avoid` policies. Linter returns only ALUPEC annotations in this case. This is by design: a target-only document has no source to check terminology mapping against.

Backward compatibility: callers that don't pass `glossary` see no behavior change. Existing tests stay green.

### Read-on-load + write-back semantics

Each project-config consumer (glossary, TM) does snapshot-then-flush:

1. Load file into memory at session start (via `useProjectConfig()` hook subscribing to `loadProjectConfig`).
2. Subsequent edits update the in-memory store and debounce-flush back to the file (~1s idle).
3. On flush, stat-compare mtime against snapshot. If different (external edit happened mid-session), surface a non-blocking toast: "papia.glossary.json was modified externally — refresh to load latest." Do NOT auto-overwrite.
4. Sidebar refreshes on focus regain (cheap; no FS Access API watch primitive in browsers anyway).

### Active-file routing

- **IDB mode (unchanged):** `/editor/[bundleId]`
- **FS mode (new):** `/editor?file=drafts/lesson-01.md` — query-param relative path scoped to the project's `dirHandle`. The handle itself is non-serializable, so direct URL hit (e.g., bookmark) lands on the home page with a "Reopen folder to access this file" prompt — same UX pattern spec 035 already uses for handle re-grant.

### Mobile fallback

`isFilesystemModeAvailable()` returns `false` on mobile (existing helper from spec 035). Mobile users continue with `MobileTabBar` + IDB bundle list path unchanged. `<FileTree/>` and `<ProjectPanel/>` are never mounted on mobile. No new responsive work in this spec.

---

## Wave Breakdown

| Wave      | Scope                                                                                                                                                 | Effort     |
| --------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- | ---------- |
| 1         | Sidebar shell refactor (γ) — extract `Sidebar.tsx` into shell + `<BundleList/>` slot. No behavior change for IDB users.                               | 4–5h       |
| 2         | `StorageAdapter.listFiles()` / `readFile()` / `writeFile()` + `FileTree` + `FileTreeSection` + `FileItem` + section-classifier + picomatch dependency | 7–9h       |
| 3         | Project-config layer + Zod schemas (`papia.glossary.json`, `papia.tm.json`) + `useProjectConfig` hook + `<ProjectPanel/>` lazy-create flow            | 6–8h       |
| 4         | Session-state map (`lib/project/session-state.ts`) + autosave-on-switch + active-file routing (`?file=` query param)                                  | 4–5h       |
| 5         | Pattern A: extend `ALUPECLinter.lint()` to fold `GlossaryCheck` output + wire in skrebe-web + text-cli + vscode-papia + FileSystemWatcher             | 6–8h       |
| **Total** |                                                                                                                                                       | **27–35h** |

Each wave gets its own quality gate (test:core + test:web + lint + build) and confessions doc following the spec 035 pattern.

---

## Testing

| Layer                                         | Approach                                                                                                                                                                                                                                 |
| --------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `StorageAdapter.listFiles/readFile/writeFile` | Vitest with the existing `mocked-handle` pattern (`fs-adapter.test.ts`). Round-trip cases over a synthesized in-memory `dirHandle` covering: nested folders, `.md` + `.mdx` filtering, write-create-parent-dirs.                         |
| Section classifier                            | Pure function — table-driven Vitest covering convention defaults, config override, glob edge cases (nested wildcards, `_drafts/` underscore prefix, `.mdx` extension).                                                                   |
| Project-config readers                        | Vitest with mocked `fs.promises` (Node side) and mocked `StorageAdapter.readFile` (browser side). Same Zod schemas exercised by both.                                                                                                    |
| `<FileTree/>` + `<ProjectPanel/>`             | Vitest + Testing Library. Mock adapter; assert section grouping, active-file highlight, lazy-create button behavior, empty states.                                                                                                       |
| `ALUPECLinter` glossary fold (Pattern A)      | Extend `linter.test.ts` with: (a) `must` policy violation produces annotation, (b) annotations de-duplicated when ALUPEC + glossary fire on same span, (c) `glossary: undefined` parity with current behavior (regression guard).        |
| Browser smoke (manual)                        | Match spec 035 pattern: open folder with skola-shaped layout (`drafts/lesson-01.md` etc.), switch between files, verify cursor preservation, autosave-on-switch toast, glossary lazy-create flow, externally-edited-file conflict toast. |

No new E2E tests; spec 035's filesystem-mode E2E suite covers the load/save plumbing this builds on.

---

## Migration

Spec 035 already shipped `MigrationPrompt` for the "import IDB bundles into a folder" flow. Spec 036 doesn't change that — once migration succeeds and the user lands in filesystem mode, the new `<FileTree/>` renders the resulting folder. Migrated bundles produce flat root-level `<id>.md` + `<id>.papia.json` files, so they all land in the `Other` section by default. Users wanting sectioning can either move files into `drafts/` manually or write a `papia.config.json` with custom section globs.

No new migration UI work in this spec.

---

## Risks

1. **picomatch in browser bundle.** Bundle-size impact on skrebe-web's Next.js build. Verify under Wave 2's quality gate (target: <10KB gzipped contribution); if larger, swap for hand-rolled minimal matcher (~30 lines covering `prefix/`, `**/*.ext` patterns).
2. **External-edit conflict UX is best-effort.** Stat-mtime compare on flush is correct for "detect after-the-fact" but doesn't prevent stomping under concurrent editing. Document the limitation in skrebe-web's README; users with parallel-edit needs should rely on git.
3. **`papia.glossary.json` schema lock-in.** Once shipped, third-party consumers (skola pipeline, future LSP) start depending on the shape. Schema includes literal `version: "1.0"` for forward migration. Same posture as spec 035's `sidecarVersion`.
4. **picomatch glob semantics may surprise users.** `drafts/**/*.md` matches both direct and nested children. Document the exact semantics in the skrebe-web README; provide `drafts/*.md` as the documented "direct children only" alternative.
5. **vscode-papia FileSystemWatcher cost.** `**/papia.glossary.json` watcher is fine for typical workspaces, pathological for monorepos with hundreds of nested projects. Mitigation: scope watcher to `workspaceFolders[0]` root; document the limit.

---

## Open Questions

1. **Section ordering customization.** v1 hardcodes `Drafts` → `Other` → `Project`. Should `papia.config.json` `sidebar.sectionOrder` be a v2 affordance, or is the implicit order good enough? (Lean: implicit; revisit only if a real user asks.)
2. **`papia.config.json` autodetection on Open Folder.** Should we silently surface "this folder has a `papia.config.json` — loading project settings" toast on first open, or is silent loading fine? (Lean: silent; toast adds noise without value once users know the convention.)
3. **TM file-format choice.** `papia.tm.json` (custom JSON, simple) vs TMX 1.4b (industry standard, verbose). Spec 036 lands `papia.tm.json` as the canonical project format; TMX export/import remains available via the existing settings UI from PR #35. (Lean: keep `papia.tm.json` as the working format; TMX is interchange.)

---

## References

- [ADR-0012](../../../docs/adr/0012-ide-first-platform-architecture.md) — IDE-First Platform Architecture (P2 + P4)
- [Spec 029](../029-adr0012-target-optional/spec.md) — P0.5 optional source/target
- [Spec 031](../031-adr0012-phase2-vscode/spec.md) — P0 vscode-papia v0.1.0
- [Spec 032](../032-vscode-papia-kriolu-detection/spec.md) — Phase 2 Kriolu detection
- [Spec 034](../034-adr0012-papia-text-cli/spec.md) — P1.5 `@papia/text-cli`
- [Spec 035](../035-adr0012-filesystem-mode/spec.md) — P1 Filesystem mode
- [Skola integration strategy doc](https://github.com/joaquimscosta/skola-claude-plugins/blob/main/docs/papia-studio-integration-strategy.md)
- File System Access API: <https://developer.mozilla.org/en-US/docs/Web/API/File_System_Access_API>
- picomatch: <https://github.com/micromatch/picomatch>
- ALUPECLinter source: `packages/text-core/src/alupec/linter.ts:101`
- GlossaryCheck source: `packages/text-core/src/qc/glossary.ts:28`
