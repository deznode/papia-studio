# Verification Report: 051-skrebe-editor-embeddable

**Generated:** 2026-06-06
**Mode:** VERIFY_ARCH + VERIFY_IMPL
**Spec Path:** `arkhe/specs/051-skrebe-editor-embeddable/`
**Method:** Fresh evidence (build + 2,376 tests + build-graph inspection + source grep). Task checkboxes were **not** trusted; every gate re-run.

---

## Summary

| Dimension                   | Score   | Status   |
| --------------------------- | ------- | -------- |
| Architecture Alignment      | 88%     | PASS     |
| Implementation Completeness | 92%     | PASS     |
| **Overall Confidence**      | **90%** | **PASS** |

**Status Legend:** PASS (≥85%) · REVIEW (65–84%) · FAIL (<65%)

**Headline:** v0.1 is complete and green. One deliberate, **documented** architecture deviation (host integrates via the `useSkrebeController` **hook**, not the `<SkrebeEditor>` **component**) carries two follow-up items worth a human read before v0.2. No correctness, completeness, or ALUPEC regressions.

---

## Architecture Alignment

`plan.md` describes the package boundary, file layout, dependency posture, and controlled-mode data flow. No `api-contract.md` exists — the contract is the TypeScript `SkrebeEditorProps`/`SkrebeEditorHandle` interface in `spec.md` (verified against `src/types.ts`).

### Key Files

| File                                      | Expected (plan.md)                               | Found                                                                              | Status |
| ----------------------------------------- | ------------------------------------------------ | ---------------------------------------------------------------------------------- | ------ |
| `packages/skrebe-editor/SkrebeEditor.tsx` | top-level component + ref + controlled wiring    | `src/SkrebeEditor.tsx`                                                             | OK     |
| `controller/useSkrebeController.ts`       | open-document state, latestRef guard             | `src/controller/useSkrebeController.ts`                                            | OK     |
| `components/`                             | Editor, SplitView, EditorView, panels            | all present (24 files)                                                             | OK     |
| `editor/`                                 | CM6 extension layer                              | extensions, _-decorations, glossary-_, tm-gutter, proofread-\*                     | OK     |
| `hooks/`                                  | open-document hooks (services injected)          | useAnnotations/Segments/ReviewLog/VersionHistory/Proofread/Suggestions/TMIngestion | OK     |
| `glossary/merge.ts`                       | PURE mergeGlossaries + orderPresets (Dexie-free) | present, Dexie-free                                                                | OK     |
| `adapters/ai.ts`                          | createTranslate/SuggestAdapter (`/ai`)           | present                                                                            | OK     |
| `styles.css`                              | root-class-scoped compiled CSS                   | `src/styles.css` → `dist/styles.css` (38 KB)                                       | OK     |

All planned files exist. **95% confidence.**

### Component Structure

| Component group     | Expected location                     | Found                                            | Status                    |
| ------------------- | ------------------------------------- | ------------------------------------------------ | ------------------------- |
| Package editor tree | `@papia/skrebe-editor/src/components` | present + unit-tested                            | OK                        |
| Host render surface | host consumes `<SkrebeEditor>`        | host renders **its own** `@/components/*` copies | **DEVIATED (documented)** |

The package tree is correctly assembled. **But skrebe-web still renders its own `EditorView`/`SplitView`/`IssuesPanel`/`GlossaryPanel`/`ReviewLogPanel`/`VersionHistoryPanel`** (`page.tsx:2416+`), adopting only the `useSkrebeController` hook. See Data Flow + flagged item #1.

### Interface Contract Accuracy (TS interface in lieu of api-contract.md)

| Contract symbol                                                                                                       | spec.md  | Implementation (`src/types.ts`)                       | Status |
| --------------------------------------------------------------------------------------------------------------------- | -------- | ----------------------------------------------------- | ------ |
| `SkrebeEditorProps` (controlled: bundle, onBundleChange, variant, glossary, saveStatus, adapters, features, readOnly) | defined  | present                                               | MATCH  |
| `SkrebeEditorHandle.get/setViewState`                                                                                 | defined  | present + round-trip tested                           | MATCH  |
| `EditorViewState = { source, target: { cursor, scrollTop } }` (Q8)                                                    | pinned   | `PaneViewState` shape matches                         | MATCH  |
| `SaveStatus` incl. `"host-managed"`                                                                                   | defined  | present                                               | MATCH  |
| `SuggestionCandidate[]` (not `SuggestionResult`)                                                                      | required | used; no `SuggestionResult`/`BundleListItem` anywhere | MATCH  |
| `TranslateAdapter`/`SuggestAdapter` `{ variant, glossary?, signal? }`                                                 | defined  | present, signal-abortable                             | MATCH  |

**90% confidence.**

### Pattern Consistency

| Pattern            | Expected                                                                | Found                                     | Status     |
| ------------------ | ----------------------------------------------------------------------- | ----------------------------------------- | ---------- |
| Build tooling      | tsup (text-cli precedent)                                               | `tsup.config.ts`, `jsx: react-jsx` + d.ts | CONSISTENT |
| Dependency posture | react/react-dom/CodeMirror peer; text-core dep; llm-core via `/ai` only | matches `package.json` exactly            | CONSISTENT |
| Exports map        | `.`, `./ai`, `./styles.css` (no `/dexie`,`/rest`)                       | exact                                     | CONSISTENT |

### Data Flow

| Flow step                                        | Expected (plan.md)                | Actual                                                                 | Status                    |
| ------------------------------------------------ | --------------------------------- | ---------------------------------------------------------------------- | ------------------------- |
| bundle prop → controller → onBundleChange        | controlled, latestRef latest-wins | `useSkrebeController({ bundle, onBundleChange })`, latestRef tested    | CORRECT                   |
| host `useEffectiveGlossary` → prop glossary      | Dexie stays in host               | host passes `linterGlossary`; package Dexie-free                       | CORRECT                   |
| host autosave → `saveStatus` prop                | host owns loop                    | host retains loop; SaveIndicator prop-driven                           | CORRECT                   |
| `<SkrebeEditor>` renders panels/editor           | **component is host render path** | host renders **own** components; uses controller hook only             | **DEVIATED (documented)** |
| host `/api/*` → `createTranslate/SuggestAdapter` | adapters drive AI                 | host keeps direct `/api` wiring; **factory adapters not in live path** | **DEVIATED (documented)** |

**Architecture score: 88% — PASS.** Structural plan fully realized; the two deviations are deliberate, recorded in `wave-4-context.md` (lines 18–22, 100–118), and isolated to host _consumption_ mechanism — not the package contract.

---

## Implementation Completeness

### Requirements Coverage

| ID     | Requirement                                                            | Code Evidence                                                                                                    | Test Evidence                                                             | Status                                                                      |
| ------ | ---------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| FR-001 | Package scaffold & build (tsup, peerDeps, exports, llm-core via `/ai`) | `package.json`, `tsup.config.ts`; `pnpm build` exit 0; `dist/{index,adapters/ai}.js`, `index.d.ts`, `styles.css` | build green                                                               | COVERED                                                                     |
| FR-002 | Controlled editing + latestRef + dev-error + readOnly                  | `controller/useSkrebeController.ts`                                                                              | `useSkrebeController.test.tsx:83,119` (latestRef), `:176,188` (dev-error) | COVERED                                                                     |
| FR-003 | Imperative view-state handle (lossless round-trip)                     | `controller/view-state.ts`, `SkrebeEditor.tsx`                                                                   | `view-state.test.ts:92–93` (no-op round-trip)                             | COVERED                                                                     |
| FR-004 | Feature-flag gating (panels + extensions)                              | `SkrebeEditor.tsx:264,274,287,289,311,323,333`                                                                   | `SkrebeEditor.test.tsx:59` (AI presence)                                  | COVERED                                                                     |
| FR-005 | Pure glossary-merge export (Dexie-free, parity)                        | `glossary/merge.ts` (only `@papia/text-core` type import)                                                        | `merge.test.ts` (24 cases: layer order, precedence, \_origin)             | COVERED                                                                     |
| FR-006 | AI adapters presence-driven, signal-abortable                          | `adapters/ai.ts`                                                                                                 | `ai.test.ts:67,79,112` (abort/reject/glossary)                            | COVERED                                                                     |
| FR-007 | Host-owned autosave; SaveIndicator prop-driven                         | `components/SaveIndicator.tsx`; no autosave timer in package                                                     | covered by package + host suites                                          | COVERED                                                                     |
| FR-008 | skrebe-web re-integration parity (IDB + FS)                            | host `page.tsx` `useSkrebeController` integration                                                                | `test:web` 1377/1377 pass                                                 | **COVERED** (mechanism deviates; FS automated coverage light — see flag #2) |
| FR-009 | Styles delivery (root-scoped, overridable)                             | `src/styles.css` → `dist/styles.css`; `.skrebe-editor` scope present                                             | build artifact (no bare-consumer render test)                             | COVERED                                                                     |

**NFRs:** NFR-1 (root entry backend-free) — **PASS, strongest evidence:** `dist/index.js` grep returns **zero** `llm-core`/`dexie`/`next`; `dist/adapters/ai.js` has llm-core; text-core externalized. NFR-2 (eager wordlist via text-core) COVERED. NFR-3 (backward compat) COVERED — host tests unchanged & green. NFR-4 (React 19 strict) COVERED by design (near-pure controller, no persistence effect). NFR-5 (ALUPEC correctness) **PASS** — text-core 936/936.

### Placeholder Code

No `TODO`/`FIXME`/`XXX`/`HACK`/`Not implemented`/`@ts-ignore` in `packages/skrebe-editor/src` (excluding tests). **No placeholder code detected.**

### Test Results

| Test Suite                   | Total    | Passed   | Failed | Skipped |
| ---------------------------- | -------- | -------- | ------ | ------- |
| `@papia/skrebe-editor`       | 63       | 63       | 0      | 0       |
| `@papia/text-core` (NFR-5)   | 936      | 936      | 0      | 0       |
| `@papia/skrebe-web` (FR-008) | 1377     | 1377     | 0      | 0       |
| **Total**                    | **2376** | **2376** | **0**  | **0**   |

### RULE ZERO Compliance

- [x] Files modified: full package + host integration present; matches plan layout (yes)
- [x] No placeholder code: PASS
- [x] Tests passing: 2376/2376
- [x] Phase-4 / wave deviations addressed: orphan host hooks (W4-deferred) **deleted in W5** (commit `c2f7798`, "orphan cleanup"); component duplication + adapter wiring remain as documented v0.2 follow-ups

**Implementation score: 92% — PASS.**

---

## Items Requiring Manual Review

| #   | Item                                                                                      | Reason                                                                                                                                                                                                                                                                                          | Confidence | Suggested Action                                                                                                                                                                                                                                        |
| --- | ----------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Host uses `useSkrebeController` hook + **its own component copies**, not `<SkrebeEditor>` | Deliberate Option-A pivot (`wave-4-context.md:18–22`). Consequence: flagship `<SkrebeEditor>` component is verified **only by package unit tests**, not dogfooded by the real app; `EditorView`/`SplitView`/panels are **duplicated & diverging** (host `EditorView` 355 lines vs package 368). | 80%        | Before v0.2, execute the documented follow-up: point host components at the package's type exports, then replace the host render slice with `<SkrebeEditor>` (or formally accept the hook-level seam in the ADR and delete the package component tree). |
| 2   | T-18 AI factory adapters not in host live path; FS-mode parity rests on manual smoke      | `createTranslate/SuggestAdapter` are built + unit-tested but the host keeps direct `/api` wiring (`wave-4-context.md:113–118`). FS folder-mode parity is manual/Playwright, not automated (`wave-4-context.md:128`).                                                                            | 78%        | Add an automated FS-mode integration test for external-edit detection + autosave-on-switch; decide whether the host should adopt the adapter factories (closes the dogfooding gap from #1).                                                             |

---

## Evidence Log

### Architecture Evidence

```
Build:         pnpm --filter @papia/skrebe-editor build → exit 0
               dist/index.js 214 KB · dist/adapters/ai.js 936 B · index.d.ts · styles.css 38 KB
NFR-1 graph:   grep dist/index.js → 0 hits for llm-core|dexie|next
               grep dist/adapters/ai.js → 1 hit llm-core ; @papia/text-core externalized
Purity:        src/glossary/merge.ts imports only `@papia/text-core` (type) — no dexie/@/ /settingsService
Types:         no SuggestionResult|BundleListItem anywhere in src
Host coupling: no `from "dexie"|next|useSettings|@/` in package src
Deviation src: arkhe/specs/051-.../wave-4-context.md:18-22,100-118,128
```

### Implementation Evidence

```
FR-002 latestRef:   controller/useSkrebeController.test.tsx:83, :119
FR-002 dev-error:   useSkrebeController.test.tsx:176, :188
FR-003 round-trip:  controller/view-state.test.ts:92-93
FR-005 merge:       glossary/merge.test.ts (24 assertions)
FR-006 adapters:    adapters/ai.test.ts:67, :79, :112
FR-004 gating:      SkrebeEditor.tsx:274,287,289,311,323,333
Placeholders:       none in packages/skrebe-editor/src (excl. tests)
Tests:              skrebe-editor 63/63 · text-core 936/936 · skrebe-web 1377/1377
Orphan cleanup:     host hooks useAnnotations/Segments/ReviewLog/VersionHistory/TMIngestion absent (W5 c2f7798)
```

---

**Report generated by:** `/core:develop --verify-arch --verify-impl`
**Artifacts analyzed:** spec.md, plan.md, tasks.md, wave-4-context.md, wave-5-context.md (no api-contract.md — TS interface used as contract)
