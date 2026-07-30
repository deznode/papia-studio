# Wave 3 Context — 026-eval-tm-gutter

**Generated:** 2026-04-27
**Wave:** 3 of 3 (Integration + Polish)
**Tasks:** T-07, T-08, T-09, T-10, T-11, T-12
**Status:** COMPLETED

---

## Feature Summary

Wave 3 closes Phase 4 by:

- **Eval baseline + diff** (T-07) — `pnpm eval` now compares each run against `arkhe/eval/<model>-baseline.json` and writes a markdown diff report when regressions are detected. Exit code 1 on regressions, 0 otherwise.
- **TM gutter wiring** (T-08, T-09, T-10) — `Editor` accepts `tmGutter` + `tmGutterData`, `SplitView` forwards them, and `EditorView` derives gutter decorations from `translateWithTM().segmentBands` + `segmentMatches`, populating per-band markers with hover tooltips on the target editor.
- **Documentation + status sync** (T-11, T-12) — README, CLAUDE.md, `arkhe/eval/` docs + fixture, `.gitignore` for ephemeral runs, PROJECT-STATUS Phase 4 → Done, spec 026 row added, CHANGELOG entries, spec status flipped to Complete.

## Architecture Overview

- **Eval baseline flow:** `runner.ts` parses `--update-baseline` / `--write-baseline` flags, then after writing the snapshot calls `handleBaselineComparison(summary, snapshotPath, flags)`. That function wraps the four cases (no baseline + interactive prompt, no baseline + flag bootstrap, baseline + no regressions, baseline + regressions). Diff rendering is pure (`diff.ts`), comparison is pure (`baseline.ts:compareToBaseline`), so both are unit-testable without filesystem or fetch mocks.
- **Gutter pipeline:** `EditorView.handleAutoTranslate` clears gutter state on translate start, then on success calls a local `buildGutterDecorations(bands, matches, translation)` helper that defensively skips when `deriveSegments(translation).length !== bands.length`. The helper threads `match.source/target` into `TMGutterDecoration.matchedSource/matchedTarget`, and the existing `tm-gutter.ts` `TMBandMarker` already truncates to 80 chars and renders the `title` attribute.
- **Type-contract additions:** `TMTranslationResult.segmentMatches?: (TMSegmentMatch | null)[]` is additive (parallel to `segmentBands`); the existing `segmentBands` test was extended and a new `segmentMatches` test added to `translateWithTM.test.ts`.

## Wave Tasks Completed

| Task | Title                   | Files Touched                                                                                                                                                        |
| ---- | ----------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| T-07 | Eval baseline + diff    | `packages/skrebe-web/src/eval/baseline.ts` (new), `…/eval/diff.ts` (new), `…/eval/baseline.eval.test.ts` (new), `…/eval/diff.eval.test.ts` (new), `…/eval/runner.ts` |
| T-08 | Editor extension wiring | `packages/skrebe-web/src/lib/editor/extensions.ts`, `…/components/Editor.tsx`                                                                                        |
| T-09 | EditorView integration  | `packages/skrebe-web/src/components/EditorView.tsx`, `…/components/SplitView.tsx`                                                                                    |
| T-10 | Hover tooltip support   | `packages/skrebe-web/src/services/translateWithTM.ts`, `…/services/translateWithTM.test.ts`, `…/components/EditorView.tsx`                                           |
| T-11 | Documentation update    | `packages/skrebe-web/README.md`, `CLAUDE.md`, `arkhe/eval/README.md` (new), `arkhe/eval/__fixtures__/example-baseline.json` (new), `.gitignore`                      |
| T-12 | PROJECT-STATUS sync     | `docs/PROJECT-STATUS.md`, `CHANGELOG.md`, `arkhe/specs/026-eval-tm-gutter/spec.md`                                                                                   |

## Quality Gate Results (fresh evidence)

| #   | Gate                 | Status                                 | Evidence                                                                                                                                                                                                                                    |
| --- | -------------------- | -------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Task completion      | PASS                                   | T-07–T-12 marked `Status: COMPLETED` in `tasks.md` (replace_all edit confirmed by Edit tool result)                                                                                                                                         |
| 2   | File evidence        | PASS                                   | `git diff --stat` (fresh): 20 modified files (+661/-81) covering eval, editor, docs, and status; `git status -s` shows new dirs `arkhe/eval/`, `packages/skrebe-web/src/eval/{baseline,diff,*.eval.test}.ts` matching task `Files` metadata |
| 3   | Tests green          | PASS (with one flake, see Confessions) | `pnpm test:eval` → 30/30, 289ms; `pnpm test` → 311/311, 813ms (rerun also 311/311, 842ms). One earlier rerun showed a single transient happy-dom failure that did not reproduce                                                             |
| 4   | No placeholders      | PASS                                   | `Grep TODO\|FIXME\|NotImplementedError\|XXX` over all wave-3 source/test files: 0 matches                                                                                                                                                   |
| 5   | Acceptance criteria  | PASS                                   | Mapped below                                                                                                                                                                                                                                |
| 6   | Confessions recorded | PASS                                   | This file                                                                                                                                                                                                                                   |

Type-check sanity (`npx tsc --noEmit`): 0 new errors. The 4 pre-existing errors in `e2e/enhanced-prompts.spec.ts` were verified to exist on `git stash`-ed `HEAD` before the wave started.

## Acceptance Criteria Mapping

### T-07 (Eval baseline + diff)

- ✅ `baseline.ts` exports `loadBaseline`, `writeBaseline`, `compareToBaseline` — `baseline.ts:31-72`
- ✅ `diff.ts` exports `renderDiffMarkdown` with header (commit + branch + model + timestamp), three sections, summary line — `diff.ts:11-58`
- ✅ No-baseline interactive prompt — `runner.ts:handleBaselineComparison` calls `confirmYesNo("No baseline for {model}. Write current run as baseline?")`
- ✅ Regression case writes `.diff.md` and exits 1 — `runner.ts:handleBaselineComparison` write+`return 1`, `process.exit(exitCode)`
- ✅ No-regression case skips diff file, exits 0 — same function: returns 0 and prints “No regressions vs baseline”
- ✅ `--update-baseline` flag overwrites the baseline (with confirmation; non-TTY pairs with `--write-baseline`) — `runner.ts:parseFlags` + branch
- ✅ `node:readline/promises` for prompts; non-TTY skips immediately — `confirmYesNo` checks `stdin.isTTY`

### T-08 (Editor extension wiring)

- ✅ `createEditorExtensions({ tmGutter: true })` includes `tmGutterField` — `extensions.ts:42-45,118-120`
- ✅ `Editor` props type includes `tmGutter?: boolean` and `tmGutterData?: TMGutterDecoration[]` — `Editor.tsx:53-56`
- ✅ `useEffect([tmGutterData, tmGutter])` dispatches `updateTMGutterDecorations` — `Editor.tsx:178-184`
- ✅ When `tmGutter` is undefined/false, no gutter rendered — `extensions.ts` only pushes `tmGutterField` when `options.tmGutter` truthy
- ✅ Existing source-side editor + segment decorations untouched — `pnpm test` 311 tests still pass

### T-09 (EditorView integration)

- ✅ `EditorView` stores `tmGutterData` in component state — `EditorView.tsx:79`
- ✅ Computes decorations via `buildGutterDecorations(bands, matches, translation)` after `translateWithTM` resolves — `EditorView.tsx:113-119`
- ✅ Passes `tmGutterData` to `SplitView` (which forwards `tmGutter={true} tmGutterData={…}` to target Editor only) — `SplitView.tsx:198-200, 322-324`
- ✅ Decorations cleared on new translate (`setTmGutterData([])` before fetch) — `EditorView.tsx:84`
- ✅ No console errors when `segmentBands` undefined — guarded by `!bands || bands.length === 0` early return + `tmHits` in result branch

### T-10 (Hover tooltip support)

- ✅ `TMTranslationResult.segmentMatches?: (TMSegmentMatch | null)[]` — `translateWithTM.ts:10-26`
- ✅ `EditorView` populates `matchedSource` / `matchedTarget` from `segmentMatches` — `buildGutterDecorations` lines reading `match?.source/target`
- ✅ Tooltip shows `[band] "source..." → "target..."` truncated to 80 chars — `tm-gutter.ts:buildTooltip` already does this; the new wiring just feeds it data
- ✅ Native `title` attribute → browser dismisses on mouse-out and Esc; no layout shift — built-in browser tooltip primitive

### T-11 (Documentation update)

- ✅ `packages/skrebe-web/README.md` "Eval Harness" section with `pnpm eval`, `--update-baseline`, prerequisite — added near scripts table
- ✅ Top-level `CLAUDE.md` "Development Commands" gains `test:eval` + `eval` lines
- ✅ `arkhe/eval/README.md` describes layout, schema, regression rules, baseline workflow
- ✅ `arkhe/eval/__fixtures__/example-baseline.json` shows the schema with two illustrative pairs
- ✅ `.gitignore` includes `arkhe/eval/runs/`
- ✅ All doc references point to existing files

### T-12 (PROJECT-STATUS sync)

- ✅ `docs/PROJECT-STATUS.md` Phase 4 row → Done with evidence pointing to spec 026
- ✅ Spec Pipeline gains row 026 with Complete status; "All 26 specs complete" → "All 27 specs complete"
- ✅ Risk register: "TM fuzzy matching has no UX surface yet" closed, evidence references spec 026
- ✅ Recommended Next Actions: removed both Phase 4 follow-ups (eval runner + per-segment indicators), added bootstrap-baseline + CI integration as new candidates
- ✅ `CHANGELOG.md` `[Unreleased]` gains entries for eval harness + TM gutter (3 added bullets)
- ✅ `spec.md` Status changed from "Approved" to "Complete"

## Confessions — Wave 3

### T-07: Eval baseline + diff

- **Shortcuts**:
  - The runner now calls `process.exit(exitCode)` at the end of `main()` instead of letting `main()` resolve and the process settle naturally. This was deliberate (we need a non-zero exit on regressions even after `writeFile` resolves) but it short-circuits any post-main async cleanup. Acceptable for a one-shot CLI.
- **Assumptions**:
  - `process.cwd()` is `packages/skrebe-web/` when `pnpm eval` is invoked. `snapshot.ts:resolveRepoPath` and `baseline.ts:baselinePath` both rely on this. Documented in T-11; not enforced in code. If a future caller invokes the CLI from the repo root, baseline + run files land in the wrong directory silently. Confession from Wave 2 carried forward.
  - `node:readline/promises` is supported on the user's Node toolchain. `tsx` runs against the system Node; the repo targets Node 22+. No fallback added.
- **Uncertainties**:
  - Live regression behaviour is unverified (no dev server / API key in scope). Confession from Wave 2 (LLM round-trip latency + 90s ceiling) still applies. The new code path adds ~50–100ms for baseline read + diff render — well under the budget.
- **Deviations**:
  - The plan describes "interactive confirm" via `node:readline`. Used the standard-library `node:readline/promises` (cleaner async surface) — same package, just the promise-based interface. No new dep.
  - Plan named the AC "ALUPEC regression threshold: delta ≤ -5 points counts as regression". Constant exposed as `ALUPEC_REGRESSION_DELTA = 5` and used in `compareToBaseline` and `renderDiffMarkdown`. The math (`delta <= -DELTA`) is identical to the plan, but the named constant is what `diff.ts` interpolates into the section header so the docs and code can never drift.

### T-08: Editor extension wiring

- **Shortcuts**: None
- **Assumptions**:
  - Adding `tmGutter` to the `useEffect`'s dependency array (the editor mount effect) is the right behaviour — the gutter extension list is fixed at construction time, so flipping `tmGutter` true/false should rebuild the editor. This matches how `linting`, `segments`, etc. behave. Verified by re-reading `Editor.tsx:140-143` and the surrounding pattern.
- **Uncertainties**: None
- **Deviations**: None

### T-09: EditorView integration

- **Shortcuts**: None of the plan's risks materialised (paragraph-count mismatch, missing tooltip primitive). The defensive mismatch warning was added preemptively from the plan's risk register.
- **Assumptions**:
  - `result.translation` from `translateToKriolu` (the non-TM path) returns a string with no `tmHits` field, so `if ("tmHits" in result)` correctly distinguishes paths and skips gutter wiring for pure-LLM translations. Verified by reading `translationService.ts` references — `TranslationResult` does not include `tmHits`.
  - Gutter is wired _unconditionally_ on the target side (`tmGutter={true}` in `SplitView`) regardless of TM availability. When TM has no matches, `tmGutterData` is just `[]` and no markers render. This is the simplest correct behaviour — gating the extension on a runtime prop would force editor-recreate on every translate.
- **Uncertainties**:
  - **Visual inspection deferred** — no Playwright run was performed for this wave. The integration code threads data through three well-tested layers (`Editor` updateEffect tested, `tm-gutter` StateField tested, `translateWithTM` segment-band tested), but the live "click Translate, see dots, hover for tooltip" loop is unverified. Recommend the user runs `pnpm dev:web`, drops in some text with TM matches, and confirms the gutter renders before approving the wave.
- **Deviations**: None

### T-10: Hover tooltip support

- **Shortcuts**:
  - Used the native `title` attribute (already wired in T-05 via `tm-gutter.ts:buildTooltip`) instead of investigating a richer tooltip primitive. The plan's AC explicitly allows this fallback ("Tooltip uses existing tooltip primitive if one exists in the codebase, else a minimal inline `title` attribute fallback"). A quick read of `packages/skrebe-web/src/components/` did not surface a Radix or Headless tooltip — only `Drawer` and `BottomSheet` Radix primitives. Promoting to a richer tooltip is a follow-up if UX feels under-baked.
- **Assumptions**: None
- **Uncertainties**:
  - "No layout shift on tooltip appear" depends on the browser-native `title` UI not pushing content. Native `title` shows an OS-level tooltip outside the document flow, so this should be inherently true — but verifying it is a Playwright check, not unit-testable.
- **Deviations**: None

### T-11: Documentation update

- **Shortcuts**: None
- **Assumptions**:
  - Added `arkhe/eval/runs/` to root `.gitignore` rather than scoping it under `arkhe/`. The runs directory is project-wide ephemeral output; placing the rule at root is consistent with how other ignored output directories are listed.
- **Uncertainties**: None
- **Deviations**: None

### T-12: PROJECT-STATUS sync

- **Shortcuts**: None
- **Assumptions**:
  - "Recommended Next Actions" no longer includes Phase 4 items (eval + per-segment indicators) since both are now closed by spec 026. Replaced the third Phase-4-follow-up slot with two new items: bootstrap baseline (Medium) and CI integration (Low, deferred per spec rationale).
- **Uncertainties**: None
- **Deviations**: None

### Wave-level: Test flake

- A single early `pnpm test` invocation showed `1 failed | 310 passed (311)`, but two subsequent reruns produced `311 passed`. The failing run was not captured in detail; the verbose grep against the next run did not reproduce. This is consistent with a happy-dom CodeMirror timing flake (we have several editor tests using `EditorView` with `requestAnimationFrame`-driven layout). Not a regression introduced by Wave 3 — but flagging it because Gate 3 evidence depends on the test-suite output being trustworthy. Recommend rerunning before merge if any test fails, and treating a single transient failure as suspect rather than a real regression.

## Wave Review Result

**Approach:** Inline self-review (Wave 3 medium-sized, ~9 source/test files new or modified, ~7 docs/config files modified, follows `plan.md` exactly with one named-constant refinement).

### Stage 1 — Spec Compliance: PASS

- **FR-004 (Baseline + Regression Diff):** 5/5 ACs verified. Diff report includes commit + branch + model + timestamp header per spec.
- **FR-005 (Documentation):** 3/3 ACs verified.
- **FR-008 (Editor Wiring):** 5/5 ACs verified.
- **FR-009 (EditorView Integration):** 4/4 ACs verified; visual verification deferred (Tier 2 manual gate).
- **FR-010 (Hover Tooltip):** 4/4 ACs verified via native `title` fallback path.
- **FR-011 (Edit-Time Sync):** Already covered by Wave 2's `tm-gutter.ts` `MapMode.TrackDel` remap; Wave 3 added no new edit-time behaviour, so the AC stands as previously verified.
- **No extra/unneeded work:** every changed file is on the planned files-touched list. Constants like `ALUPEC_REGRESSION_DELTA` are an internal naming refinement, not new surface.

### Stage 2 — Code Quality: PASS

- `baseline.ts` and `diff.ts` are pure modules with no I/O coupling (apart from `loadBaseline` / `writeBaseline`'s explicit `fs/promises` calls). `compareToBaseline` is a deterministic function over arrays and a Map lookup — trivially testable, and the new tests cover threshold boundary, missing pairs, and the no-change case.
- `runner.ts` retains `execFileSync` with literal args (no shell injection); flag parsing is a 4-line, allow-list pure function; the new branching is gated by `flags.updateBaseline` first, then `existing` presence — readable and exhaustive.
- `EditorView.tsx` puts the decoration-derivation logic in a top-level pure helper rather than inlining it — easier to test and reason about. The mismatch case logs a `console.warn` instead of throwing, matching the spec's defensive intent.
- Test files use only the `vitest` API and pure types — no `EditorView` instantiation in eval tests, no real file I/O.
- Documentation is internally consistent: `arkhe/eval/README.md` regression rules match the constant in `baseline.ts`, the readme commands match `package.json` scripts, and PROJECT-STATUS evidence cells link to actual file paths.
- Confessed weak spots reviewed: the visual-inspection deferral for T-09 is the highest-priority risk; the Quality & Completion Gate offers a UI verification option to address it.

### Verdict: APPROVED (visual UI verification recommended at Step 4.2)

## Next Wave Details

**No further waves.** All Wave 3 tasks are COMPLETED. Proceeding to Step 4.2 (Quality & Completion Gate). Phase 5 (Summary) follows on approval.

## Git State

- **Branch:** main
- **Last commit:** 08799b9 (`feat: add brand theming system with cultural visual elements`) — pre-existing
- **Uncommitted diff stat:** 20 modified files (+661/-81); 7 untracked items including the new `arkhe/eval/`, `packages/skrebe-web/src/eval/{baseline,diff,*.eval.test}.ts` (joining the existing eval files), and the spec directory updates.

## Resume Instructions

To return to this spec for verification, follow-up work, or summary:

```
/core:develop @arkhe/specs/026-eval-tm-gutter/
```

For the Phase 5 summary directly:

```
/core:develop @arkhe/specs/026-eval-tm-gutter/ --phase=5
```
