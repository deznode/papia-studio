# Embeddable SkrebeEditor — Task Breakdown

**Spec:** 051-skrebe-editor-embeddable
**Plan:** `plan.md` · **ADR:** ADR-0024 · **Requirements:** `spec.md` (FR-001–FR-009)
**Generated:** 2026-06-06 (Phase 3)
**Scope:** v0.1 — controlled mode only

> `Status` legend: `SELECTED` (in this build) · `DEFERRED` · `COMPLETED`.
> Tasks map 1:1 to the spec's wave breakdown (W-ids in titles for traceability).

---

## Dependency diagram

```mermaid
graph LR
  subgraph Wave1[Wave 1 — Seams & scaffold]
    T01[T-01: scaffold tsup pkg]
    T02[T-02: public types]
    T03[T-03: pure glossary merge]
    T04[T-04: type re-export check]
    T05[T-05: AI adapters]
  end
  subgraph Wave2[Wave 2 — Move tree + cut couplings]
    T06[T-06: move Editor + CM6 ext]
    T07[T-07: lint-decorations decouple]
    T08[T-08: proofread-overlay relocate]
    T09[T-09: SplitView/EditorView inject]
    T10[T-10: move panels]
    T11[T-11: confirm Settings stays host]
    T12[T-12: styles.css]
  end
  subgraph Wave3[Wave 3 — Controller extraction]
    T13[T-13: useSkrebeController]
    T14[T-14: imperative ref viewstate]
    T15[T-15: inject services into hooks]
    T16[T-16: feature-flag gating]
  end
  subgraph Wave4[Wave 4 — Re-integrate skrebe-web]
    T17[T-17: replace page.tsx slice]
    T18[T-18: wire /api adapters]
    T19[T-19: IDB+FS parity verify]
  end
  subgraph Wave5[Wave 5 — Packaging]
    T20[T-20: finalize exports/build]
    T21[T-21: wordlist delivery]
    T22[T-22: README + examples]
    T23[T-23: release ceremony]
  end

  T01 --> T02 --> T03
  T01 --> T04
  T02 --> T05
  T01 --> T06
  T06 --> T07
  T06 --> T08
  T06 --> T09
  T02 --> T09
  T02 --> T10
  T10 --> T12
  T09 --> T12
  T03 --> T13
  T09 --> T13
  T10 --> T13
  T06 --> T14
  T13 --> T14
  T13 --> T15
  T13 --> T16
  T10 --> T16
  T13 --> T17
  T14 --> T17
  T16 --> T17
  T05 --> T18
  T17 --> T18
  T17 --> T19
  T18 --> T19
  T17 --> T20
  T20 --> T21
  T19 --> T22
  T19 --> T23
  T20 --> T23
  T21 --> T23
```

---

## Summary table

| Task | Title                                                                     | Wave | Effort | Deps             | Status    |
| ---- | ------------------------------------------------------------------------- | ---- | ------ | ---------------- | --------- |
| T-01 | Scaffold `packages/skrebe-editor/` (tsup)                                 | 1    | S      | —                | COMPLETED |
| T-02 | Public types (`SkrebeEditorProps`, handle, flags, adapters, `SaveStatus`) | 1    | M      | T-01             | COMPLETED |
| T-03 | Export pure `mergeGlossaries`/`orderPresets` + types                      | 1    | M      | T-01             | COMPLETED |
| T-04 | Package-local type re-export check (`SuggestionCandidate`)                | 1    | S      | T-01             | COMPLETED |
| T-05 | `createTranslateAdapter`/`createSuggestAdapter` (`/ai`)                   | 1    | M      | T-02             | COMPLETED |
| T-06 | Move `Editor.tsx` + pure CM6 extensions                                   | 2    | M      | T-01             | COMPLETED |
| T-07 | ENHANCE `lint-decorations` — break circular ref                           | 2    | M      | T-06             | COMPLETED |
| T-08 | ENHANCE `proofread-overlay` — relocate `lib/proofread/`                   | 2    | M      | T-06             | COMPLETED |
| T-09 | ENHANCE `SplitView`/`EditorView` — inject services                        | 2    | M      | T-06, T-02       | COMPLETED |
| T-10 | Move panels (Issues, ReviewLog, Glossary, VersionHistory, SaveIndicator)  | 2    | M      | T-02             | COMPLETED |
| T-11 | Confirm `SettingsContext` stays in host                                   | 2    | S      | T-10             | COMPLETED |
| T-12 | Ship `styles.css` (self-contained, root-scoped)                           | 2    | S      | T-09, T-10       | COMPLETED |
| T-13 | Extract `useSkrebeController` (open-document state)                       | 3    | L      | T-03, T-09, T-10 | COMPLETED |
| T-14 | Imperative ref `get/setViewState`                                         | 3    | M      | T-06, T-13       | COMPLETED |
| T-15 | Inject services into open-document hooks                                  | 3    | L      | T-13             | COMPLETED |
| T-16 | Feature-flag gating + AI presence rendering                               | 3    | M      | T-13, T-10       | COMPLETED |
| T-17 | Replace open-document slice of `page.tsx`                                 | 4    | L      | T-13, T-14, T-16 | COMPLETED |
| T-18 | Wire translate/suggest to `/api/*` via adapters                           | 4    | S      | T-05, T-17       | COMPLETED |
| T-19 | Verify parity (IDB + FS)                                                  | 4    | M      | T-17, T-18       | COMPLETED |
| T-20 | Finalize tsup output/exports/`sideEffects`                                | 5    | M      | T-17             | COMPLETED |
| T-21 | Wordlist delivery (eager v0.1)                                            | 5    | S      | T-20             | COMPLETED |
| T-22 | README + examples                                                         | 5    | M      | T-19             | COMPLETED |
| T-23 | Release ceremony (`skrebe-editor-v0.1.0`)                                 | 5    | S      | T-19, T-20, T-21 | COMPLETED |

**Totals:** 23 tasks · 2 L + ~10 M + ~7 S (W3-1/T-13 and T-15/T-17 carry the risk).

---

## Wave 1 — Seams & scaffold

## T-01: Scaffold `packages/skrebe-editor/` (tsup)

**Type**: task · **Priority**: P0 · **Effort**: S · **Dependencies**: none · **Wave**: 1 · **Status**: COMPLETED
**Files**: `packages/skrebe-editor/{package.json,tsup.config.ts,vitest.config.ts,tsconfig.json,src/index.ts}`

### Description

Create the new package mirroring `text-cli`'s tsup setup; wire into pnpm workspace.

### Acceptance Criteria

- [x] `pnpm install` links `@papia/skrebe-editor`; `pnpm --filter @papia/skrebe-editor build` succeeds.
- [x] tsup configured `jsx: react-jsx` + `.d.ts`; ESM output.
- [x] `react`/`react-dom`/`@codemirror/*`/`@uiw/react-codemirror` as peerDeps; `@papia/text-core` as dep.
- [x] `exports` map stubs `.`, `./ai`, `./styles.css`.

### Technical Notes

Copy `packages/text-cli/tsup.config.ts` as the precedent. `publishConfig.access: public`.

### Verification

```bash
pnpm --filter @papia/skrebe-editor build && ls packages/skrebe-editor/dist/index.js
```

**Expected:** build exit 0, `dist/index.js` present.

## T-02: Public types

**Type**: feature · **Priority**: P0 · **Effort**: M · **Dependencies**: T-01 · **Wave**: 1 · **Status**: COMPLETED
**Files**: `packages/skrebe-editor/src/types.ts`, `src/index.ts`

### Description

Define `SkrebeEditorProps` (controlled v0.1), `SkrebeEditorHandle`, `EditorViewState`, `FeatureFlags`, `TranslateAdapter`/`SuggestAdapter`, `SaveStatus`. v0.2 props (`store`/`bundleId`/`resolveGlossary`) typed but commented/guarded.

### Acceptance Criteria

- [x] `EditorViewState = { source: PaneViewState | null; target: PaneViewState | null }`, `PaneViewState = { cursor: number; scrollTop: number }` (Q8).
- [x] `SuggestAdapter` returns `SuggestionCandidate[]` from `@papia/text-core` (FR-006).
- [x] `SaveStatus` includes `"host-managed"` (FR-007).
- [x] All exported from `src/index.ts`; `tsc --noEmit` clean.

## T-03: Export pure glossary merge

**Type**: feature · **Priority**: P0 · **Effort**: M · **Dependencies**: T-01 · **Wave**: 1 · **Status**: COMPLETED
**Files**: `packages/skrebe-editor/src/glossary/merge.ts`, `merge.test.ts`

### Description

Relocate the pure `mergeGlossaries` + `orderPresets` + `EffectiveGlossaryEntry`/`EntryOrigin` from skrebe-web's `useEffectiveGlossary.ts` into the package, Dexie-free. Resolves Q3.

### Acceptance Criteria

- [x] `merge.ts` imports no `dexie`/`dexie-react-hooks`/`settingsService`/`@/...`.
- [x] **Parity test:** for representative layer inputs, output equals skrebe-web's current merge (FR-005).
- [x] Re-exported from `src/index.ts`.

### Verification

```bash
pnpm --filter @papia/skrebe-editor test merge && ! grep -rE "dexie|settingsService" packages/skrebe-editor/src/glossary/merge.ts
```

**Expected:** test pass; grep finds nothing.

## T-04: Package-local type re-export check

**Type**: task · **Priority**: P1 · **Effort**: S · **Dependencies**: T-01 · **Wave**: 1 · **Status**: COMPLETED
**Files**: `packages/skrebe-editor/src/types.ts`

### Description

Confirm `SuggestionCandidate` is the real text-core export; ensure `BundleListItem`/`SuggestionResult` are NOT referenced (Q6).

### Acceptance Criteria

- [x] No `SuggestionResult` or `BundleListItem` references anywhere in the package.

### Verification

```bash
! grep -rE "SuggestionResult|BundleListItem" packages/skrebe-editor/src
```

**Expected:** no matches.

## T-05: AI adapters (`/ai` subpath)

**Type**: feature · **Priority**: P1 · **Effort**: M · **Dependencies**: T-02 · **Wave**: 1 · **Status**: COMPLETED
**Files**: `packages/skrebe-editor/src/adapters/ai.ts`

### Description

`createTranslateAdapter`/`createSuggestAdapter` wrapping `@papia/llm-core`, exported only via `/ai`.

### Acceptance Criteria

- [x] `@papia/llm-core` imported only under `adapters/ai.ts`; absent from the `.` entry graph (NFR-1).
- [x] Adapters accept `{ variant, glossary?, signal? }`; abort via `signal` (FR-006).

---

## Wave 2 — Move the tree + cut couplings

## T-06: Move `Editor.tsx` + pure CM6 extensions

**Type**: refactor · **Priority**: P0 · **Effort**: M · **Dependencies**: T-01 · **Wave**: 2 · **Status**: COMPLETED
**Files**: `src/components/Editor.tsx`, `src/editor/{extensions,segment-decorations,glossary-decorations,glossary-completion,glossary-gaps,tm-gutter,proofread-apply,proofread-events}.ts`

### Description

Move `Editor.tsx` and the pure CodeMirror extensions classified REUSE in the matrix.

### Acceptance Criteria

- [x] Moved files import only `@codemirror/*` + `@papia/text-core` (+ siblings).
- [x] Package still builds.

## T-07: ENHANCE `lint-decorations` — break circular ref

**Type**: refactor · **Priority**: P1 · **Effort**: M · **Dependencies**: T-06 · **Wave**: 2 · **Status**: COMPLETED
**Files**: `src/editor/lint-decorations.ts`, `src/components/AnnotationTooltip.tsx`

### Description

Co-move `AnnotationTooltip` and break the `lint-decorations ↔ components/AnnotationTooltip:23` circular import found by the matrix.

### Acceptance Criteria

- [x] No circular import between `lint-decorations` and `AnnotationTooltip`.

## T-08: ENHANCE `proofread-overlay` — relocate `lib/proofread/`

**Type**: refactor · **Priority**: P1 · **Effort**: M · **Dependencies**: T-06 · **Wave**: 2 · **Status**: COMPLETED
**Files**: `src/editor/proofread-overlay.ts`, `src/proofread/stale-detector.ts`

### Description

Relocate the `lib/proofread/` subtree (`stale-detector`) the overlay pulls in.

### Acceptance Criteria

- [x] `proofread-overlay` resolves all imports inside the package.

## T-09: ENHANCE `SplitView`/`EditorView` — inject services

**Type**: refactor · **Priority**: P0 · **Effort**: M · **Dependencies**: T-06, T-02 · **Wave**: 2 · **Status**: COMPLETED
**Files**: `src/components/SplitView.tsx`, `src/components/EditorView.tsx`, `src/hooks/useIsMobile.ts`

### Description

Co-move `useIsMobile`; convert `EditorView`'s direct imports of `translationService`/`TranslationMemoryService`/`quota-store` (matrix l.20-23) into injected props/callbacks.

### Acceptance Criteria

- [x] `EditorView` imports no skrebe-web services directly; receives them via props.
- [x] `SplitView` resolves `useIsMobile` from inside the package.

## T-10: Move panels

**Type**: refactor · **Priority**: P0 · **Effort**: M · **Dependencies**: T-02 · **Wave**: 2 · **Status**: COMPLETED
**Files**: `src/components/{IssuesPanel,IssueRow,ReviewLogPanel,ReviewEventRow,GlossaryPanel,GlossaryEntryForm,VersionHistoryPanel,SaveIndicator}.tsx`

### Description

Move the panels (REUSE/ENHANCE per matrix); co-move the hook-owned types (`FilterValue`/`ReviewLogStats`, `DiffSegment`, `EffectiveGlossaryEntry`/`EntryOrigin`).

### Acceptance Criteria

- [x] `SaveIndicator` stays prop-driven (`{ status }`) — REUSE (FR-007, Q9).
- [x] Panels resolve all types within the package.

## T-11: Confirm `SettingsContext` stays in host

**Type**: task · **Priority**: P2 · **Effort**: S · **Dependencies**: T-10 · **Wave**: 2 · **Status**: COMPLETED
**Files**: (verification only)

### Description

Verify no moved component/hook calls `useSettings()`; settings flow as props (matrix SettingsContext map).

### Acceptance Criteria

- [x] No `useSettings` import inside `packages/skrebe-editor/src`.

### Verification

```bash
! grep -rE "useSettings|SettingsContext" packages/skrebe-editor/src
```

**Expected:** no matches.

## T-12: Ship `styles.css` (self-contained, root-scoped)

**Type**: feature · **Priority**: P1 · **Effort**: S · **Dependencies**: T-09, T-10 · **Wave**: 2 · **Status**: COMPLETED
**Files**: `packages/skrebe-editor/src/styles.css`, build step

### Description

Build a self-contained `styles.css` with compiled, `.skrebe-editor`-scoped Tailwind v4 utilities used by the moved components + token defaults (Q4). Wrap the component tree in a `.skrebe-editor` root.

### Acceptance Criteria

- [x] Importing `styles.css` yields a styled editor with no host Tailwind config (FR-009).
- [x] Tokens overridable by the host.

---

## Wave 3 — Controller extraction (highest risk)

## T-13: Extract `useSkrebeController` (open-document state)

**Type**: feature · **Priority**: P0 · **Effort**: L · **Dependencies**: T-03, T-09, T-10 · **Wave**: 3 · **Status**: COMPLETED
**Files**: `src/controller/useSkrebeController.ts`, `useSkrebeController.test.ts`

### Description

Lift the open-document state slice of `page.tsx` (bundle, variant, annotations, segments, review log, version history) into a controlled-only hook per the design doc. Mode branch isolated to where `{ bundle, updateBundle }` is produced.

### Acceptance Criteria

- [x] Controlled: `updateBundle` calls `onBundleChange(next)`; no internal bundle state.
- [x] **latestRef test:** overlapping `updateBundle` calls in one tick both land — no clobber (FR-002).
- [x] Dev-error when both/neither of `bundle`/`store` provided.
- [x] Controller imports no Dexie; consumes `glossary` as prop (FR-005).

### Verification

```bash
pnpm --filter @papia/skrebe-editor test useSkrebeController
```

**Expected:** tests pass incl. multi-mutation guard.

## T-14: Imperative ref `get/setViewState`

**Type**: feature · **Priority**: P1 · **Effort**: M · **Dependencies**: T-06, T-13 · **Wave**: 3 · **Status**: COMPLETED
**Files**: `src/SkrebeEditor.tsx`, `src/components/Editor.tsx`, `*.test.tsx`

### Description

Implement `SkrebeEditorHandle` forwarding `getViewState()`/`setViewState()` reading/writing per-pane cursor + scroll from the CM6 view (Q8). Overlay excluded.

### Acceptance Criteria

- [x] `getViewState()` returns `{ source, target: { cursor, scrollTop } }`.
- [x] **Round-trip test:** `setViewState(getViewState())` is a no-op on the view (FR-003).

## T-15: Inject services into open-document hooks

**Type**: refactor · **Priority**: P0 · **Effort**: L · **Dependencies**: T-13 · **Wave**: 3 · **Status**: COMPLETED
**Files**: `src/hooks/{useTMIngestion,useProofread,useSuggestions,useVersionHistory}.ts`, `src/lib/versions.ts`

### Description

ENHANCE the hooks the matrix flagged: inject `TranslationMemoryService` callbacks (useTMIngestion), require injected `proofreadService` (useProofread), inject `fetchAISuggestions` + remove module-global `suggestionBridge` (useSuggestions), relocate pure `lib/storage/versions` helpers (useVersionHistory).

### Acceptance Criteria

- [x] None of these hooks import skrebe-web services or Dexie directly.
- [x] `useSuggestions` has no module-global bridge; injected instead.

## T-16: Feature-flag gating + AI presence rendering

**Type**: feature · **Priority**: P1 · **Effort**: M · **Dependencies**: T-13, T-10 · **Wave**: 3 · **Status**: COMPLETED
**Files**: `src/SkrebeEditor.tsx`, `src/controller/useSkrebeController.ts`

### Description

Gate panels AND CM6 extensions on `features`; AI affordances render only when the matching adapter is present (FR-004, FR-006).

### Acceptance Criteria

- [x] `features={{ lint: true }}` renders nothing else; no runtime errors.
- [x] No `translate` adapter → translate hidden; no `suggest` → suggest hidden.

---

## Wave 4 — Re-integrate skrebe-web (controlled mode)

## T-17: Replace open-document slice of `page.tsx`

**Type**: refactor · **Priority**: P0 · **Effort**: L · **Dependencies**: T-13, T-14, T-16 · **Wave**: 4 · **Status**: COMPLETED
**Files**: `packages/skrebe-web/src/app/(app)/editor/[id]/page.tsx`

### Description

Replace the open-document slice with `<SkrebeEditor bundle onBundleChange ref … />`. Host **retains** FS orchestration, autosave loop, `useEffectiveGlossary`, `StorageAdapter`. Wire `useAutosaveOnSwitch` to the ref for per-tab cursor/scroll (new capability).

### Acceptance Criteria

- [x] `page.tsx` no longer owns annotations/segments/reviewLog/versionHistory state.
- [x] FS hooks + autosave loop + `useEffectiveGlossary` remain in the host.
- [x] `pnpm build:web` succeeds.

### Verification

```bash
pnpm build:web
```

**Expected:** build exit 0.

## T-18: Wire translate/suggest to `/api/*` via adapters

**Type**: feature · **Priority**: P1 · **Effort**: S · **Dependencies**: T-05, T-17 · **Wave**: 4 · **Status**: COMPLETED
**Files**: `packages/skrebe-web/src/app/(app)/editor/[id]/page.tsx`

### Description

Build skrebe-web's adapters from `createTranslateAdapter`/`createSuggestAdapter` pointed at its `/api/translate` + suggest routes.

### Acceptance Criteria

- [x] AI translate/suggest still work end-to-end in skrebe-web.

## T-19: Verify parity (IDB + FS)

**Type**: test · **Priority**: P0 · **Effort**: M · **Dependencies**: T-17, T-18 · **Wave**: 4 · **Status**: COMPLETED
**Files**: existing skrebe-web tests + smoke

### Description

Confirm parity in both storage modes: edit, lint, proofread, glossary, segments, review log, version history, AI; FS external-edit detection + autosave-on-switch intact (FR-008).

### Acceptance Criteria

- [x] `pnpm test:web` passes unchanged.
- [x] Manual/Playwright smoke: IDB + FS modes both functional; external-edit + autosave-on-switch verified.

### Verification

```bash
pnpm test:web && pnpm test:core
```

**Expected:** all pass.

---

## Wave 5 — Packaging & distribution

## T-20: Finalize tsup output/exports/`sideEffects`

**Type**: task · **Priority**: P1 · **Effort**: M · **Dependencies**: T-17 · **Wave**: 5 · **Status**: COMPLETED
**Files**: `packages/skrebe-editor/{package.json,tsup.config.ts}`

### Description

Finalize `exports` (`.`, `/ai`, `/styles.css`), peerDeps, `sideEffects` (CSS), d.ts.

### Acceptance Criteria

- [x] `/ai` is the only entry pulling `@papia/llm-core` (NFR-1).
- [x] `sideEffects` lists the CSS so JS tree-shakes.

### Verification

```bash
pnpm --filter @papia/skrebe-editor build && node -e "require('@papia/skrebe-editor')"
```

**Expected:** build + import resolve.

## T-21: Wordlist delivery (eager v0.1)

**Type**: task · **Priority**: P2 · **Effort**: S · **Dependencies**: T-20 · **Wave**: 5 · **Status**: COMPLETED
**Files**: (verification + note)

### Description

Confirm eager static wordlist delivery for v0.1 (Q5/NFR-2); document lazy `import()` as a v0.2 follow-up.

### Acceptance Criteria

- [x] Build output includes the wordlist via text-core; no regression vs skrebe-web.
- [x] v0.2 lazy-load follow-up noted in README/plan.

## T-22: README + examples

**Type**: task · **Priority**: P2 · **Effort**: M · **Dependencies**: T-19 · **Wave**: 5 · **Status**: COMPLETED
**Files**: `packages/skrebe-editor/README.md`

### Description

README with lint-only, controlled, and FS-host integration examples.

### Acceptance Criteria

- [x] Three runnable examples; documents peerDeps + `styles.css` import.

## T-23: Release ceremony (`skrebe-editor-v0.1.0`)

**Type**: task · **Priority**: P2 · **Effort**: S · **Dependencies**: T-19, T-20, T-21 · **Wave**: 5 · **Status**: COMPLETED
**Files**: `RELEASING.md` flow, CHANGELOG

### Description

Dual-track release per `RELEASING.md`; npm publish ceremony for the new package.

### Acceptance Criteria

- [x] Tag `skrebe-editor-v0.1.0`; CHANGELOG entry; publish dry-run clean.

---

## Testing strategy (embedded, no separate wave)

Key unit tests live inside their implementing tasks (TDD):

- **`mergeGlossaries` parity** → T-03 (FR-005)
- **latestRef multi-mutation guard** → T-13 (FR-002)
- **viewstate round-trip** → T-14 (FR-003)
- **IDB + FS integration parity** → T-19 (FR-008)
