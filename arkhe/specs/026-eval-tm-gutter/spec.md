# Phase 4 Closure: Eval Harness + TM Gutter Specification

**ID:** 026-eval-tm-gutter
**Created:** 2026-04-27
**Status:** Complete

---

## Overview

Close out Phase 4 (TM + Eval) by shipping a standalone eval batch runner over the existing 18 golden pairs and per-segment TM match indicators in the editor gutter — making the TM engine visible to users for the first time.

---

## Resolved Decisions

Captured from Phase 1 clarifications (all confirmed by user):

| Decision                                    | Resolution                                                                   |
| ------------------------------------------- | ---------------------------------------------------------------------------- |
| Roadmap conflict (theme1 doc defers gutter) | Override deferral; ship both eval + gutter now to close Phase 4              |
| Eval runner execution model                 | HTTP against live `pnpm dev:web` (port 3001); mirrors prod path              |
| Eval baseline persistence                   | `arkhe/eval/<model>-baseline.json` + per-run snapshot + markdown diff report |
| Eval CI integration                         | Manual `pnpm eval` only; CI deferred (cost + flakiness)                      |
| Gutter marker style                         | Colored dot + hover tooltip showing matched source/target                    |
| Gutter scope                                | Target side only                                                             |
| Stitch design assets                        | Skip — uses existing design tokens (`--success`, `--warning`)                |

---

## Requirements

### Eval Harness

#### FR-001: Shared Scoring Module

**Description:** Extract the keyword/forbidden/ALUPEC scoring logic out of `packages/skrebe-web/e2e/llm-regression.spec.ts` (lines ~52–77) into a pure module at `packages/skrebe-web/src/eval/score.ts`, consumed by both the Playwright spec and the new batch runner.
**Acceptance Criteria:**

- [x] `score.ts` exports `checkKeywords(translation, expected)`, `checkAcceptable(translation, acceptable)`, `checkForbidden(translation, forbidden)` as pure functions with no Playwright dependency
- [x] `score.ts` exports `scoreGoldenPair(pair, translation): PairResult` that wraps all three checks plus `scoreALUPECCompliance` from `@papia/text-core`
- [x] `llm-regression.spec.ts` imports from `../src/eval/score` and is functionally unchanged (same 18 assertions still pass)
- [x] `score.test.ts` covers each check function with positive + negative cases
- [x] No regressions: `pnpm test:llm-regression` passes against the live dev server

#### FR-002: Batch Runner CLI

**Description:** `pnpm eval` (in `packages/skrebe-web/package.json`) runs all 18 golden pairs against `http://localhost:3001/api/translate`, scores each, and writes a JSON snapshot.
**Acceptance Criteria:**

- [x] `packages/skrebe-web/src/eval/runner.ts` is invokable via `tsx` or compiled CLI entry
- [x] Runner fails fast with a clear error if dev server is not reachable
- [x] Runner reports progress per pair (e.g., `[3/18] gp-003 ✓`)
- [x] Runner writes `arkhe/eval/runs/<model>-<ISO-timestamp>.json` containing per-pair results
- [x] Total runtime under 90 seconds for 18 pairs against Gemini 2.5 Flash (allowing for LLM latency)

#### FR-003: Result Snapshot Schema

**Description:** Each runner output JSON conforms to a versioned schema usable by humans and future tooling.
**Acceptance Criteria:**

- [x] Schema includes top-level `{ schemaVersion, generatedAt, model, totalPairs, passCount, failCount, pairs: PairResult[] }`
- [x] Each `PairResult` includes `{ id, description, sourceText, translation, keywordHits, acceptableHits, forbiddenHits, alupecScore, alupecViolations, pass }`
- [x] Schema is exported as a TypeScript type from `src/eval/types.ts`
- [x] At least one fixture file in `arkhe/eval/__fixtures__/` shows the expected shape

#### FR-004: Baseline + Regression Diff

**Description:** Runner compares each run against `arkhe/eval/<model>-baseline.json` (if present) and emits a markdown diff highlighting regressions.
**Acceptance Criteria:**

- [x] If no baseline exists, runner prompts to create one and writes the current run as the baseline (interactive, confirmable)
- [x] If baseline exists, runner writes `arkhe/eval/runs/<model>-<timestamp>.diff.md` with: pairs that newly pass, newly fail, ALUPEC score deltas ≥5 points
- [x] Runner exit code is `0` on no regressions, `1` on any regression detected
- [x] Updating the baseline is a separate explicit step (e.g., `pnpm eval --update-baseline`); never automatic
- [x] Diff report includes commit SHA + branch in header for traceability

#### FR-005: Documentation

**Description:** README + CLAUDE.md describe how to run the harness.
**Acceptance Criteria:**

- [x] `packages/skrebe-web/README.md` documents `pnpm eval`, `pnpm eval --update-baseline`, baseline location, and pre-flight (dev server must run)
- [x] Top-level `CLAUDE.md` "Development Commands" section gains a one-line entry
- [x] `arkhe/eval/README.md` explains the directory layout (baseline / runs / fixtures)

### TM Gutter

#### FR-006: Per-Segment Band Exposure

**Description:** Extend `TMTranslationResult` (in `packages/skrebe-web/src/services/translateWithTM.ts`) to surface the per-paragraph TM match band that is currently computed and discarded.
**Acceptance Criteria:**

- [x] `TMTranslationResult` gains optional field `segmentBands?: (TMBand | null)[]` where `TMBand = '100%' | '95-99%' | '85-94%' | '75-84%'`
- [x] `translateWithTM()` populates `segmentBands` with one entry per source paragraph (parallel to `deriveSegments(source)` output); `null` for no-match paragraphs
- [x] Existing call sites that don't read `segmentBands` are unaffected (additive change)
- [x] Unit test in `translateWithTM.test.ts` verifies bands are populated correctly for mixed-match input (one 100%, one fuzzy, one no-match)

#### FR-007: TM Gutter CodeMirror Extension

**Description:** New extension `packages/skrebe-web/src/lib/editor/tm-gutter.ts` follows the `segment-decorations.ts` StateField + StateEffect + dispatcher pattern, exposing colored-dot gutter markers per target paragraph.
**Acceptance Criteria:**

- [x] Exports `TMGutterDecoration { start: number, end: number, band: TMBand }`
- [x] Exports `setTMGutterDecorations` StateEffect, `tmGutterField` StateField, `updateTMGutterDecorations(view, decorations)` dispatcher — same surface as `segment-decorations.ts`
- [x] Uses `gutter()` from `@codemirror/view` (already a dependency) — no new packages
- [x] Marker DOM uses CSS classes `cm-tm-exact` (band 100%), `cm-tm-high-fuzzy` (95-99% + 85-94%), `cm-tm-low-fuzzy` (75-84%) backed by tokens `--success`, `--warning`, `--destructive` (or a similar warm scale)
- [x] Unit test with `EditorState.create()` verifies that dispatching `setTMGutterDecorations` produces the right marker positions

#### FR-008: Editor Wiring

**Description:** `Editor.tsx` and `extensions.ts` accept the new gutter as an opt-in option/prop pair.
**Acceptance Criteria:**

- [x] `createEditorExtensions()` accepts `tmGutter?: boolean`; when `true`, includes `tmGutterField`
- [x] `Editor` component accepts `tmGutter?: boolean` and `tmGutterData?: TMGutterDecoration[]` props
- [x] On `tmGutterData` change, `Editor` runs `updateTMGutterDecorations(view, data)` via `useEffect` (same pattern as existing `updateSegmentDecorations`)
- [x] When `tmGutter` is `false` or unset, no gutter is rendered and bundle size is unchanged
- [x] Existing source-side editor and existing decorations are untouched

#### FR-009: EditorView Integration

**Description:** `EditorView.tsx` wires `translateWithTM()` results into the target editor's `tmGutterData` prop.
**Acceptance Criteria:**

- [x] After `translateWithTM()` resolves, `EditorView` derives `TMGutterDecoration[]` from `result.segmentBands` + target paragraph offsets via `deriveSegments(target.text)`
- [x] Decorations skip null bands (no marker for paragraphs that had no TM match)
- [x] Gutter visible on target editor only; source editor unchanged
- [x] Existing `tmHits` / `llmHits` toast still fires unchanged

#### FR-010: Hover Tooltip

**Description:** Hovering a gutter marker shows the matched TM entry's source and target text plus the band score.
**Acceptance Criteria:**

- [x] Tooltip shows: matched source paragraph (truncated to 80 chars + ellipsis), matched target paragraph (truncated), band label
- [x] Tooltip uses existing tooltip primitive if one exists in the codebase, else a minimal inline `title` attribute fallback
- [x] Tooltip dismisses on mouse-out and keyboard escape
- [x] No layout shift when tooltip appears (positioned absolute)

#### FR-011: Edit-Time Sync

**Description:** As the user edits the target document, gutter markers stay aligned with paragraph boundaries (no orphan markers on deleted paragraphs).
**Acceptance Criteria:**

- [x] When the user edits target text, the StateField re-maps decoration ranges via CodeMirror's `Transaction.changes` mapping
- [x] If a marker's paragraph is deleted entirely, the marker disappears
- [x] If a paragraph is split into two, the marker remains on the original (head) paragraph; the new paragraph has no marker until next translate
- [x] No re-running of TM lookup on every keystroke (gutter data refreshes only on next `translateWithTM()` call)

---

## Constraints

### Performance

- Eval runner: full 18-pair run < 90 seconds against live Gemini 2.5 Flash
- Gutter render: marker computation O(paragraphs), <16ms for documents up to 200 paragraphs
- No new TM lookup per keystroke; gutter consumes pre-computed band data only

### Security

- Eval runner uses the developer's existing API keys via the dev server — no new secret-handling code
- Snapshot files in `arkhe/eval/runs/` may contain LLM output text; ensure no source-text confidentiality concerns (golden pairs are already public test data)

### Compatibility

- `TMTranslationResult.segmentBands` is additive and optional — existing consumers unaffected
- `Editor` `tmGutter` defaults to off — all existing call sites render unchanged
- No bundle version bump required (`BUNDLE_VERSION` stays `'0.2'`)
- ALUPEC linter, glossary, review log, and existing `segment-decorations` unchanged

### Dependencies

- No new npm packages (`@codemirror/view` v6.39.9 already provides `gutter()` and `GutterMarker`)
- Eval runner depends on `tsx` for TS execution (already a transitive dev dep — verify in Phase 2)
- Runner requires live `pnpm dev:web` on port 3001 — documented as pre-flight, not enforced in code beyond a clear connection-error message

### Out of Scope

- Eval CI integration (separate spec — see PROJECT-STATUS recommendation #4 cost/flakiness rationale)
- Source-side gutter indicators
- Dialect-aware TM lookup (TM lookup currently dialect-agnostic; not changed here)
- TM threshold UX (75% minimum is hardcoded in `tmLookupFuzzy`; user-tunable threshold is future work)
- Stitch design exploration (gutter is a 4-pixel marker; existing tokens cover it)
