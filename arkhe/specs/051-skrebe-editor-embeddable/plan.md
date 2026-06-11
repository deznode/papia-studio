# Embeddable SkrebeEditor — Implementation Plan

**Spec:** 051-skrebe-editor-embeddable
**Status:** Architecture approved (Phase 2)
**Created:** 2026-06-05 · **Architecture locked:** 2026-06-06
**ADR:** [ADR-0024](../../../docs/adr/0024-skrebe-editor-as-embeddable-package.md)
**Companions:** `spec.md` (requirements FR-001–FR-009 + NFRs), `useSkrebeController-design.md` (rev. 2), `reuse-matrix.md` (Phase 0)

---

## Selected approach

**Controlled-first extraction with an editor/workspace boundary** (per ADR-0024).

Extract only Skrebe's _open-document editing surface_ into `@papia/skrebe-editor`,
publishable to npm. The host (`skrebe-web`) keeps the entire filesystem/workspace
shell and consumes the editor in **controlled mode** for both IDB and FS. v0.1 is
controlled-only; self-contained mode + storage adapters + glossary resolver are
deferred to v0.2.

### Why this approach (vs. alternatives considered in Phase 0)

| Alternative                                                     | Rejected because                                                                                                                                                                                     |
| --------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Move the whole `page.tsx` (incl. FS workspace) into the package | The matrix found `page.tsx` is ~2960 lines tangling editor + workspace; folding FS in drags `FileTree`, `ProjectPanel`, external-edit detection, routing into a single-document editor. 4× the risk. |
| Self-contained mode first (`BundleStore`)                       | Serves external consumers who don't exist yet; defers proving the extraction against the real hardest consumer (skrebe-web).                                                                         |
| Glossary `override` param on `useEffectiveGlossary`             | A `useLiveQuery`-bound hook can't tree-shake Dexie out of a backend-agnostic package. Pure-fns-travel decouples cleanly instead.                                                                     |

---

## Technical architecture

### Module boundary

```
@papia/skrebe-editor  (NEW package — open document only)
├─ SkrebeEditor.tsx          # top-level component + imperative ref + controlled wiring
├─ controller/useSkrebeController.ts   # open-document state; mode branch isolated to { bundle, updateBundle }
├─ components/               # Editor, SplitView, EditorView, panels (moved per matrix)
├─ editor/                   # CM6 extension layer (moved)
├─ hooks/                    # open-document hooks (services injected, not imported)
├─ glossary/merge.ts         # PURE mergeGlossaries + orderPresets + types (Dexie-free)
├─ adapters/ai.ts            # createTranslateAdapter / createSuggestAdapter (/ai subpath)
└─ styles.css                # compiled, .skrebe-editor-scoped Tailwind v4 utils + token defaults

skrebe-web  (HOST — keeps the workspace)
├─ editor/[id]/page.tsx      # SHRINKS: renders <SkrebeEditor>, retains workspace orchestration
├─ StorageAdapter layer, FS hooks, file tree, routing, autosave loop
├─ useEffectiveGlossary (Dexie-bound) → passes resolved glossary as prop
└─ /api/* routes → wired into createTranslate/SuggestAdapter
```

### Data flow (controlled mode, v0.1)

```
host bundle state ──prop bundle──▶ useSkrebeController ──▶ panels/editor (mode-blind)
        ▲                                  │
        └──── onBundleChange(next) ◀── updateBundle (latestRef: latest-wins per tick)
host useEffectiveGlossary ──prop glossary──▶ controller (no Dexie in package)
host autosave loop ──prop saveStatus──▶ SaveIndicator (prop-driven)
host useAutosaveOnSwitch ──ref getViewState/setViewState──▶ EditorView (cursor+scroll)
host /api/* ──adapters.translate/suggest──▶ AI affordances (presence-driven)
```

### Resolved design decisions (Phase 2)

| #   | Decision                                                                                               |
| --- | ------------------------------------------------------------------------------------------------------ |
| Q3  | Pure glossary merge fns exported; live `useEffectiveGlossary` stays in host                            |
| Q4  | Self-contained `styles.css`: compiled, root-class-scoped (`.skrebe-editor`) utilities + token defaults |
| Q5  | Eager/static wordlist for v0.1; lazy `import()` deferred to v0.2                                       |
| Q6  | Use `SuggestionCandidate` (not `SuggestionResult`); `BundleListItem` dropped from v0.1                 |
| Q8  | `EditorViewState = { source, target: { cursor: number; scrollTop: number } }`; overlay excluded        |
| Q9  | `SaveIndicator` REUSE (already prop-driven)                                                            |

---

## Implementation phases (waves)

The full wave breakdown with per-task effort lives in `spec.md` § "Wave breakdown — v0.1".
Summary of the build sequence and dependencies:

| Wave | Goal                                                                                                         | Depends on | Risk                               |
| ---- | ------------------------------------------------------------------------------------------------------------ | ---------- | ---------------------------------- |
| W1   | Seams & scaffold (tsup package, types, pure glossary merge, AI adapters)                                     | —          | Low (parallel-safe)                |
| W2   | Move the component tree + cut couplings (inject services, co-move types, ship `styles.css`)                  | W1         | Medium (mechanical moves)          |
| W3   | `useSkrebeController` extraction (open-document state, latestRef guard, imperative ref, feature-flag gating) | W2         | **High** — carries the two L tasks |
| W4   | Re-integrate skrebe-web on controlled mode (IDB + FS parity)                                                 | W3         | **High** — host slice replacement  |
| W5   | Packaging & distribution (exports, wordlist delivery, README, release)                                       | W4         | Low                                |

**Critical path:** W1 → W2 → W3 → W4. W3 (`useSkrebeController` + ref) and W4
(host re-integration) carry the risk; W1/W2/W5 are mechanical given the matrix.

---

## Risks & mitigations

| Risk                                                                                | Mitigation                                                                                             |
| ----------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| Multi-mutation clobber in controlled mode (AI translate + review event in one tick) | `latestRef` latest-wins in `updateBundle`; unit test firing overlapping `updateBundle` calls (FR-002). |
| FS parity regression (external-edit detection, autosave-on-switch)                  | FS orchestration never moves; W4-3 verifies both IDB + FS with existing tests + smoke (FR-008).        |
| CSS drop-in failure (components need Tailwind utilities)                            | Ship compiled, root-class-scoped `styles.css` (Q4); verify a bare consumer renders styled (FR-009).    |
| Hidden Dexie/Next coupling leaking into the package                                 | NFR-1 build-graph inspection; pure `merge.ts` import-lint; controller imports no Dexie.                |
| ALUPEC validation drift on linter move                                              | text-core is a dependency, not forked; existing text-core tests guard output (NFR-5).                  |
| React 19 strict-mode double effects                                                 | Controller is near-pure derivation in v0.1 (no load effect/autosave timer); NFR-4.                     |

---

## Out of scope (v0.2)

Self-contained `BundleStore` path, `/dexie` + `/rest` adapters, glossary resolver
injection, `list()`/`remove()` + `BundleListItem`, lazy wordlist `import()`.
