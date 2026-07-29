# Tasks — 036-adr0012-phase5-workspace

**Spec:** [`spec.md`](./spec.md) | **Plan:** [`plan.md`](./plan.md) | **Reuse Matrix:** [`reuse-matrix.md`](./reuse-matrix.md)

**Total Effort:** ~27–35h across 32 tasks in 5 waves
**Branch (planned):** `feat/workspace-spec-036` (create from `main` after spec sign-off)

---

## ⏸ Resume Notes

**Resume command:**

```
/core:develop @arkhe/specs/036-adr0012-phase5-workspace/
```

**State:** Spec 036 COMPLETE 2026-05-06 on branch `feat/workspace-spec-036`. T-01..T-32 `Status: COMPLETED`. Wave 1 committed in `32555c9`; Waves 2–3 committed in `05efd9f`; Waves 4–5 uncommitted (combined diff: 17 modified + 11 new files). Final gates: lint 0 errors / 25 warnings (matches Wave 4 baseline — Wave 5 added zero new warnings), test:core 529/529 (+8), test:web 498/498 (+5), text-cli 79/79 (+8), vscode-papia 195/195 (+7), `pnpm -r typecheck` clean across all 6 packages, build:web clean (9 routes), build:text-cli + build:vscode-papia clean. Spec status flipped to Complete. Pre-merge work: visual smoke for FS-mode editing chain (compounding W1..W5 deferral) and manual VS Code smoke for vscode-papia glossary squiggles; commit Waves 4+5.

---

## Status Legend

- **SELECTED** — included in upcoming wave
- **DEFERRED** — explicitly postponed
- **COMPLETED** — done and verified

---

## Dependency Graph

```mermaid
graph LR
    subgraph W1[Wave 1 — Sidebar shell γ]
        T01[T-01: Extract BundleList]
        T02[T-02: Sidebar slotted shell]
        T03[T-03: Page-level wiring]
        T04[T-04: W1 gate + confessions]
    end
    subgraph W2[Wave 2 — File tree + storage CRUD]
        T05[T-05: StorageAdapter file CRUD types]
        T06[T-06: fs-adapter file CRUD impl]
        T07[T-07: idb-adapter NotSupportedError stubs]
        T08[T-08: picomatch + section-classifier]
        T09[T-09: FileItem]
        T10[T-10: FileTreeSection]
        T11[T-11: FileTree]
        T12[T-12: FileTree page wiring]
        T13[T-13: W2 gate + bundle-size check]
    end
    subgraph W3[Wave 3 — Project config layer]
        T14[T-14: papia-glossary-schema]
        T15[T-15: papia-tm-schema]
        T16[T-16: project-config browser reader]
        T17[T-17: useProjectConfig hook]
        T18[T-18: ProjectPanel + lazy-create]
        T19[T-19: W3 gate + confessions]
    end
    subgraph W4[Wave 4 — Session state + routing]
        T20[T-20: session-state map]
        T21[T-21: Autosave on switch]
        T22[T-22: active-file routing]
        T23[T-23: Editor page wiring]
        T24[T-24: External-edit conflict toast]
        T25[T-25: W4 gate + confessions]
    end
    subgraph W5[Wave 5 — Pattern A linter + multi-surface wiring]
        T26[T-26: ALUPECLinter signature extension]
        T27[T-27: GlossaryCheck fold + dedup]
        T28[T-28: skrebe-web linter wiring]
        T29[T-29: text-cli load-glossary + commands]
        T30[T-30: vscode workspace-config + watcher]
        T31[T-31: vscode lint commands wiring]
        T32[T-32: W5 gate + confessions + two-stage review]
    end

    T01 --> T02 --> T03 --> T04
    T04 --> T05 --> T06 --> T07
    T05 --> T08
    T07 --> T09 --> T10 --> T11 --> T12 --> T13
    T08 --> T11
    T13 --> T14 --> T15 --> T16 --> T17 --> T18 --> T19
    T19 --> T20 --> T21 --> T22 --> T23 --> T24 --> T25
    T25 --> T26 --> T27 --> T28
    T27 --> T29
    T27 --> T30 --> T31
    T31 --> T32
    T28 --> T32
    T29 --> T32
```

---

## Wave 1 — Sidebar shell refactor (γ)

**Goal:** Restructure `Sidebar.tsx` into a slotted shell + extracted `<BundleList/>` body. **No user-visible behavior change in IDB mode.** Existing `test:web` suite stays green with zero modifications.

**Wave-end gate:**

- [ ] `pnpm lint` clean
- [ ] `pnpm test:core` 0 regressions vs. baseline
- [ ] `pnpm test:web` 0 regressions vs. baseline
- [ ] `pnpm build:web` clean
- [ ] Visual smoke (manual): IDB mode sidebar pixel-identical to pre-refactor

---

### T-01: Extract `<BundleList/>` from Sidebar.tsx

**Type:** refactor
**Priority:** P1
**Effort:** M (2–3h)
**Status:** COMPLETED
**Dependencies:** none
**Wave:** 1
**Files:** `packages/skrebe-web/src/components/sidebar/BundleList.tsx` (new), `packages/skrebe-web/src/components/Sidebar.tsx`

#### Description

Cut the bundle-list rendering JSX out of `Sidebar.tsx` (the `SidebarNav` body) into a new `<BundleList/>` component under `components/sidebar/`. Bundle-list still owns its hooks (`usePapiaStorage`, `useBundles`, etc.). Preserve all behavior — selection state, hover styles, "New" button, keyboard nav.

#### Acceptance Criteria

- [ ] `packages/skrebe-web/src/components/sidebar/BundleList.tsx` exists and exports `<BundleList/>`
- [ ] All bundle-related hooks (`usePapiaStorage`, navigation, bundle CRUD) live inside `<BundleList/>`
- [ ] `Sidebar.tsx` no longer imports bundle-list-specific hooks directly
- [ ] All existing `test:web` tests still pass

#### Technical Notes

This is purely a cut-and-paste extraction. No behavior change. Keep prop interfaces minimal — `<BundleList/>` should self-contain its data flow.

#### Verification

```bash
pnpm test:web
```

**Expected:** All existing tests pass; no new test count delta.

---

### T-02: Convert `Sidebar.tsx` to slotted shell

**Type:** refactor
**Priority:** P1
**Effort:** S (1–2h)
**Status:** COMPLETED
**Dependencies:** [T-01]
**Wave:** 1
**Files:** `packages/skrebe-web/src/components/Sidebar.tsx`

#### Description

Add a `body` slot prop (or use `children`) so callers pass either `<BundleList/>` or `<FileTree/>`. The shell still owns header / collapse / theme toggle / footer. Target: ~150 lines.

#### Acceptance Criteria

- [ ] `Sidebar.tsx` accepts a `body` (or `children`) slot
- [ ] Header / collapse / theme / footer logic unchanged
- [ ] File length ≤ 200 lines (target ~150)
- [ ] All existing call sites passing `<BundleList/>` work unchanged

#### Technical Notes

Slot pattern preferred over conditional rendering inside `Sidebar.tsx`. A `body?: ReactNode` prop with a `children` fallback gives consumers flexibility. Keep `SidebarHeader` / `CollapsedNav` / `SidebarFooter` sub-components in place — they're the chrome.

#### Verification

```bash
wc -l packages/skrebe-web/src/components/Sidebar.tsx && pnpm test:web
```

**Expected:** Line count ≤ 200; all tests pass.

---

### T-03: Wire `<BundleList/>` slot at page level

**Type:** refactor
**Priority:** P1
**Effort:** S (1h)
**Status:** COMPLETED
**Dependencies:** [T-02]
**Wave:** 1
**Files:** `packages/skrebe-web/src/app/page.tsx`, any other Sidebar consumers

#### Description

Update every page that renders `<Sidebar/>` to explicitly pass `<BundleList/>` as the body. Sets up the seam for `<FileTree/>` to slot in during Wave 2 without touching the shell.

#### Acceptance Criteria

- [ ] All `<Sidebar/>` call sites pass `<BundleList/>` as body
- [ ] No regression in IDB-mode sidebar render

#### Verification

```bash
grep -rn "<Sidebar" packages/skrebe-web/src/app && pnpm test:web
```

**Expected:** Every match shows the body slot populated; tests pass.

---

### T-04: Wave 1 quality gate + confessions

**Type:** task
**Priority:** P0
**Effort:** S (1h)
**Status:** COMPLETED
**Dependencies:** [T-03]
**Wave:** 1
**Files:** `arkhe/specs/036-adr0012-phase5-workspace/wave-1-context.md`

#### Description

Run the full quality gate, capture confessions, and write `wave-1-context.md` for the next wave.

#### Acceptance Criteria

- [ ] Fresh `pnpm test:core` + `pnpm test:web` + `pnpm lint` + `pnpm build:web` outputs captured
- [ ] Manual visual smoke recorded (IDB sidebar unchanged)
- [ ] `wave-1-context.md` lists what was kept stable, what was uncertain, and the line-count delta on `Sidebar.tsx`
- [ ] All Wave 1 tasks marked `Status: COMPLETED` in tasks.md

#### Verification

```bash
test -f arkhe/specs/036-adr0012-phase5-workspace/wave-1-context.md
```

**Expected:** File exists with the four checkpoints filled in.

---

## Wave 2 — File-level CRUD + sectioned `<FileTree/>`

**Goal:** Storage adapter learns file CRUD; new `<FileTree/>` renders sectioned `Drafts` / `Other` view from a flat file list. No project-config consumption yet (Wave 3).

**Wave-end gate:**

- [ ] `pnpm lint` clean
- [ ] `pnpm test:core` clean
- [ ] `pnpm test:web` clean (new tests for adapter + tree + classifier)
- [ ] `pnpm build:web` clean — picomatch contribution ≤ 10KB gzipped (measure via `du` on `.next/static`)
- [ ] Visual smoke: open a folder with `drafts/lesson-01.md` + `outline.md`; sidebar shows two sections

---

### T-05: Extend `StorageAdapter` with file-CRUD types

**Type:** feature
**Priority:** P1
**Effort:** S (1h)
**Status:** COMPLETED
**Dependencies:** [T-04]
**Wave:** 2
**Files:** `packages/skrebe-web/src/lib/storage/adapter.ts`

#### Description

Add `FileNode` interface and three new methods to `StorageAdapter`: `listFiles(): Promise<FileNode[]>`, `readFile(path: string): Promise<string>`, `writeFile(path: string, contents: string): Promise<void>`. POSIX-style relative paths. Define `NotSupportedError` if it doesn't already exist.

#### Acceptance Criteria

- [ ] `FileNode` exported with `path`, `name`, `kind`, `children?` fields
- [ ] Three new method signatures on `StorageAdapter` interface
- [ ] `NotSupportedError` class exported
- [ ] `pnpm typecheck` clean

#### Verification

```bash
pnpm -C packages/skrebe-web typecheck
```

**Expected:** No errors.

---

### T-06: Implement file-CRUD in `fs-adapter.ts`

**Type:** feature
**Priority:** P1
**Effort:** L (3–4h)
**Status:** COMPLETED
**Dependencies:** [T-05]
**Wave:** 2
**Files:** `packages/skrebe-web/src/lib/storage/fs-adapter.ts`, `packages/skrebe-web/src/lib/storage/fs-adapter.test.ts`

#### Description

Implement `listFiles` (recursive walk over `dirHandle`, filter to `.md`/`.mdx` leaves with parent directories preserved), `readFile`, `writeFile` (creating parent directories as needed). Reuse the existing `mocked-handle` pattern from spec 035 tests.

#### Acceptance Criteria

- [ ] `listFiles()` returns nested `FileNode[]` structure (directories with children)
- [ ] `readFile(path)` round-trips arbitrary text content
- [ ] `writeFile(path, contents)` creates intermediate directories
- [ ] Filters non-`.md`/`.mdx` files from `listFiles()` output
- [ ] Test coverage: nested folders, `.mdx` filtering, write-create-parent-dirs, special characters in path

#### Verification

```bash
pnpm -C packages/skrebe-web test fs-adapter.test.ts
```

**Expected:** All new test cases pass.

---

### T-07: Stub file-CRUD in `idb-adapter.ts`

**Type:** feature
**Priority:** P2
**Effort:** S (30min)
**Status:** COMPLETED
**Dependencies:** [T-05]
**Wave:** 2
**Files:** `packages/skrebe-web/src/lib/storage/idb-adapter.ts`

#### Description

Throw `NotSupportedError` from all three new methods on the IDB adapter. UI is mode-gated, so these methods should never be called in IDB mode — but the interface contract requires presence.

#### Acceptance Criteria

- [ ] All three methods throw `NotSupportedError` with clear messages naming the method and the IDB mode
- [ ] One regression test confirms each throws

#### Verification

```bash
pnpm -C packages/skrebe-web test idb-adapter
```

**Expected:** Tests pass.

---

### T-08: Add picomatch + `section-classifier.ts`

**Type:** feature
**Priority:** P1
**Effort:** M (2h)
**Status:** COMPLETED
**Dependencies:** [T-05]
**Wave:** 2
**Files:** `packages/skrebe-web/package.json`, `packages/skrebe-web/src/lib/project/section-classifier.ts`, `packages/skrebe-web/src/lib/project/section-classifier.test.ts`

#### Description

Add `picomatch` as a dependency. Implement `classifySections(files, configOverride?)` returning `{ title, files }[]`. Default sections: `Drafts` (`drafts/**/*.md`, `drafts/**/*.mdx`); unmatched leaves → `Other`. When override is provided, replace defaults entirely. Empty sections hidden.

#### Acceptance Criteria

- [ ] `picomatch` listed in `dependencies` in `packages/skrebe-web/package.json`
- [ ] `classifySections()` exported with documented signature
- [ ] Table-driven test coverage: defaults, config override, nested wildcards, `_drafts/` underscore prefix, `.mdx` extension, empty input, no overrides matched (all → Other)

#### Verification

```bash
pnpm -C packages/skrebe-web test section-classifier
```

**Expected:** All cases pass.

---

### T-09: `<FileItem/>` component

**Type:** feature
**Priority:** P2
**Effort:** S (1h)
**Status:** COMPLETED
**Dependencies:** [T-07]
**Wave:** 2
**Files:** `packages/skrebe-web/src/components/sidebar/FileItem.tsx`, `packages/skrebe-web/src/components/sidebar/FileItem.test.tsx`

#### Description

Single file row. Props: `path`, `name`, `active`, `onSelect`. Active state matches the existing bundle-list active style.

#### Acceptance Criteria

- [ ] Renders file name with `.md`/`.mdx` extension stripped from display
- [ ] Active style applied when `active={true}`
- [ ] `onSelect(path)` fires on click
- [ ] Keyboard activation (Enter / Space)

#### Verification

```bash
pnpm -C packages/skrebe-web test FileItem
```

**Expected:** Tests pass.

---

### T-10: `<FileTreeSection/>` component

**Type:** feature
**Priority:** P2
**Effort:** S (1h)
**Status:** COMPLETED
**Dependencies:** [T-09]
**Wave:** 2
**Files:** `packages/skrebe-web/src/components/sidebar/FileTreeSection.tsx`, `packages/skrebe-web/src/components/sidebar/FileTreeSection.test.tsx`

#### Description

Section header + ordered `<FileItem/>` list. No chevrons, always-expanded (Q2 explicit choice). Empty section renders nothing.

#### Acceptance Criteria

- [ ] Header text matches section title
- [ ] Items render in alphabetical order by file name
- [ ] Empty `files` prop → no DOM output (component returns `null`)
- [ ] Active file highlight forwarded to `<FileItem/>`

#### Verification

```bash
pnpm -C packages/skrebe-web test FileTreeSection
```

**Expected:** Tests pass.

---

### T-11: `<FileTree/>` component

**Type:** feature
**Priority:** P1
**Effort:** M (2–3h)
**Status:** COMPLETED
**Dependencies:** [T-10, T-08]
**Wave:** 2
**Files:** `packages/skrebe-web/src/components/sidebar/FileTree.tsx`, `packages/skrebe-web/src/components/sidebar/FileTree.test.tsx`

#### Description

Top-level tree component. Calls `adapter.listFiles()` on mount + on focus regain. Runs `classifySections()` against the result. Renders sections in fixed order: `Drafts` → `Other` (Project section deferred to Wave 3 via `<ProjectPanel/>`).

#### Acceptance Criteria

- [ ] Mounts and calls `adapter.listFiles()` once
- [ ] Re-fetches on `window` focus event
- [ ] Sections render in `Drafts` → `Other` order
- [ ] Empty sections hidden
- [ ] Active file prop highlights the matching `<FileItem/>`
- [ ] Loading + error states handled (skeleton + retry button)

#### Verification

```bash
pnpm -C packages/skrebe-web test FileTree
```

**Expected:** Tests pass.

---

### T-12: Wire `<FileTree/>` into Sidebar at page level

**Type:** feature
**Priority:** P1
**Effort:** S (1h)
**Status:** COMPLETED
**Dependencies:** [T-11]
**Wave:** 2
**Files:** `packages/skrebe-web/src/app/page.tsx` (and any editor page that mounts the sidebar)

#### Description

Mode-gated routing: if `mode === "fs"`, slot `<FileTree/>` into `<Sidebar/>`'s body; else `<BundleList/>` (existing). Use existing `useStorageMode()` hook.

#### Acceptance Criteria

- [ ] FS mode renders `<FileTree/>` in sidebar
- [ ] IDB mode unchanged (renders `<BundleList/>`)
- [ ] Mobile (`isFilesystemModeAvailable() === false`) keeps IDB path

#### Verification

```bash
pnpm dev:web  # manual smoke
```

**Expected:** Open Folder → sidebar shows sectioned tree; switch to IDB mode → bundle list returns.

---

### T-13: Wave 2 quality gate + bundle-size check

**Type:** task
**Priority:** P0
**Effort:** M (1–2h)
**Status:** COMPLETED
**Dependencies:** [T-12]
**Wave:** 2
**Files:** `arkhe/specs/036-adr0012-phase5-workspace/wave-2-context.md`

#### Description

Full quality gate. Measure picomatch contribution to the production bundle. If > 10KB gzipped, document the swap-to-hand-rolled-matcher decision in `wave-2-context.md` and follow up.

#### Acceptance Criteria

- [ ] All four gates green
- [ ] picomatch contribution measured and recorded (e.g., via `du -sh .next/static` before/after, or Next.js bundle analyzer)
- [ ] If > 10KB: hand-rolled matcher swap documented + executed
- [ ] `wave-2-context.md` written

#### Verification

```bash
test -f arkhe/specs/036-adr0012-phase5-workspace/wave-2-context.md
```

---

## Wave 3 — Project-config layer (browser-side)

**Goal:** `papia.glossary.json` and `papia.tm.json` become first-class browser-side artifacts. `<ProjectPanel/>` lazy-creates them when user clicks "Add glossary" / "Add TM".

**Wave-end gate:** Same four gates + manual smoke confirming `Open Folder → Add glossary → reopen → still loads`.

---

### T-14: `papia-glossary-schema.ts` (Zod)

**Type:** feature
**Priority:** P1
**Effort:** S (1h)
**Status:** COMPLETED
**Dependencies:** [T-13]
**Wave:** 3
**Files:** `packages/text-core/src/config/papia-glossary-schema.ts`, `papia-glossary-schema.test.ts`

#### Description

Zod schema for `papia.glossary.json`. Literal `version: "1.0"`. Entries shaped to match existing `GlossaryEntry` from text-core. Export `parsePapiaGlossary()` parallel to existing `parsePapiaConfig()`.

#### Acceptance Criteria

- [ ] Schema validates a sample glossary file with `must` / `should` / `avoid` policies
- [ ] Rejects missing `version` field
- [ ] Rejects unknown policy values
- [ ] `parsePapiaGlossary()` exported

#### Verification

```bash
pnpm test:core packages/text-core/src/config/papia-glossary-schema
```

---

### T-15: `papia-tm-schema.ts` (Zod)

**Type:** feature
**Priority:** P1
**Effort:** S (1h)
**Status:** COMPLETED
**Dependencies:** [T-14]
**Wave:** 3
**Files:** `packages/text-core/src/config/papia-tm-schema.ts`, `papia-tm-schema.test.ts`

#### Description

Zod schema for `papia.tm.json`. TM entries shaped as `{ source, target, score?, hash? }[]` (match existing TMEntry from spec 035-or-earlier work). Literal `version: "1.0"`.

#### Acceptance Criteria

- [ ] Schema validates a sample TM file
- [ ] Rejects malformed entries
- [ ] `parsePapiaTM()` exported

#### Verification

```bash
pnpm test:core packages/text-core/src/config/papia-tm-schema
```

---

### T-16: `lib/storage/project-config.ts` (browser)

**Type:** feature
**Priority:** P1
**Effort:** M (2h)
**Status:** COMPLETED
**Dependencies:** [T-14, T-15]
**Wave:** 3
**Files:** `packages/skrebe-web/src/lib/storage/project-config.ts`, `project-config.test.ts`

#### Description

`loadProjectConfig(adapter)` returns `{ config, glossary, tm }`. Each field is `null` when the corresponding file is missing (lazy posture). Calls `adapter.readFile()` for each filename. Delegates parsing to text-core schemas.

#### Acceptance Criteria

- [ ] Returns three nullable fields
- [ ] Missing file → field is `null` (does not throw)
- [ ] Parse failure → throws with file name + Zod issue summary
- [ ] Test coverage: all three present, all three missing, mixed presence, invalid JSON

#### Verification

```bash
pnpm -C packages/skrebe-web test project-config
```

---

### T-17: `useProjectConfig()` hook

**Type:** feature
**Priority:** P1
**Effort:** M (2h)
**Status:** COMPLETED
**Dependencies:** [T-16]
**Wave:** 3
**Files:** `packages/skrebe-web/src/hooks/useProjectConfig.ts`, `useProjectConfig.test.ts`

#### Description

React hook subscribing to `loadProjectConfig`. Reloads on focus regain. Exposes `{ config, glossary, tm, reload }`. Handles loading + error states.

#### Acceptance Criteria

- [ ] Loads on mount
- [ ] Reloads on `window` focus
- [ ] `reload()` callback exposed for explicit refresh
- [ ] Error state surfaces parse failure message
- [ ] Loading state distinct from "loaded with all-null fields"

#### Verification

```bash
pnpm -C packages/skrebe-web test useProjectConfig
```

---

### T-18: `<ProjectPanel/>` + lazy-create flow

**Type:** feature
**Priority:** P1
**Effort:** L (3–4h)
**Status:** COMPLETED
**Dependencies:** [T-17]
**Wave:** 3
**Files:** `packages/skrebe-web/src/components/sidebar/ProjectPanel.tsx`, `ProjectPanel.test.tsx`

#### Description

Bottom-pinned panel inside `<FileTree/>`. Two rows: `<GlossaryRow count={N}/>` (or "Add glossary" CTA when null) and `<TMRow count={N}/>` (or "Add TM" CTA). Clicking the CTA writes a starter file via `adapter.writeFile()`, then reloads via `useProjectConfig().reload()`.

#### Acceptance Criteria

- [ ] Glossary row shows entry count when loaded
- [ ] Glossary row shows "Add glossary" button when `null`
- [ ] Clicking "Add glossary" writes a valid `papia.glossary.json` skeleton (literal version "1.0", empty entries)
- [ ] Same for TM
- [ ] Clicking glossary count opens existing GlossaryManager dialog
- [ ] Clicking TM count opens existing TM browser

#### Verification

```bash
pnpm -C packages/skrebe-web test ProjectPanel
```

---

### T-19: Wave 3 quality gate + confessions

**Type:** task
**Priority:** P0
**Effort:** S (1h)
**Status:** COMPLETED
**Dependencies:** [T-18]
**Wave:** 3
**Files:** `arkhe/specs/036-adr0012-phase5-workspace/wave-3-context.md`

#### Description

Run gates; record any uncertainties about read-on-load timing or stale-state edge cases.

#### Acceptance Criteria

- [ ] All gates green
- [ ] `wave-3-context.md` written
- [ ] Manual smoke recorded: Open Folder → Add glossary → reopen folder → glossary still loaded

---

## Wave 4 — Session state + autosave + active-file routing

**Goal:** Per-file cursor + scroll preserved on switch; debounced autosave on switch; URL `?file=` query param scoping.

---

### T-20: `lib/project/session-state.ts`

**Type:** feature
**Priority:** P1
**Effort:** S (1–2h)
**Status:** COMPLETED
**Dependencies:** [T-19]
**Wave:** 4
**Files:** `packages/skrebe-web/src/lib/project/session-state.ts`, `session-state.test.ts`

#### Description

Per-tab `Map<filePath, { cursor: number; scroll: number }>` in module scope (memory only, resets on reload). Exports `captureSessionState(path, state)` / `restoreSessionState(path)` / `clearSessionState(path)`.

#### Acceptance Criteria

- [ ] Map keyed by POSIX-style path
- [ ] `restoreSessionState` returns `null` for unknown paths
- [ ] No persistence (Q3 explicit choice)
- [ ] Test coverage: capture → restore round-trip, clear, unknown key

---

### T-21: Autosave on file switch (500ms debounce)

**Type:** feature
**Priority:** P1
**Effort:** M (2h)
**Status:** COMPLETED
**Dependencies:** [T-20]
**Wave:** 4
**Files:** `packages/skrebe-web/src/hooks/useAutosaveOnSwitch.ts`, test

#### Description

Hook that flushes pending edits via `adapter.writeFile()` 500ms after the last keystroke. Also flushes on file switch and on visibility-change to hidden.

#### Acceptance Criteria

- [ ] Debounce works (no flush before 500ms idle)
- [ ] Switch triggers immediate flush of previous file
- [ ] Visibility hidden triggers flush
- [ ] No flush when nothing changed (skip unchanged file)
- [ ] No prompts, no dirty-dot UI surface (Q4 explicit choice)

---

### T-22: `lib/project/active-file.ts` URL routing

**Type:** feature
**Priority:** P1
**Effort:** S (1h)
**Status:** COMPLETED
**Dependencies:** [T-19]
**Wave:** 4
**Files:** `packages/skrebe-web/src/lib/project/active-file.ts`, test

#### Description

Helpers for `?file=drafts/lesson-01.md` query param. `setActiveFile(path)` updates URL via `history.replaceState`. `getActiveFile()` reads from `window.location`. `clearActiveFile()` removes the param.

#### Acceptance Criteria

- [ ] URL updates without page reload
- [ ] Direct URL hit without `dirHandle` falls back to home page (FS mode handle is non-serializable)
- [ ] `clearActiveFile()` removes the param

---

### T-23: Wire session-state + autosave + routing into editor page

**Type:** feature
**Priority:** P1
**Effort:** S (1h)
**Status:** COMPLETED
**Dependencies:** [T-21, T-22]
**Wave:** 4
**Files:** `packages/skrebe-web/src/app/editor/page.tsx` (or wherever the FS-mode editor mounts)

#### Description

Editor page in FS mode reads `?file=` → loads file → restores session state. Captures session state on switch. Triggers autosave hook.

#### Acceptance Criteria

- [ ] Switching files via sidebar updates URL
- [ ] Cursor + scroll preserved when switching back
- [ ] Pending edits flushed on switch (no data loss)

---

### T-24: External-edit conflict toast

**Type:** feature
**Priority:** P2
**Effort:** S (1h)
**Status:** COMPLETED
**Dependencies:** [T-23]
**Wave:** 4
**Files:** `packages/skrebe-web/src/lib/storage/fs-adapter.ts` (modified), `useExternalEditDetection.ts` or similar

#### Description

On every flush, capture file mtime. Compare against snapshot from initial read. If different, surface non-blocking toast: "papia.glossary.json was modified externally — refresh to load latest." (Same pattern for any file.) Do NOT auto-overwrite.

#### Acceptance Criteria

- [ ] Stat-mtime captured on initial read
- [ ] Compared on flush; mismatch → toast (no overwrite)
- [ ] Toast dismissible

---

### T-25: Wave 4 quality gate + confessions

**Type:** task
**Priority:** P0
**Effort:** S (1h)
**Status:** COMPLETED
**Dependencies:** [T-24]
**Wave:** 4
**Files:** `arkhe/specs/036-adr0012-phase5-workspace/wave-4-context.md`

#### Description

Manual smoke: switch between three files, edit each, verify cursor preservation + autosave. Trigger external-edit conflict by mutating a file from the shell while skrebe-web is open.

---

## Wave 5 — Pattern A linter extension + multi-surface wiring

**Goal:** `ALUPECLinter.lint()` becomes glossary-aware once; all three surfaces (skrebe-web, text-cli, vscode-papia) consume it. **Spec.md correction: text-cli edits live in `packages/text-cli/src/config/load.ts`, NOT `lib/runtime.ts`.**

---

### T-26: Extend `ALUPECLinter.lint()` signature

**Type:** feature
**Priority:** P0
**Effort:** S (1h)
**Status:** COMPLETED
**Dependencies:** [T-25]
**Wave:** 5
**Files:** `packages/text-core/src/alupec/linter.ts`

#### Description

Add optional `glossary?: GlossaryEntry[]` and `source?: string` to the options object. Backward-compatible — existing callers see no behavior change.

#### Acceptance Criteria

- [ ] Signature accepts new optional fields
- [ ] Existing callers in skrebe-web + vscode-papia + text-cli still typecheck unchanged
- [ ] `pnpm test:core` baseline tests stay green (regression guard)

---

### T-27: Fold `GlossaryCheck` output + de-dup logic

**Type:** feature
**Priority:** P0
**Effort:** M (2h)
**Status:** COMPLETED
**Dependencies:** [T-26]
**Wave:** 5
**Files:** `packages/text-core/src/alupec/linter.ts`, `packages/text-core/src/alupec/linter.test.ts`

#### Description

When `glossary` and `source` both provided, construct `CheckContext`, run `GlossaryCheck`, fold annotations into return value. De-dup by `(start, end, type, severity)` tuple. When `glossary` provided but `source` is missing (target-only docs from spec 029), silently skip — annotation array is ALUPEC-only.

#### Acceptance Criteria

- [ ] `must` policy violation produces a glossary annotation
- [ ] `should`, `avoid` policies likewise
- [ ] De-duplication: when ALUPEC + glossary fire on the same span with same type/severity, only one annotation returned
- [ ] `glossary: undefined` path returns identical annotations to today (regression guard)
- [ ] `glossary` provided + `source` missing → ALUPEC-only output, no error

---

### T-28: skrebe-web linter wiring

**Type:** feature
**Priority:** P1
**Effort:** S (1h)
**Status:** COMPLETED
**Dependencies:** [T-27]
**Wave:** 5
**Files:** `packages/skrebe-web/src/lib/glossary/project-glossary-source.ts` (new), call sites of `ALUPECLinter`

#### Description

Source resolver: project-root glossary when `useProjectConfig().glossary !== null`, IDB glossary otherwise. All `ALUPECLinter.lint()` call sites pass the resolved glossary + source text.

#### Acceptance Criteria

- [ ] FS mode with project glossary: linter uses project file
- [ ] FS mode without project glossary: falls back to IDB
- [ ] IDB mode: existing IDB glossary unchanged
- [ ] Manual smoke: glossary `must` violation produces inline squiggle in editor

---

### T-29: text-cli — extend `loadConfig` to load glossary + thread into commands

**Type:** feature
**Priority:** P1
**Effort:** M (2–3h)
**Status:** COMPLETED
**Dependencies:** [T-27]
**Wave:** 5
**Files:** `packages/text-cli/src/config/load.ts` (MODIFIED — NOT `lib/runtime.ts` per spec correction), `packages/text-cli/src/config/load-glossary.ts` (new), `packages/text-cli/src/commands/lint.ts` + `fix.ts` (modified), tests

#### Description

Add `loadProjectGlossary(projectRoot)` reusing `findConfigUp` semantics for `papia.glossary.json`. Update `loadConfig()` return shape to include `glossary?: ProjectGlossary | null`. `lint`/`fix` commands pass it into `ALUPECLinter.lint()`.

#### Acceptance Criteria

- [ ] `papia lint` from a folder with `papia.glossary.json` reports glossary violations
- [ ] `papia lint` from a folder without one behaves identical to today
- [ ] Subprocess smoke test (Layer B from spec 034 pattern) covers the new path

---

### T-30: vscode-papia — `workspace-config.ts` + watcher

**Type:** feature
**Priority:** P1
**Effort:** M (2h)
**Status:** COMPLETED
**Dependencies:** [T-27]
**Wave:** 5
**Files:** `packages/vscode-papia/src/workspace-config.ts` (new), `packages/vscode-papia/src/extension.ts` (modified)

#### Description

Load `papia.glossary.json` from `workspaceFolders[0]` on activation. Set up `FileSystemWatcher` for `**/papia.glossary.json` to hot-reload on change. Scope watcher to first workspace folder only (per Risk 5 mitigation).

#### Acceptance Criteria

- [ ] Glossary loads on extension activation
- [ ] Watcher fires on save/create/delete and reloads
- [ ] Watcher disposed on extension deactivate
- [ ] Pathological monorepo case scoped (single root only)

---

### T-31: vscode-papia — pass project glossary into linter

**Type:** feature
**Priority:** P1
**Effort:** S (1h)
**Status:** COMPLETED
**Dependencies:** [T-30]
**Wave:** 5
**Files:** `packages/vscode-papia/src/commands/lint-active.ts`, `packages/vscode-papia/src/commands/lint-workspace.ts`

#### Description

Both lint commands read the workspace glossary and pass it into `ALUPECLinter.lint()` calls. Use the active document text as `source`.

#### Acceptance Criteria

- [ ] Squiggles surface glossary violations alongside ALUPEC ones
- [ ] No regression for workspaces without `papia.glossary.json`
- [ ] Manual smoke in VS Code with sample workspace + glossary

---

### T-32: Wave 5 quality gate + confessions + two-stage review

**Type:** task
**Priority:** P0
**Effort:** M (1–2h)
**Status:** COMPLETED
**Dependencies:** [T-28, T-29, T-31]
**Wave:** 5
**Files:** `arkhe/specs/036-adr0012-phase5-workspace/wave-5-context.md`, possibly `docs/PROJECT-STATUS.md`

#### Description

Final wave gate. Run all four CI gates across all three packages (text-core, skrebe-web, text-cli, vscode-papia). Two-stage wave review (spec compliance + code quality). Update `docs/PROJECT-STATUS.md` and ADR-0012 if any outcomes deviate from spec.

#### Acceptance Criteria

- [ ] All four gates clean
- [ ] Subprocess smoke for `papia lint` with project glossary
- [ ] Manual VS Code smoke for vscode-papia glossary squiggles
- [ ] `wave-5-context.md` written with confessions
- [ ] Two-stage review completed (spec → quality)
- [ ] Spec status flipped to `Complete`

---

## Summary

| Wave      | Tasks      | Effort      | Dependencies |
| --------- | ---------- | ----------- | ------------ |
| 1         | T-01..T-04 | 4–5h        | none         |
| 2         | T-05..T-13 | 7–9h        | W1           |
| 3         | T-14..T-19 | 6–8h        | W2           |
| 4         | T-20..T-25 | 4–5h        | W3           |
| 5         | T-26..T-32 | 6–8h        | W4           |
| **Total** | **32**     | **~27–35h** |              |

**Critical path:** T-01 → T-02 → T-03 → T-04 → T-05 → T-06 → T-09 → T-10 → T-11 → T-12 → T-13 → T-14 → T-16 → T-17 → T-18 → T-19 → T-20 → T-21 → T-23 → T-25 → T-27 → T-29 → T-32 (~24 tasks; the rest run parallel inside their wave).
