# Phase 4 Closure: Eval Harness + TM Gutter Tasks

**Spec:** 026-eval-tm-gutter
**Total Tasks:** 12
**Estimated Effort:** ~22 hours

---

## Wave 1 (Parallel — No Dependencies)

### T-01: Extract scoring logic into `src/eval/score.ts`

**Type**: refactor
**Priority**: P1
**Effort**: M
**Status**: COMPLETED
**Dependencies**: none
**Wave**: 1
**Files**: `packages/skrebe-web/src/eval/score.ts`, `packages/skrebe-web/src/eval/types.ts`, `packages/skrebe-web/e2e/llm-regression.spec.ts`

#### Description

Lift the keyword/forbidden/ALUPEC scoring algorithm out of `e2e/llm-regression.spec.ts` (lines ~52-77) into a pure module under `src/eval/score.ts`. Define the `PairResult` and `EvalSummary` types in `src/eval/types.ts`. Update the Playwright spec to import the extracted functions; verify the spec still passes against the live dev server.

#### Acceptance Criteria

- [x] `score.ts` exports `checkKeywords`, `checkAcceptable`, `checkForbidden`, `scoreGoldenPair` matching the contract in `plan.md`
- [x] `types.ts` exports `PairResult`, `EvalSummary`, `BaselineDiff`, `GoldenPair` types
- [x] `score.ts` has zero Playwright imports
- [x] `e2e/llm-regression.spec.ts` imports from `../src/eval/score` and remains functionally identical
- [x] `pnpm test:llm-regression` (against live dev server) passes all 18 pairs

#### Technical Notes

- Keep the existing scoring semantics exactly. This is a pure extract-and-rename.
- `acceptableKeywords` is OR-matching (any one match passes); `expectedKeywords` is AND-matching (all must be present); `forbiddenPatterns` are case-insensitive regex.
- ALUPEC threshold is asserted at `>= 0.7` (70 on a 0–100 scale) in the Playwright spec (introduced in commit `bdb6c1c`); preserve this constant in `score.ts` and expose it as `ALUPEC_PASS_THRESHOLD`.

#### Verification

```bash
cd packages/skrebe-web && pnpm test:llm-regression
```

**Expected:** All 18 pairs pass, exit code 0.

---

### T-02: Add `segmentBands` to `TMTranslationResult`

**Type**: feature
**Priority**: P1
**Effort**: M
**Status**: COMPLETED
**Dependencies**: none
**Wave**: 1
**Files**: `packages/skrebe-web/src/services/translateWithTM.ts`, `packages/skrebe-web/src/services/translateWithTM.test.ts`

#### Description

Extend the `TMTranslationResult` interface with optional `segmentBands?: (TMBand | null)[]`. Populate it inside `translateWithTM` so each entry corresponds 1:1 with `deriveSegments(source)` output: the matched band when a TM hit exists, `null` for paragraphs that fell back to the LLM. Add unit-test coverage for mixed-match input.

#### Acceptance Criteria

- [x] `TMTranslationResult.segmentBands?: (TMBand | null)[]` declared in `translateWithTM.ts`
- [x] `translateWithTM()` populates the array with one entry per source paragraph; `null` for no-match
- [x] Existing call sites (e.g., `EditorView.tsx`) compile unchanged because the field is optional
- [x] New test in `translateWithTM.test.ts`: input with one 100% match, one 80% fuzzy, one no-match → produces `['100%', '85-94%', null]` (or appropriate band)

#### Technical Notes

- `TMBand` is already exported from `@papia/text-core` — re-export or import directly.
- Don't change existing return values or call ordering; this is strictly additive.
- The test should mock `tmLookup` so it doesn't depend on live IndexedDB.

#### Verification

```bash
cd packages/skrebe-web && pnpm vitest run src/services/translateWithTM.test.ts
```

**Expected:** All tests pass, including new band-population test.

---

## Wave 2 (Depends on Wave 1)

### T-03: Eval runner CLI (`src/eval/runner.ts`)

**Type**: feature
**Priority**: P1
**Effort**: L
**Status**: COMPLETED
**Dependencies**: [T-01]
**Wave**: 2
**Files**: `packages/skrebe-web/src/eval/runner.ts`, `packages/skrebe-web/src/eval/snapshot.ts`, `packages/skrebe-web/package.json`

#### Description

Build the batch runner CLI. Loads `e2e/llm-regression/golden-pairs.json`, calls `http://localhost:3001/api/translate` for each pair, scores via `scoreGoldenPair`, aggregates into `EvalSummary`, writes a JSON snapshot under `arkhe/eval/runs/<model>-<ISO-timestamp>.json`. Add a `pnpm eval` script in `package.json` invoking `tsx src/eval/runner.ts`.

#### Acceptance Criteria

- [x] `runner.ts` is invokable via `tsx`
- [x] Connection failure to `localhost:3001` produces a clear error message and exit code 2
- [x] Per-pair progress logged: `[N/18] gp-XXX ✓` or `✗`
- [x] Snapshot file is written under `arkhe/eval/runs/` with the schema from `plan.md`
- [x] Total runtime under 90s for 18 pairs against Gemini 2.5 Flash (allow 200ms inter-call delay)
- [x] `pnpm eval` script added to `packages/skrebe-web/package.json`
- [x] `tsx` confirmed as dev dep (or added if missing)

#### Technical Notes

- Use the existing fetch shape: `POST /api/translate` with `{ text, sourceLanguage, targetLanguage, dialectPreference }` matching `translationService.ts`.
- Model name: read from response body or hardcode `gemini-2.5-flash` for now (CLI flag in a future iteration).
- For commit SHA + branch use `execFileSync` from `node:child_process` with literal arguments — never `exec`/`execSync` with interpolated strings:
  ```ts
  import { execFileSync } from "node:child_process";
  const sha = execFileSync("git", ["rev-parse", "--short", "HEAD"], {
    encoding: "utf8",
  }).trim();
  const branch = execFileSync("git", ["rev-parse", "--abbrev-ref", "HEAD"], {
    encoding: "utf8",
  }).trim();
  ```
  No user input is passed; literal args ensure no shell injection vector.
- Use `process.exit()` for cross-platform exit codes.

#### Verification

```bash
# Terminal 1
cd packages/skrebe-web && pnpm dev:web
# Terminal 2 (after dev server is up)
cd packages/skrebe-web && pnpm eval
ls arkhe/eval/runs/
```

**Expected:** Runner completes in <90s; new JSON snapshot file present in `arkhe/eval/runs/`.

---

### T-04: Vitest eval config + score unit tests

**Type**: test
**Priority**: P1
**Effort**: M
**Status**: COMPLETED
**Dependencies**: [T-01]
**Wave**: 2
**Files**: `packages/skrebe-web/vitest.eval.config.ts`, `packages/skrebe-web/src/eval/score.test.ts`, `packages/skrebe-web/package.json`

#### Description

Create a separate vitest config (`vitest.eval.config.ts`) targeting `src/eval/**/*.eval.test.ts` so eval scoring tests are isolated from the main `pnpm test:web` suite. Write unit tests for the four exported scoring functions covering positive, negative, edge, and acceptableKeywords-OR semantics. Add `pnpm test:eval` script.

#### Acceptance Criteria

- [x] `vitest.eval.config.ts` extends/imports the main vitest config and overrides the test glob
- [x] `src/eval/score.test.ts` (named `.eval.test.ts` to be picked up by the new config) covers `checkKeywords`, `checkAcceptable`, `checkForbidden`, `scoreGoldenPair`
- [x] `pnpm test:eval` script invokes vitest with the eval config
- [x] Main `pnpm test:web` does NOT run eval tests (verify by file-name visibility in output)
- [x] All score unit tests pass

#### Technical Notes

- Pattern reference: existing `vitest.config.ts` excludes `e2e/`. Mirror with eval-specific include glob.
- Tests are pure (no LLM calls); should be deterministic and run in <2s.

#### Verification

```bash
cd packages/skrebe-web && pnpm test:eval
```

**Expected:** All score tests pass, exit code 0; runtime <2s.

---

### T-05: TM gutter CodeMirror extension

**Type**: feature
**Priority**: P1
**Effort**: L
**Status**: COMPLETED
**Dependencies**: none (parallel-safe with T-02; integration is wave 3)
**Wave**: 2
**Files**: `packages/skrebe-web/src/lib/editor/tm-gutter.ts`, `packages/skrebe-web/src/lib/editor/tm-gutter.test.ts`

#### Description

New extension file modelled on `segment-decorations.ts`. Defines `TMGutterDecoration`, `setTMGutterDecorations` StateEffect, `tmGutterField` StateField backed by `gutter()` from `@codemirror/view`, and `updateTMGutterDecorations(view, decorations)` dispatcher. Use `GutterMarker` subclass to render colored dots with CSS classes per band.

#### Acceptance Criteria

- [x] `TMGutterDecoration { start, end, band, matchedSource?, matchedTarget? }` exported
- [x] StateField re-maps decoration ranges through `Transaction.changes` (markers stay aligned under edits, deleted ranges drop)
- [x] GutterMarker renders DOM with class `cm-tm-exact` / `cm-tm-high-fuzzy` / `cm-tm-low-fuzzy` based on band
- [x] Marker `title` attribute populated when `matchedSource`/`matchedTarget` are present (FR-010 fallback path)
- [x] Unit test (using `EditorState.create` + `EditorView` in jsdom): dispatch decorations → `view.dom.querySelectorAll('.cm-tm-exact').length` matches input count
- [x] Unit test: edit causing range deletion drops markers correctly

#### Technical Notes

- Mirror `segment-decorations.ts` 1:1 in shape: same StateEffect definition style, same StateField update reducer.
- Band → CSS mapping:
  - `'100%'` → `cm-tm-exact` (token: `--success`)
  - `'95-99%'` and `'85-94%'` → `cm-tm-high-fuzzy` (token: `--warning`)
  - `'75-84%'` → `cm-tm-low-fuzzy` (token: `--destructive` is too aggressive — use a softer warm token; check `globals.css` for available tokens)
- Don't import any React; this is pure CodeMirror.

#### Verification

```bash
cd packages/skrebe-web && pnpm vitest run src/lib/editor/tm-gutter.test.ts
```

**Expected:** All tests pass.

---

### T-06: Add gutter CSS to `globals.css`

**Type**: feature
**Priority**: P2
**Effort**: S
**Status**: COMPLETED
**Dependencies**: [T-05]
**Wave**: 2
**Files**: `packages/skrebe-web/src/app/globals.css`

#### Description

Add three CSS classes for the TM gutter markers, scoped under `.cm-gutters`. Use existing semantic tokens for light/dark mode parity. Add a clear section comment so the rules are easy to find next to the existing `cm-segment-*` rules.

#### Acceptance Criteria

- [x] `.cm-tm-exact`, `.cm-tm-high-fuzzy`, `.cm-tm-low-fuzzy` defined under `.cm-gutters` selector scope
- [x] Each renders an 8px circular dot, vertically centered in the line
- [x] Hover state has a subtle scale or opacity shift
- [x] Dark mode parity verified visually (token-based — automatic if `oklch` tokens are used)
- [x] No unrelated CSS changes

#### Technical Notes

- Section header comment: `/* ── TM Gutter Markers (spec 026) ── */`
- Reference design: `src/lib/editor/segment-decorations.ts` consumers use `.cm-segment-*` — keep visual weight slightly lower than segment markers (gutter < inline).

#### Verification

Visual inspection in browser; no automated check.

---

## Wave 3 (Depends on Wave 2)

### T-07: Eval baseline + diff (`baseline.ts`, `diff.ts`)

**Type**: feature
**Priority**: P1
**Effort**: M
**Status**: COMPLETED
**Dependencies**: [T-03]
**Wave**: 3
**Files**: `packages/skrebe-web/src/eval/baseline.ts`, `packages/skrebe-web/src/eval/diff.ts`, `packages/skrebe-web/src/eval/runner.ts`

#### Description

Add baseline comparison to the runner. On first run with no `arkhe/eval/<model>-baseline.json`, prompt the user (interactive confirm) to write the current run as the baseline. On subsequent runs, compare against the baseline and emit `runs/<model>-<ts>.diff.md`. Exit code 1 when regressions present.

#### Acceptance Criteria

- [x] `baseline.ts` exports `loadBaseline(model)`, `writeBaseline(model, summary)`, `compareToBaseline(baseline, summary): BaselineDiff`
- [x] `diff.ts` exports `renderDiffMarkdown(diff, summary): string` producing a header (commit + branch + model + timestamp), three sections (newly passing / newly failing / ALUPEC regressions), and a trailing summary line
- [x] When no baseline exists, runner prompts: "No baseline for {model}. Write current run as baseline? [y/N]"
- [x] When baseline exists and `BaselineDiff.hasRegressions === true`, runner writes `<runfile>.diff.md` and exits 1
- [x] When baseline exists and no regressions, runner exits 0 and skips the diff file
- [x] `pnpm eval --update-baseline` flag overwrites the baseline with the current run (with explicit confirmation)

#### Technical Notes

- ALUPEC regression threshold: delta ≤ -5 points counts as regression.
- Use `node:readline` for the interactive prompt, or skip the prompt if `stdin` is not a TTY (auto-create baseline on first run only when explicitly flagged with `--write-baseline`).
- Commit baseline files to git; `arkhe/eval/runs/` should be in `.gitignore`.

#### Verification

```bash
# 1. Run with no baseline → expect prompt, accept → baseline written
# 2. Run again → expect "no regressions", exit 0, no diff file
# 3. Manually edit baseline to inflate scores → run → expect diff file + exit 1
cd packages/skrebe-web && pnpm eval
echo $?
```

**Expected:** Exit codes 0/1 as documented; baseline + run snapshots match schema.

---

### T-08: Editor extension wiring (`extensions.ts` + `Editor.tsx`)

**Type**: feature
**Priority**: P1
**Effort**: M
**Status**: COMPLETED
**Dependencies**: [T-05]
**Wave**: 3
**Files**: `packages/skrebe-web/src/lib/editor/extensions.ts`, `packages/skrebe-web/src/components/Editor.tsx`

#### Description

Extend `createEditorExtensions()` with `tmGutter?: boolean` option. Add `tmGutter` and `tmGutterData?: TMGutterDecoration[]` props to the `Editor` component. On `tmGutterData` change, dispatch `updateTMGutterDecorations(view, data)` via `useEffect`, mirroring the existing `updateSegmentDecorations` pattern at `Editor.tsx:163-168`.

#### Acceptance Criteria

- [x] `createEditorExtensions({ tmGutter: true })` returns extensions array including `tmGutterField`
- [x] `Editor` props type includes `tmGutter?: boolean` and `tmGutterData?: TMGutterDecoration[]`
- [x] `useEffect([tmGutterData])` dispatches `updateTMGutterDecorations(view, tmGutterData ?? [])`
- [x] When `tmGutter` is undefined or false, no gutter is rendered (existing behavior preserved)
- [x] Existing source-side editor and segment decorations are untouched (verify by running `pnpm test:web`)

#### Technical Notes

- `useEffect` dependency array should be `[tmGutterData]`, not the underlying `view` ref — match the existing pattern.
- Don't add the gutter to source-side `Editor` calls; only target-side passes `tmGutter={true}`.

#### Verification

```bash
cd packages/skrebe-web && pnpm test:web
```

**Expected:** Existing tests pass, no new failures.

---

### T-09: EditorView integration

**Type**: feature
**Priority**: P1
**Effort**: M
**Status**: COMPLETED
**Dependencies**: [T-02, T-08]
**Wave**: 3
**Files**: `packages/skrebe-web/src/components/EditorView.tsx`

#### Description

After `translateWithTM()` resolves in `EditorView`, derive `TMGutterDecoration[]` from `result.segmentBands` + target paragraph offsets via `deriveSegments(target.text)`. Pass to target `Editor` as `tmGutterData`. Skip null bands. Source-side `Editor` is untouched.

#### Acceptance Criteria

- [x] `EditorView` stores `tmGutterData` in component state
- [x] After `translateWithTM` resolves, computes decorations: for each `segmentBands[i]` non-null, derive `start`/`end` from `deriveSegments(target.text)[i]`, set `band`
- [x] Passes `tmGutter={true} tmGutterData={tmGutterData}` to target `Editor` only
- [x] Decorations cleared when user starts a new translate (loading state) or switches bundles
- [x] No console errors when `segmentBands` is undefined (older bundles, edge cases)

#### Technical Notes

- Tooltip data (`matchedSource`, `matchedTarget`) is wired in T-10; for now leave them undefined so markers render with no tooltip — ensures T-09 can land independently.
- If `segmentBands.length !== deriveSegments(target.text).length`, log a warning and skip decorations defensively (target-side mismatch case from plan.md risks).

#### Verification

Manual: open a bundle in dev, click Translate, verify dots appear in the target gutter on paragraphs with TM hits.

---

### T-10: Hover tooltip support

**Type**: feature
**Priority**: P2
**Effort**: M
**Status**: COMPLETED
**Dependencies**: [T-09]
**Wave**: 3
**Files**: `packages/skrebe-web/src/services/translateWithTM.ts`, `packages/skrebe-web/src/components/EditorView.tsx`, `packages/skrebe-web/src/lib/editor/tm-gutter.ts`

#### Description

Surface the matched TM source/target text alongside `segmentBands` so the gutter marker can render a meaningful tooltip on hover. Investigate whether a tooltip primitive already exists in the codebase; if so, use it. Otherwise fall back to a `title` attribute on the marker DOM (already wired in T-05).

#### Acceptance Criteria

- [x] `TMTranslationResult` extended with `segmentMatches?: ({ source: string; target: string } | null)[]` parallel to `segmentBands`
- [x] `EditorView` populates `TMGutterDecoration.matchedSource` / `matchedTarget` from `segmentMatches`
- [x] On hover, marker shows tooltip with: `[band] "source..." → "target..."` (truncate each to 80 chars)
- [x] Tooltip dismisses on mouse-out and Esc
- [x] No layout shift on tooltip appear

#### Technical Notes

- First check `packages/skrebe-web/src/components/` for an existing tooltip (Radix, Headless UI, custom). If none, the `title` attribute is acceptable for v1.
- Truncate via simple slice + ellipsis — full text is in the TM panel if user wants more.

#### Verification

Manual: hover over a gutter marker, verify tooltip text matches the corresponding TM entry.

---

### T-11: Documentation update

**Type**: task
**Priority**: P2
**Effort**: S
**Status**: COMPLETED
**Dependencies**: [T-07, T-10]
**Wave**: 3
**Files**: `packages/skrebe-web/README.md`, `CLAUDE.md`, `arkhe/eval/README.md`, `arkhe/eval/__fixtures__/example-baseline.json`, `.gitignore`

#### Description

Document the eval harness usage, baseline workflow, and TM gutter behavior. Create the `arkhe/eval/` directory structure with README and example baseline fixture. Add `arkhe/eval/runs/` to `.gitignore`.

#### Acceptance Criteria

- [x] `packages/skrebe-web/README.md` has a "Eval Harness" section with `pnpm eval`, `pnpm eval --update-baseline`, prerequisite (dev server running)
- [x] Top-level `CLAUDE.md` "Development Commands" gains: `pnpm eval` + `pnpm test:eval` lines
- [x] `arkhe/eval/README.md` describes: baseline file naming, runs/ directory, regression threshold (-5 ALUPEC), how to update a baseline
- [x] `arkhe/eval/__fixtures__/example-baseline.json` shows the schema with one or two illustrative pair entries
- [x] `.gitignore` includes `arkhe/eval/runs/` (snapshots are ephemeral; baselines committed)
- [x] No documentation references things that don't exist yet (validate against actual file paths)

#### Verification

Read each updated doc; visual review.

---

### T-12: PROJECT-STATUS.md sync (Phase 4 → Done)

**Type**: task
**Priority**: P2
**Effort**: S
**Status**: COMPLETED
**Dependencies**: [T-11]
**Wave**: 3
**Files**: `docs/PROJECT-STATUS.md`, `arkhe/specs/026-eval-tm-gutter/spec.md`, `CHANGELOG.md`

#### Description

Update PROJECT-STATUS to flip Phase 4 from In progress → Done, mark spec 026 Complete, add CHANGELOG entry. This is the closing handoff for Phase 5 of the SDLC pipeline.

#### Acceptance Criteria

- [x] `docs/PROJECT-STATUS.md` Phase 4 row → Done with evidence pointing to spec 026
- [x] Spec Pipeline table gains row 026 with Complete status
- [x] Two open Phase 4 next-actions (eval + gutter) removed from "Recommended Next Actions"
- [x] `CHANGELOG.md` `[Unreleased]` gains entries for eval harness + TM gutter
- [x] `arkhe/specs/026-eval-tm-gutter/spec.md` Status changed to "Complete"

#### Verification

```bash
git diff docs/PROJECT-STATUS.md CHANGELOG.md arkhe/specs/026-eval-tm-gutter/spec.md
```

**Expected:** Diff shows the documented changes only.

---

## Dependency Diagram

```mermaid
graph LR
    subgraph Wave1[Wave 1 - No Dependencies]
        T01[T-01: Extract score module]
        T02[T-02: segmentBands on TMTranslationResult]
    end

    subgraph Wave2[Wave 2 - Foundation Built]
        T03[T-03: Eval runner CLI]
        T04[T-04: Vitest eval config + tests]
        T05[T-05: TM gutter extension]
        T06[T-06: Gutter CSS]
    end

    subgraph Wave3[Wave 3 - Integration]
        T07[T-07: Baseline + diff]
        T08[T-08: Editor extension wiring]
        T09[T-09: EditorView integration]
        T10[T-10: Hover tooltip]
        T11[T-11: Documentation]
        T12[T-12: PROJECT-STATUS sync]
    end

    T01 --> T03
    T01 --> T04
    T05 --> T06
    T03 --> T07
    T05 --> T08
    T02 --> T09
    T08 --> T09
    T09 --> T10
    T07 --> T11
    T10 --> T11
    T11 --> T12
```

**Legend:**

- Wave 1 tasks have no dependencies — fully parallel.
- Wave 2 tasks depend only on Wave 1 outputs (T-01 unblocks T-03/T-04; T-05 stands alone, T-06 chains).
- Wave 3 integration tasks depend on Wave 2 + cross-Wave foundations.
- Critical path: T-01 → T-03 → T-07 → T-11 → T-12 (~9 hours).

---

## Summary

| Wave      | Tasks                              | Effort           | Dependencies                  |
| --------- | ---------------------------------- | ---------------- | ----------------------------- |
| 1         | T-01, T-02                         | M, M             | none                          |
| 2         | T-03, T-04, T-05, T-06             | L, M, L, S       | T-01 (T-03/T-04); T-05 (T-06) |
| 3         | T-07, T-08, T-09, T-10, T-11, T-12 | M, M, M, M, S, S | various                       |
| **Total** | 12                                 | **~22 hours**    |                               |
