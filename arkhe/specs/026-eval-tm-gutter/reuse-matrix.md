# Reuse Matrix — 026-eval-tm-gutter

**Generated:** 2026-04-27 (Phase 0c, code-explorer agent)

---

## Feature 1 — Eval Harness

### REUSE (as-is)

| Component               | Path                                                       | Notes                                                                                                      |
| ----------------------- | ---------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| `scoreALUPECCompliance` | `packages/text-core/src/eval/alupec-score.ts`              | Returns `{ score, violationCount, wordCount, ruleBreakdown }` — fully tested, exported                     |
| Eval barrel export      | `packages/text-core/src/eval/index.ts`                     | Already in place                                                                                           |
| Golden pairs data       | `packages/skrebe-web/e2e/llm-regression/golden-pairs.json` | 18 pairs with `{ id, description, sourceText, expectedKeywords, acceptableKeywords?, forbiddenPatterns? }` |
| `translateToKriolu`     | `packages/skrebe-web/src/services/translationService.ts`   | `fetch("/api/translate", ...)` — usable from Node if dev server up                                         |
| Vitest config pattern   | `packages/skrebe-web/vitest.config.ts`                     | `environment: node`, alias setup — easy to fork for `vitest.eval.config.ts`                                |

### ENHANCE

- `packages/skrebe-web/e2e/llm-regression.spec.ts` (lines 52-77) — Scoring algorithm (keyword hits, `acceptableKeywords` OR-check, forbidden-pattern check, ALUPEC threshold) is currently inline in a Playwright `test()` body. Extract to shared utility `src/eval/score.ts` so both Playwright and the new batch runner consume it.
- `packages/skrebe-web/src/app/api/translate/route.ts` — Optional: extract core handler logic into a callable function if direct service-layer calls are preferred over HTTP.

### CREATE

- `packages/skrebe-web/src/eval/runner.ts` — Batch runner: imports golden-pairs.json, calls translate, scores each pair, aggregates `EvalSummary`.
- `packages/skrebe-web/src/eval/score.ts` — Pure scoring functions extracted from `llm-regression.spec.ts`: `checkKeywords()`, `checkAcceptable()`, `checkForbidden()`.
- `packages/skrebe-web/vitest.eval.config.ts` — Separate config targeting `src/eval/**/*.eval.ts` with longer `testTimeout`.
- `arkhe/eval/` — Snapshot baseline directory; runner writes JSON results, compares against baseline for regression detection.
- `pnpm eval` script in `packages/skrebe-web/package.json`.

---

## Feature 2 — TM Per-Segment Gutter

### REUSE (as-is)

| Component                           | Path                                                                                   | Notes                                                                                                           |
| ----------------------------------- | -------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| `tmLookup`                          | `packages/text-core/src/tm/lookup.ts`                                                  | Returns `TMLookupResult[]` with `{ entry, matchType, score, band }`, bands `100% \| 95-99% \| 85-94% \| 75-84%` |
| `tmLookupFuzzy`                     | `packages/text-core/src/tm/fuzzy.ts`                                                   | Word-level edit distance + pre-filtering                                                                        |
| `TranslationMemoryService.getAll()` | `packages/skrebe-web/src/lib/storage/translation-memory.ts`                            | Already called in `EditorView.tsx:70`                                                                           |
| Decoration pattern                  | `packages/skrebe-web/src/lib/editor/segment-decorations.ts`                            | StateField + StateEffect + dispatcher pattern is the exact template to copy for gutter                          |
| Extension wiring                    | `packages/skrebe-web/src/components/Editor.tsx` (lines 162-169)                        | Existing `useEffect` dispatch pattern for new editor data                                                       |
| Segment derivation                  | `packages/skrebe-web/src/hooks/useTMIngestion.ts` (`deriveSegments`, `normalizeTMKey`) | Source paragraph enumeration logic                                                                              |
| `@codemirror/view` `gutter()` API   | `package.json` v6.39.9                                                                 | Already a dependency, no new install                                                                            |

### ENHANCE

- `packages/skrebe-web/src/lib/editor/extensions.ts` — `createEditorExtensions()` needs a new `tmGutter?: boolean` option + `if (options.tmGutter) extensions.push(tmGutterField)` block. The `.cm-gutters` theme block at line 79 already styles the gutter container — add new marker CSS classes.
- `packages/skrebe-web/src/components/Editor.tsx` — New props `tmGutter?: boolean` and `tmGutterData?: TMGutterDecoration[]` plus a `useEffect` dispatcher (3-line pattern matching `updateSegmentDecorations` at lines 163-168).
- `packages/skrebe-web/src/components/EditorView.tsx` — After `translateWithTM()` resolves, pass `result.segmentBands` into target editor's new `tmGutterData` prop.
- `packages/skrebe-web/src/services/translateWithTM.ts:51-63` — Currently discards per-segment match bands; add `segmentBands?: (TMLookupResult['band'] | null)[]` to `TMTranslationResult`.

### CREATE

- `packages/skrebe-web/src/lib/editor/tm-gutter.ts` — CodeMirror extension following `segment-decorations.ts` pattern: `TMGutterDecoration { start, end, band }`, `setTMGutterDecorations` StateEffect, `tmGutterField` StateField using `gutter()`, `updateTMGutterDecorations()` dispatcher.
- CSS marker classes per band: `cm-tm-exact`, `cm-tm-high-fuzzy`, `cm-tm-low-fuzzy`.

---

## Integration Points

### Eval harness

- Cross-package: `scoreALUPECCompliance` from `@papia/text-core` (already wired)
- Golden-pairs file path: relocate or symlink from `e2e/` into `src/eval/`

### TM gutter

- `translateWithTM()` API extension to surface per-segment bands
- Target-side paragraph offset derivation (mirrors source-side `deriveSegments`)
- Sync between target text edits and gutter state (StateField update on doc changes)

---

## Blockers / Concerns

1. **API gap in `translateWithTM()`** — Per-segment match bands are computed but discarded at `services/translateWithTM.ts:58`. Required: extend `TMTranslationResult` with `segmentBands`. Small change, but a hard prerequisite for the gutter.
2. **Target-side segment offsets** — `deriveSegments(source)` yields source offsets; gutter needs target offsets, derived separately and kept in sync as the user edits.
3. **No snapshot format defined** — `arkhe/eval/` doesn't exist. Runner must define directory layout and JSON schema for baselines.
4. **Runner execution model** — E2E Playwright spec uses `request.post("/api/translate")` (live server). A vitest runner needs either a live dev server or direct import of the route handler. Validate Node-level importability of `route.ts` before committing to either.
5. **⚠️ Roadmap conflict** — `arkhe/roadmap/theme1-tm-eval-harness.md` explicitly lists the gutter under "Deferred" with note _"After Phase 6, if users want to see match quality per-segment"_. The PROJECT-STATUS recommendation #5 contradicts this. Phase 1 should explicitly resolve: ship gutter now (closes Phase 4 UX loop) or defer per the roadmap doc.

---

## Related Design Docs

- `arkhe/roadmap/theme1-tm-eval-harness.md` — Definitive Phase 4 plan; gutter is in deferred table
- `docs/adr/0002-codemirror-6-editor.md` — Editor choice ADR
- `docs/adr/0005-skrebe-four-primitives-architecture.md` — Bundle/checks/suggestions/review-log primitives

---

## Key Files for Phase 2

- `packages/text-core/src/eval/alupec-score.ts`
- `packages/skrebe-web/e2e/llm-regression.spec.ts`
- `packages/skrebe-web/e2e/llm-regression/golden-pairs.json`
- `packages/skrebe-web/vitest.config.ts`
- `packages/skrebe-web/src/services/translateWithTM.ts`
- `packages/skrebe-web/src/services/translationService.ts`
- `packages/skrebe-web/src/app/api/translate/route.ts`
- `packages/text-core/src/tm/lookup.ts`
- `packages/text-core/src/tm/fuzzy.ts`
- `packages/skrebe-web/src/lib/editor/segment-decorations.ts`
- `packages/skrebe-web/src/lib/editor/extensions.ts`
- `packages/skrebe-web/src/components/Editor.tsx`
- `packages/skrebe-web/src/components/EditorView.tsx`
- `packages/skrebe-web/src/lib/storage/translation-memory.ts`
- `packages/skrebe-web/src/hooks/useTMIngestion.ts`
- `arkhe/roadmap/theme1-tm-eval-harness.md`
