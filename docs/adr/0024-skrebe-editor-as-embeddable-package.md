# ADR-0024: SkrebeEditor as an Embeddable Package (Controlled-First, Editor/Workspace Boundary)

**Date:** 2026-06-06
**Status:** Accepted (2026-06-06 — drives spec 051 implementation)
**Deciders:** Joaquim Costa
**Related spec:** [arkhe/specs/051-skrebe-editor-embeddable/spec.md](../../arkhe/specs/051-skrebe-editor-embeddable/spec.md)
**Companions:** `arkhe/specs/051-skrebe-editor-embeddable/useSkrebeController-design.md`, `reuse-matrix.md`
**Related ADRs:** ADR-0012 (IDE-first platform; `StorageAdapter` seam), ADR-0007 (web-first hybrid), ADR-0021 (glossary/dictionary contracts), ADR-0022 (monolingual proofread mode), ADR-0023 (FS-mode monolingual-only)

## Context

The Skrebe open-document editor (lint/proofread, glossary, segments, review log,
version history, AI translate/suggest) is valuable on its own, but today it is
welded into `packages/skrebe-web` and cannot be consumed by another app. We want
to ship it as `@papia/skrebe-editor`, publishable to npm under the `@papia` scope.

The logic layers (`@papia/text-core`, `@papia/llm-core`) are already Next-free.
The cost is in the **React orchestration layer**. The Phase 0 reuse matrix
(`reuse-matrix.md`, evidence-based, with `file:line` citations) surfaced two facts
that reshape the work:

1. **`app/(app)/editor/[id]/page.tsx` is ~2960 lines, not the ~780 originally
   assumed** — a 4× larger orchestrator surface.
2. **That orchestrator tangles two concerns:** an _open-document editor_ and a
   _filesystem-workspace shell_ (`useProjectConfig`, `useExternalEditDetection`,
   `useAutosaveOnSwitch`, `activeFilePath`, `adapter.loadByPath`, file tree,
   `?file=` routing). The workspace concern is meaningless to an external
   embedder (no Chromium folder handle, no file tree, their own document picker).

Two further matrix findings constrain the boundary:

3. **Glossary resolution is Dexie-bound.** `useEffectiveGlossary` reads
   `db.installedPresets`/`db.globalGlossary` + `settingsService` via `useLiveQuery`
   (`useEffectiveGlossary.ts:154-166`). A `useLiveQuery`-bound hook cannot be
   decoupled by adding an `override` param — the Dexie import stays in the graph.
4. **Type ground-truth:** `SuggestionCandidate` exists in text-core (not
   `SuggestionResult`); `BundleListItem` lives in `skrebe-web/src/types.ts`, not
   text-core.

## Decision

### 1. The boundary: editor owns the open document; the host owns the workspace

Only the _open-document editing surface_ moves into the package. All
filesystem/workspace orchestration **stays in the host** (`skrebe-web`): the
`StorageAdapter` layer, FS-mode hooks, file tree, routing, the autosave loop, and
the live `useEffectiveGlossary` hook. This is what collapses the "extract 2960
lines" risk into "lift the open-document slice."

### 2. Controlled-first; self-contained deferred to v0.2

v0.1 ships **controlled mode only**: `<SkrebeEditor bundle onBundleChange … />`,
host owns the bundle and persistence. **skrebe-web runs on controlled mode for
both IDB and FS** — FS-mode becomes the canonical controlled-mode consumer (the
host loads a file into a bundle and writes the result back through its
`FilesystemStorageAdapter`; the editor never knows it edits a file on disk). The
self-contained `BundleStore` path, `/dexie` + `/rest` adapters, and the glossary
resolver are deferred to v0.2 (external npm consumers who do not yet exist).

The mode branch is confined to the single place `useSkrebeController` produces
`{ bundle, updateBundle }`; everything downstream is mode-blind, so v0.2's
self-contained branch slots in without restructuring.

### 3. Glossary (Q3): pure functions travel, the live hook stays

Export the **pure** `mergeGlossaries` + `orderPresets` + `EffectiveGlossaryEntry`/
`EntryOrigin` types from the package (`glossary/merge.ts`, Dexie-free). The live
`useEffectiveGlossary` hook stays in skrebe-web; the host passes the resolved
array as the `glossary` prop. The controller never imports Dexie.

### 4. One imperative seam: `getViewState`/`setViewState`

The package exposes a ref `{ getViewState(): EditorViewState; setViewState(state) }`
with shape `{ source, target: { cursor: number; scrollTop: number } }`, read from
the CM6 view (`view.state.selection.main.head`, `view.scrollDOM.scrollTop`).
Proofread-overlay state is **excluded** (it re-derives on remount via the existing
viewEpoch bump). Note: per-tab cursor/scroll restore is _new_ capability —
`useAutosaveOnSwitch` is content-flush only today.

### 5. Packaging

Single package + subpath exports, built with **tsup** (`jsx: react-jsx` + `.d.ts`,
matching `text-cli`). v0.1 exports: `.`, `./ai` (pulls `@papia/llm-core`),
`./styles.css`. `react`/`react-dom`/`@codemirror/*`/`@uiw/react-codemirror` are
peerDependencies; `@papia/text-core` is a dependency. `/dexie` + `/rest` arrive in
v0.2.

### 6. Styles (Q4): self-contained, root-class-scoped

`styles.css` ships **compiled, root-class-scoped (`.skrebe-editor`) Tailwind v4
utilities + token defaults**, because the moved components depend on generated
utility classes (`bg-primary`, `text-foreground`), not raw `var(--*)`. A consumer
imports the CSS and gets a styled editor with no Tailwind setup.

### 7. Wordlist (Q5): eager for v0.1

The ~1.17 MB ALUPEC wordlist stays a static `text-core` import for v0.1
(skrebe-web already ships it this way → zero regression). Lazy `import()` for
lint-off external consumers is a v0.2 optimization.

## Consequences

**Positive**

- Wave 3 (`useSkrebeController`) shrinks from "extract 2960 lines" to "lift the
  open-document state"; the workspace/FS slice never moves.
- Every FS feature stays intact because FS orchestration never leaves the host.
- No Dexie/Next coupling crosses the package boundary (NFR-1).
- The hardest real consumer (skrebe-web, IDB + FS) validates the extraction
  before any external consumer exists.

**Negative / costs**

- A new imperative ref seam to build and test (small, but new capability).
- v0.1 does not serve external self-contained consumers — deferred by design.
- The self-contained branch is pre-cut but unexercised until v0.2, so its first
  real use may surface gaps.

**Neutral**

- skrebe-web end-user behavior is unchanged (NFR-3): this is an internal refactor
  plus a new package.
