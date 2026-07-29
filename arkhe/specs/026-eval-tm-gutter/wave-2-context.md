# Wave 2 Context — 026-eval-tm-gutter

**Generated:** 2026-04-27
**Wave:** 2 of 3 (Core Functionality)
**Tasks:** T-03, T-04, T-05, T-06
**Status:** COMPLETED

---

## Feature Summary

Wave 2 builds the runnable eval harness on top of Wave 1's shared scoring module, and the standalone TM gutter CodeMirror extension that Wave 3 (deferred) would wire into the editor. Both halves are independently testable; integration into `EditorView` is left for the next session per the user's "Waves 1-2 only" choice.

## Architecture Overview

- **Eval (T-03/T-04):** New `pnpm eval` CLI (`src/eval/runner.ts`) hits `/api/translate` against the live dev server, scores via `scoreGoldenPair`, writes a JSON snapshot under `arkhe/eval/runs/`. Score-function unit tests run under an isolated `vitest.eval.config.ts` (new `pnpm test:eval` script) so they stay out of the default `pnpm test` suite.
- **TM gutter (T-05/T-06):** New `src/lib/editor/tm-gutter.ts` mirrors the `segment-decorations.ts` StateField+StateEffect+dispatcher pattern. It self-wires a `gutter()` extension via the StateField's `provide` callback. CSS classes (`cm-tm-marker`, `cm-tm-exact`, `cm-tm-high-fuzzy`, `cm-tm-low-fuzzy`) live under the `.cm-gutters` selector in `globals.css` and consume the existing `--success` / `--warning` tokens.

## Wave Tasks Completed

| Task | Title                      | Files Touched                                                                                                                                                                                                     |
| ---- | -------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| T-03 | Eval runner CLI            | `packages/skrebe-web/src/eval/runner.ts` (new), `packages/skrebe-web/src/eval/snapshot.ts` (new), `packages/skrebe-web/package.json`, `packages/text-core/package.json` (added `require` to exports)              |
| T-04 | Vitest eval config + tests | `packages/skrebe-web/vitest.eval.config.ts` (new), `packages/skrebe-web/src/eval/score.eval.test.ts` (new), `packages/skrebe-web/vitest.config.ts` (exclude `*.eval.test.ts`), `packages/skrebe-web/package.json` |
| T-05 | TM gutter extension        | `packages/skrebe-web/src/lib/editor/tm-gutter.ts` (new), `packages/skrebe-web/src/lib/editor/__tests__/tm-gutter.test.ts` (new)                                                                                   |
| T-06 | Gutter CSS                 | `packages/skrebe-web/src/app/globals.css`                                                                                                                                                                         |

## Quality Gate Results (fresh evidence)

| #   | Gate                 | Status                | Evidence                                                                |
| --- | -------------------- | --------------------- | ----------------------------------------------------------------------- |
| 1   | Task completion      | PASS                  | T-03/T-04/T-05/T-06 marked COMPLETED in tasks.md                        |
| 2   | File evidence        | PASS                  | `git diff --stat HEAD` + `git status -s` confirm expected file set      |
| 3   | Tests green          | PASS                  | `pnpm test:eval` → 21/21; `pnpm test` → 25 files / 310 tests, all green |
| 4   | No placeholders      | PASS                  | `grep TODO/FIXME/NotImplementedError` → 0 matches in wave 2 files       |
| 5   | Acceptance criteria  | PASS (with 1 BLOCKED) | See mapping below                                                       |
| 6   | Confessions recorded | PASS                  | This file                                                               |

## Acceptance Criteria Mapping

### T-03 (Eval runner CLI)

- ✅ `runner.ts` invokable via `tsx` — `packages/skrebe-web/package.json:"eval"` script + `pnpm eval` confirmed running
- ✅ Connection failure → clear error + exit code 2 — verified: `pnpm eval` (no dev server) prints "Failed to reach … Is the dev server running?" and exits 2
- ✅ Per-pair progress: `[N/18] gp-XXX ✓` / `✗` — `runner.ts:117-121`
- ✅ Snapshot under `arkhe/eval/runs/` matches `EvalSummary` schema — `runner.ts:130-141` builds, `snapshot.ts:writeSnapshot` writes
- ⚠️ BLOCKED: <90s runtime for 18 pairs — requires live dev server + Gemini API key; runtime overhead from inter-call delay is 17×200ms = 3.4s, leaving ~86s for LLM round-trips
- ✅ `pnpm eval` script added — `packages/skrebe-web/package.json:13`
- ✅ `tsx` added as devDependency — `packages/skrebe-web/package.json` (`tsx ^4.20.6` resolved 4.21.0)

### T-04 (Vitest eval config + score tests)

- ✅ `vitest.eval.config.ts` extends pattern of `vitest.config.ts` and overrides `include` to `src/eval/**/*.eval.test.ts`
- ✅ `score.eval.test.ts` covers `checkKeywords` (5 tests), `checkAcceptable` (5 tests), `checkForbidden` (5 tests), `scoreGoldenPair` (6 tests) — 21 tests total
- ✅ `pnpm test:eval` script added — `packages/skrebe-web/package.json:9`
- ✅ Main `pnpm test` does NOT run eval tests — verified by `pnpm test` output: `score.eval.test.ts` absent; needed adding `exclude: ["**/*.eval.test.{ts,tsx}"]` in `vitest.config.ts`
- ✅ All score tests pass — 21/21 in 5ms

### T-05 (TM gutter extension)

- ✅ `TMGutterDecoration { start, end, band, matchedSource?, matchedTarget? }` exported — `tm-gutter.ts:13-19`
- ✅ StateField re-maps decoration ranges through `Transaction.changes` — `tm-gutter.ts:115-123` (uses `MapMode.TrackDel` so deleted ranges drop)
- ✅ GutterMarker renders with `cm-tm-exact` / `cm-tm-high-fuzzy` / `cm-tm-low-fuzzy` CSS classes per band — `tm-gutter.ts:33-44, 60-66`
- ✅ `title` populated when `matchedSource`/`matchedTarget` present — `tm-gutter.ts:47-52, 65`
- ✅ Test: dispatch decorations → DOM marker counts match — `tm-gutter.test.ts` (11 tests, e.g., `renders cm-tm-exact for 100% band markers`, `uses correct CSS class per band across mixed input`)
- ✅ Test: edit causing range deletion drops markers — `tm-gutter.test.ts:101-117` (`drops markers whose underlying range is fully deleted`)

### T-06 (Gutter CSS)

- ✅ `.cm-tm-exact`, `.cm-tm-high-fuzzy`, `.cm-tm-low-fuzzy` defined under `.cm-gutters` selector — `globals.css:842-872`
- ✅ Each renders 8px circular dot, vertically centered — `width/height: 8px`, `border-radius: 50%`, `margin: auto 4px`, `vertical-align: middle`
- ✅ Hover state: subtle opacity + scale shift — `opacity: 0.85` → `1` on hover, `transform: scale(1.15)`
- ✅ Dark mode parity — `var(--success)` / `var(--warning)` are oklch tokens with light/dark mode variants in `globals.css`
- ✅ No unrelated CSS changes — diff scoped to the new TM gutter section only
- ⚠️ Visual inspection in browser deferred — see Confessions

## Confessions — Wave 2

### T-03: Eval runner CLI

- **Shortcuts**:
  - Detected the actual model name from the first translate response (`detectedModel`) and falls back to `gemini-2.5-flash` if missing. Plan listed model as a hardcoded constant; this is incrementally smarter without adding a CLI flag.
- **Assumptions**:
  - Runner runs from `packages/skrebe-web/` (i.e., the `pnpm eval` script is invoked there). `snapshot.ts:resolveRepoPath` does `process.cwd() + "../.."` to reach the repo root. If a future caller invokes the runner from a different cwd, snapshots write to the wrong location. Not a security issue, but a usability one to document in T-11 (deferred).
  - Inter-call delay (200ms) is sufficient for Gemini 2.5 Flash; if rate limits trigger, plan.md proposes raising. Deferred to live testing.
- **Uncertainties**:
  - Live LLM runtime (<90s for 18 pairs AC) was NOT verified in this session — no dev server / API key in scope. Cold-start estimates: 18 pairs × ~3-5s/call + 17×200ms delay ≈ 57-93s. Could exceed the 90s ceiling if Gemini latency is high. The runner will still complete; only the AC ceiling is at risk.
- **Deviations**:
  - Added a `require` field to `@papia/text-core/package.json` `exports` so `tsx`'s default CJS resolver can load the package (Node 25 supports `require(esm)`). The `import` path is unchanged. This avoided needing `"type": "module"` in `skrebe-web` (which would change Node module resolution for many other files) or renaming `runner.ts` to `runner.mts` (which deviates from the plan filename). The dist files are unchanged — only the package's `exports` map gained a `"require"` alias pointing to the same `dist/index.js`. Not a behaviour change for any existing consumer.

### T-04: Vitest eval config + score tests

- **Shortcuts**: None
- **Assumptions**:
  - Modifying `vitest.config.ts` to `exclude: ["**/node_modules/**", "**/*.eval.test.{ts,tsx}"]` is safe because no existing test file uses the `.eval.test.ts` extension. Verified: `pnpm test` post-change still picks up 25 files / 310 tests (one more than before — the new tm-gutter test).
- **Uncertainties**: None
- **Deviations**: None

### T-05: TM gutter extension

- **Shortcuts**: None
- **Assumptions**:
  - The StateField stores `{ markers, decorations }` rather than just `RangeSet<GutterMarker>`. The `tm-gutter.test.ts` `drops markers whose underlying range is fully deleted` test failed under the simpler design (which used only `RangeSet.map(tr.changes)`) because empty-range markers in `MapMode.Simple` clamp to position 0 instead of dropping. The richer state lets us remap each decoration via `MapMode.TrackDel` and rebuild markers — which is what the spec actually wants.
  - The `provide` callback wires the gutter() extension automatically when `tmGutterField` is added to the editor's extension list. Consumers don't need to import `gutter` separately.
- **Uncertainties**: None
- **Deviations**:
  - Plan.md type contract showed `tmGutterField: StateField<DecorationSet>`. Actual is `StateField<TMGutterState>` where `TMGutterState = { markers: RangeSet<GutterMarker>, decorations: TMGutterDecoration[] }`. This is a refinement, not a regression — the plan contract was approximate (a gutter doesn't use `DecorationSet`; it uses `RangeSet<GutterMarker>`).

### T-06: Gutter CSS

- **Shortcuts**: None
- **Assumptions**:
  - The `--success` / `--warning` tokens are oklch with light/dark variants already defined in `globals.css` (lines 41-43 and 95-96). Dark-mode parity is therefore "automatic" via tokens; no explicit `.dark` rule needed for the new classes.
  - For `cm-tm-low-fuzzy`, the plan suggested "softer warm token". Used `oklch(from var(--warning) l c h / 0.55)` — same hue as warning, 55% opacity — which is visually distinct from `cm-tm-high-fuzzy` without introducing a new color token.
- **Uncertainties**:
  - Visual inspection in the browser was NOT performed (UI verification gate is at Step 4.2 and is deferred until the wave is approved). The CSS targets the documented selector + tokens and follows the existing `cm-segment-*` style; visual regression risk is low.
- **Deviations**: None

## Wave Review Result

**Approach:** Inline self-review (Wave 2 medium-sized, ~6 new files, ~14 files touched, follows `plan.md` with one documented refinement).

### Stage 1 — Spec Compliance: PASS

- FR-002 (Batch Runner CLI): 4/5 ACs verified, 1 BLOCKED (live runtime)
- FR-003 (Result Snapshot Schema): Schema matches plan.md `EvalSummary` and `PairResult` types; fixture deferred to T-11 (next session)
- FR-007 (TM Gutter CodeMirror Extension): 5/5 ACs verified
- T-04 ACs: 5/5 met
- T-06 ACs: 4/5 met, visual inspection deferred (Tier 2 manual gate)
- No extra/unneeded work; one documented deviation (TMGutterState struct vs. plan's `DecorationSet`)

### Stage 2 — Code Quality: PASS

- `runner.ts` uses `execFileSync` with literal args (no shell injection vector — explicitly required by plan.md)
- `snapshot.ts` separates path/IO from the runner cleanly (testable surface)
- `tm-gutter.ts` mirrors `segment-decorations.ts` API surface; refinement (state struct) is internal-only and well-documented in JSDoc
- CSS additions are scoped, tokenized, and section-commented per plan
- Test files are deterministic, no flakiness vectors, clean `afterEach` teardown for `EditorView`s

### Verdict: APPROVED

## Next Wave Details

**Wave 3:** DEFERRED (tasks T-07 through T-12) per user's "Waves 1-2 only" selection.

| Task | Title                                           | Status   |
| ---- | ----------------------------------------------- | -------- |
| T-07 | Eval baseline + diff (`baseline.ts`, `diff.ts`) | DEFERRED |
| T-08 | Editor extension wiring                         | DEFERRED |
| T-09 | EditorView integration                          | DEFERRED |
| T-10 | Hover tooltip support                           | DEFERRED |
| T-11 | Documentation update                            | DEFERRED |
| T-12 | PROJECT-STATUS.md sync                          | DEFERRED |

To resume Wave 3 in a new session:

```
/clear
/core:develop @arkhe/specs/026-eval-tm-gutter/
```

When prompted at Step 4.0, choose "Custom Selection" and provide `T-07, T-08, T-09, T-10, T-11, T-12` (or "Select All" — Wave 1 + 2 are already COMPLETED).

## Git State

- **Branch:** main
- **Last commit:** 08799b9 (`feat: add brand theming system with cultural visual elements`) — pre-existing
- **Uncommitted diff stat:** 13 modified files (+455/-69), 6 untracked items including the new `arkhe/specs/026-eval-tm-gutter/` and `packages/skrebe-web/src/eval/` directories

## Resume Instructions

To continue (start Wave 3 from T-07):

```
/core:develop @arkhe/specs/026-eval-tm-gutter/
```

For a fresh context window:

1. `/clear`
2. `/core:develop @arkhe/specs/026-eval-tm-gutter/`
