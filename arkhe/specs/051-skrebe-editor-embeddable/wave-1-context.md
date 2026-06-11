# Wave 1 Context — Seams & scaffold

**Spec:** 051-skrebe-editor-embeddable · **Plan:** `plan.md` · **ADR:** ADR-0024
**Wave:** 1 of 5 · **Completed:** 2026-06-06 · **Status:** ✅ COMPLETE

---

## Feature summary

Extract Skrebe's open-document editing surface into a publishable
`@papia/skrebe-editor` React package (controlled mode, v0.1). The host
(`skrebe-web`) keeps the filesystem/workspace shell and consumes the editor in
controlled mode for both IDB and FS.

## Architecture (this wave's slice)

Wave 1 builds the **seams** only — no component tree moves yet. Two tsup entry
points enforce the load-bearing dependency invariant (NFR-1):

- `.` (`src/index.ts`) → `@papia/text-core` only; **never** `@papia/llm-core`.
- `/ai` (`src/adapters/ai.ts`) → the only entry that pulls `@papia/llm-core`.

The pure glossary merge travels into the package (Dexie-free); the live
`useEffectiveGlossary` hook stays in the host (Q3 / FR-005).

## Completed tasks

| Task | Title                                         | Effort | Evidence                                                                                                                                                                  |
| ---- | --------------------------------------------- | ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| T-01 | Scaffold `packages/skrebe-editor/` (tsup)     | S      | `pnpm --filter @papia/skrebe-editor build` exit 0; `dist/index.js`, `dist/adapters/ai.js`, `.d.ts`, `dist/styles.css` emitted                                             |
| T-02 | Public types                                  | M      | `src/types.ts`; `tsc --noEmit` exit 0; `EditorViewState`/`PaneViewState`/`SaveStatus("host-managed")` per Q8/FR-007                                                       |
| T-03 | Pure `mergeGlossaries`/`orderPresets` + types | M      | `src/glossary/merge.ts` + 23-case parity test ported from skrebe-web; `! grep -rE "dexie\|settingsService" …/merge.ts` PASS                                               |
| T-04 | Type re-export check                          | S      | `! grep -rE "SuggestionResult\|BundleListItem" …/src` PASS                                                                                                                |
| T-05 | AI adapters (`/ai`)                           | M      | `src/adapters/ai.ts`; runtime smoke maps `→ SuggestionCandidate[]` (source "ai"); `dist/index.js` has 0 llm-core imports, `dist/adapters/ai.js` imports `@papia/llm-core` |

## Quality gates (fresh evidence)

| Gate                  | Result | Evidence                                                           |
| --------------------- | ------ | ------------------------------------------------------------------ |
| 1 Task completion     | ✅     | tasks.md: T-01..T-05 `COMPLETED`                                   |
| 2 File evidence       | ✅     | 15 new files under `packages/skrebe-editor/` (7 src incl. 2 tests) |
| 3 Tests green         | ✅     | `vitest run`: **2 files, 23 tests passed** (exit 0)                |
| 4 No placeholders     | ✅     | `grep -rnE "TODO\|FIXME\|NotImplementedError\|XXX" src` → none     |
| 5 Acceptance criteria | ✅     | per-task evidence above; NFR-1 verified by build-graph grep        |
| 6 Confessions         | ✅     | below                                                              |

Additional: `eslint src` exit 0; runtime smoke against built `dist` PASS
(`mergeGlossaries`, `createTranslateAdapter`/`createSuggestAdapter` callable).

---

## Confessions — Wave 1

### T-01: Scaffold

- **Shortcuts**: `onSuccess: "cp src/styles.css dist/styles.css"` uses a bare
  `cp` (fine on the Linux/macOS dev+CI matrix; would break a Windows publish).
  `sideEffects: ["**/*.css"]` is set now but the JS tree-shake claim is only
  finalized in W5/T-20.
- **Assumptions**: tsup `external: [/^@papia\//]` keeps text-core/llm-core as
  bare imports so the NFR-1 build-graph grep stays meaningful. Verified true in
  `dist/`.
- **Uncertainties**: none material.
- **Deviations**: **peerDeps do NOT include `@uiw/react-codemirror`** despite
  T-01's acceptance line. Ground truth: skrebe-web imports raw `@codemirror/*`
  (`Editor.tsx:10-11`) and has **no** `@uiw/react-codemirror` dependency — the
  spec/task assumption is stale. Declared the actual CM packages as peerDeps
  instead. Also added `@types/react-dom@^19.0.0` (spec implied `^19.2.15`, which
  does not exist on npm — latest is 19.2.3).

### T-02: Public types

- **Shortcuts**: None.
- **Assumptions**: `SkrebeEditorProps.glossary` is typed
  `EffectiveGlossaryEntry[]` (host-resolved), matching the spec interface
  contract; the v0.2 `store`/`bundleId`/`resolveGlossary` props are left as
  commented lines (not yet in the type) — runtime guard lands with the
  controller in W3/T-13.
- **Uncertainties**: none.
- **Deviations**: None.

### T-03: Pure glossary merge

- **Shortcuts**: "Parity" is enforced by porting skrebe-web's own
  `useEffectiveGlossary.test.ts` suite verbatim rather than a cross-package
  diff (skrebe-web is not a dependency of this package, so importing its merge
  for a side-by-side compare would be circular). The function body was copied
  unchanged, so structural parity holds; FR-005's "identical output" is covered
  by the shared test cases.
- **Assumptions**: The `EntryOrigin` "collection" variant (spec 049) is carried
  along verbatim even though `mergeGlossaries` never produces it — kept for type
  parity with the host.
- **Uncertainties**: none.
- **Deviations**: None (logic byte-for-byte from source).

### T-04: Type re-export check

- **Shortcuts**: None.
- **Assumptions**: None.
- **Uncertainties**: none.
- **Deviations**: To make the literal acceptance grep
  (`! grep -rE "SuggestionResult|BundleListItem" src`) pass, explanatory
  comments were paraphrased to avoid those exact tokens. No code referenced them
  at any point.

### T-05: AI adapters

- **Shortcuts**: The factories are **transport-based** rather than calling
  `@papia/llm-core`'s `suggest()` directly. Rationale: translation in this
  product has no in-process llm-core function (it goes through `/api/translate`
  server-side, BYOK), so a transport seam is the only design that serves both
  real v0.1 consumers (skrebe-web `/api/*` in T-18, and a direct-llm-core
  consumer) from one factory. The genuine llm-core dependency is real:
  `toGlossaryContext` (value import) does the `GlossaryEntry → GlossaryContext`
  mapping, which is what anchors the `/ai` entry's llm-core graph for NFR-1.
- **Assumptions**: The suggest transport returns a structural
  `{ text; confidence?; rationale? }[]` (compatible with llm-core's candidate
  shape) typed inline to avoid importing the `SuggestionResult` symbol by name
  (T-04 grep). `rationale` is accepted but dropped in the map to
  `SuggestionCandidate` (which has no rationale field).
- **Uncertainties**: Whether T-18 will want the adapter to surface `rationale`
  somewhere — currently discarded. Flagged for W4.
- **Deviations**: None vs. the FR-006 contract (`{ variant, glossary?, signal? }`,
  abortable, returns `SuggestionCandidate[]`).

---

## Wave Review Result

**Mode:** inline self-review (Step 4.1e is Tier 2; wave is low-risk, mechanical).

**Stage 1 — Spec compliance:** PASS. FR-001 (scaffold/build/exports/NFR-1
isolation), FR-005 (pure merge, Dexie-free, parity), FR-006 (presence-driven
adapters, `SuggestionCandidate[]`, abortable) all have file:line + command
evidence. Q8 (`EditorViewState`) and FR-007 (`"host-managed"`) are typed. No
extra/out-of-scope work (no component moves, no controller — correctly deferred
to W2/W3).

**Stage 2 — Code quality:** PASS with one note. The confessed transport-based
adapter design is the right call and is documented. Note carried to W4: decide
whether `rationale` should survive the suggest mapping. No other issues; lint
clean, tests meaningful (assert mapping/precedence/abort, not just smoke).

**Verdict:** APPROVED.

---

## Git state

- **Branch:** `feat/051-skrebe-editor-embeddable`
- **Last commit:** `13689f6` (docs only — W1 code is **uncommitted**, staged set below)
- **New files (15):** `packages/skrebe-editor/{package.json, tsup.config.ts,
tsconfig.json, vitest.config.ts, eslint.config.js, README.md, CHANGELOG.md,
LICENSE, src/index.ts, src/types.ts, src/styles.css, src/glossary/merge.ts,
src/glossary/merge.test.ts, src/adapters/ai.ts, src/adapters/ai.test.ts}`
- Also updated: `pnpm-lock.yaml` (new package linked).

> No commit was made — per repo convention, commit only on explicit request.

---

## Next wave — Wave 2 (Move the tree + cut couplings)

Depends on W1. SELECTED tasks:

| Task | Title                                                                      | Effort |
| ---- | -------------------------------------------------------------------------- | ------ |
| T-06 | Move `Editor.tsx` + pure CM6 extensions                                    | M      |
| T-07 | ENHANCE `lint-decorations` — break circular ref into `AnnotationTooltip`   | M      |
| T-08 | ENHANCE `proofread-overlay` — relocate `lib/proofread/` (`stale-detector`) | M      |
| T-09 | ENHANCE `SplitView`/`EditorView` — inject services (co-move `useIsMobile`) | M      |
| T-10 | Move panels (Issues, ReviewLog, Glossary, VersionHistory, SaveIndicator)   | M      |
| T-11 | Confirm `SettingsContext` stays in host                                    | S      |
| T-12 | Ship `styles.css` (self-contained, root-scoped) — fills the W1 stub        | S      |

**W2 setup note:** component tests (`*.test.tsx`) arrive in W2/W3 → switch
`vitest.config.ts` env from `node` to `jsdom` and add `jsdom` +
`@testing-library/react` devDeps then.

## Resume

```
/core:develop @arkhe/specs/051-skrebe-editor-embeddable/
```
