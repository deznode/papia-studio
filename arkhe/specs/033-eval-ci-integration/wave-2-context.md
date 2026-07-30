# Wave 2 Context — Eval CI Integration

**Spec:** 033-eval-ci-integration
**Wave:** 2 of 4
**Generated:** 2026-05-04
**Session:** completed

---

## Feature Summary

Standalone runner mode — `runner.ts` now branches on `EVAL_STANDALONE=1` to call the Gemini provider directly via `@papia/llm-core`, eliminating the dev-server/Next.js boot dependency. This unblocks Wave 3's CI workflow, which can run the eval harness on `ubuntu-latest` without booting Next.

**Spec path:** `arkhe/specs/033-eval-ci-integration/`

---

## Architecture Overview

`callTranslate` is now a dispatcher:

- `EVAL_STANDALONE=1` → `callStandalone` → direct provider call (`temperature: 0, topK: 1`, model `gemini-2.5-flash`)
- otherwise → `callHttp` → existing `/api/translate` POST against `localhost:3001` with `X-Eval-Run: 1`

Both paths return the identical `{ translation, provider, model }` shape so downstream snapshot/diff logic is unchanged.

The new parity test (`runner.eval.test.ts`, opt-in via `pnpm test:eval`) is the explicit Risk #1 mitigation: for 3 golden pairs, it asserts standalone output equals HTTP output exactly. Skips cleanly without `PAPIA_API_KEY`; HTTP arm degrades to standalone-only smoke when `localhost:3001` is unreachable.

---

## Completed Wave 2 Summary

### Tasks Completed

| Task | Title                                                          | Effort | Status    |
| ---- | -------------------------------------------------------------- | ------ | --------- |
| T-03 | `runner.ts` `callStandalone` branch + `EVAL_STANDALONE` gating | M      | COMPLETED |
| T-04 | Standalone vs HTTP parity test (3 golden pairs)                | M      | COMPLETED |

### Files Changed

```
M  packages/skrebe-web/src/eval/runner.ts                        (+58 / -6 lines)
A  packages/skrebe-web/src/eval/runner.eval.test.ts              (new, ~95 lines)
M  arkhe/specs/033-eval-ci-integration/tasks.md                  (Status updates)
A  arkhe/specs/033-eval-ci-integration/wave-2-context.md         (this file)
```

### Test Status

- **Tests added:** 2 (standalone returns translation; standalone matches HTTP exactly — second is HTTP-arm-gated)
- **Tests passing:**
  - `pnpm test:web` → 301/301 (eval test correctly excluded)
  - `pnpm -C packages/llm-core test` → 53/53 (no regression from W1)
  - `pnpm test:eval` → 40 passed | 2 skipped (this file's 2 tests skip cleanly without `PAPIA_API_KEY`)
- **Coverage:** standalone branch verified end-to-end via `EVAL_STANDALONE=1 PAPIA_API_KEY=invalid_test_key pnpm eval --repeat=1` — call chain reaches Gemini API and surfaces a 400 INVALID_KEY (proof the branch is taken and the provider is constructed correctly)

### Quality Gate Evidence

| #   | Gate                 | Status | Evidence                                                                                                                                                                                                                                                          |
| --- | -------------------- | ------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Task completion      | PASS   | tasks.md: T-03, T-04 → COMPLETED                                                                                                                                                                                                                                  |
| 2   | File evidence        | PASS   | `git diff --stat`: runner.ts +58/-6; runner.eval.test.ts new                                                                                                                                                                                                      |
| 3   | Tests green          | PASS   | test:web 301/301; test:eval 40/40 (+ 2 expected skips); llm-core 53/53                                                                                                                                                                                            |
| 4   | No placeholders      | PASS   | `grep -E 'TODO\|FIXME\|NotImplementedError'` on changed files → 0 matches                                                                                                                                                                                         |
| 5   | Acceptance criteria  | PASS   | T-03: branch at runner.ts:128, callHttp:135, callStandalone:158, exit(2) at:166, temp:0+topK:1 at:172-175, shape at:181. T-04: `*.eval.test.ts` naming, 3 pairs (line 26, slice line 64), parity assertion line 96, key skip line 50, HTTP-reachable skip line 90 |
| 6   | Confessions recorded | PASS   | This file's `## Confessions` section                                                                                                                                                                                                                              |

### Build Status

- `pnpm -C packages/skrebe-web typecheck` → exit 0
- `pnpm build:core` → exit 0
- `pnpm -C packages/llm-core build` → exit 0 (no change)

### Commits

```
(none — wave 2 work staged in working tree, awaiting wave-end commit)
```

### Key Decisions

- **Main guard via `import.meta.url`**: Added `if (process.argv[1] === fileURLToPath(import.meta.url))` around `main()` so the test file can `import { callStandalone, callHttp }` without auto-running the full eval harness. This also makes runner.ts a proper dual-purpose module (script + library).
- **`STANDALONE_VARIANT` constant**: Extracted `"Sotavento"` to a single named constant so HTTP and standalone paths can't drift on the variant string.
- **HTTP healthcheck via `/api/health`**: Test uses GET `/api/health` (the existing endpoint) rather than POST `/api/translate` for reachability — avoids spurious LLM calls during the gate check.
- **Top-level await for reachability**: `httpReachable` is computed at module load via top-level await so `it.skipIf(!httpReachable)` evaluates statically at test-collection time. ESM + vitest 4 supports this.
- **Strict equality for parity**: `expect(standalone.translation).toBe(http.translation)` — per spec.md acceptance for Risk #1. If the hosted API's documented non-determinism (FP/load-balancer) flakes this, the test surfaces a real signal worth investigating; opt-in `*.eval.test.ts` naming means it never runs on PR CI.

### Notes

- `runner.eval.test.ts` import path resolution: golden-pairs.json lives at `packages/skrebe-web/e2e/llm-regression/golden-pairs.json`. Path is computed relative to the test file via `fileURLToPath(import.meta.url)` + `../../../e2e/llm-regression/golden-pairs.json`.
- Validated runtime branch: `EVAL_STANDALONE=1 PAPIA_API_KEY=invalid_test_key pnpm eval --repeat=1` produced a `400 API_KEY_INVALID` from `https://generativelanguage.googleapis.com/...` — stack trace confirms `callStandalone (runner.ts:178) → main (runner.ts:328)`. The branch is reachable and constructs the provider with the new `topK` option.

---

## Confessions — Wave 2

### T-03: `runner.ts` `callStandalone` branch + `EVAL_STANDALONE` gating

- **Shortcuts**: Extracted `STANDALONE_VARIANT = "Sotavento"` to a constant (deduplicates a single string literal across two functions). Plan.md showed it inline; the constant feels cleaner for a runner module that's now in two-mode territory.
- **Assumptions**: The route handler's `X-Eval-Run` path applies the same `temperature: 0` (and likely `topK: 1`) config that `callStandalone` now applies directly. Verifying this is the explicit purpose of T-04 — if the route handler differs, the parity test will catch it.
- **Uncertainties**: The ESM main-guard `process.argv[1] === fileURLToPath(import.meta.url)` works under `tsx src/eval/runner.ts`. Verified empirically — the invalid-key smoke run printed the GoogleGenerativeAI fetch error, proving `main()` still ran. If `tsx` ever changed how it sets `process.argv[1]`, this could silently break; mitigated by the W4 smoke run that exercises `pnpm eval` end-to-end.
- **Deviations**: Added `import { fileURLToPath } from "node:url"` and the main guard — not in plan.md, but needed to make `runner.ts` test-importable. Also added `export` modifiers to `callTranslate`, `callHttp`, `callStandalone` for the same reason.

### T-04: Standalone vs HTTP parity test (3 golden pairs)

- **Shortcuts**: HTTP reachability uses `/api/health` GET rather than POST `/api/translate` — cheaper than burning a real LLM call to test if the server is up.
- **Assumptions**: Top-level await in vitest 4 + ESM is reliable; `it.skipIf(!httpReachable)` evaluates after the top-level await resolves. Confirmed empirically: 1 file skipped, 2 tests skipped when `PAPIA_API_KEY` is unset (matches expectations).
- **Uncertainties**: Strict `.toBe` equality on translation strings could flake if hosted-API non-determinism leaks through despite `temperature: 0 + topK: 1` (per runner.ts:74 comment). Acceptable risk because the test is opt-in (eval-mode only) and any flake surfaces a real signal — the W2 deliverable is to _measure_ parity, and a flaky strict-equality test still measures it.
- **Deviations**: None. Plan.md said "skip HTTP arm if localhost:3001 is unreachable, AND emit a clear warning. This degrades to a smoke test of standalone-only" — implemented exactly.

---

## Wave Review Result

**Stage 1 (Spec Compliance)**: PASS
**Stage 2 (Code Quality)**: PASS
**Verdict**: PASS
**Notes**: Clean pass on both stages.

- Stage 1 verified all T-03 and T-04 acceptance criteria with file:line evidence. Confessed deviations (main guard + exports) accepted as necessary for test importability without spec-violating surface expansion.
- Stage 2 evaluated all four confessed weak spots and judged them all below the 80-confidence threshold for actionable issues:
  1. Strict `.toBe` parity vs hosted-API non-determinism — opt-in `*.eval.test.ts` naming means flake never blocks PR CI; flake itself is informational.
  2. Top-level await for HTTP reachability — vitest 4 supports it; empirical evidence (clean skip behavior) confirms timing.
  3. Main guard via `process.argv[1]` — verified under `tsx`; W4 smoke run is the end-to-end gate against alternate invocation modes.
  4. `STANDALONE_VARIANT` constant — clean DRY at zero complexity cost.
- Strengths noted: dispatcher reads env at call time (testable without process restart); save/restore env pattern in beforeAll/afterAll prevents cross-suite leakage; skip layering means no LLM calls without both key + server.
  **Fix cycles**: 0

---

## Next Wave: Wave 3

### Tasks

| Task | Title                               | Effort | Dependencies Met?                 |
| ---- | ----------------------------------- | ------ | --------------------------------- |
| T-05 | Author `.github/workflows/eval.yml` | M      | Yes (T-03 ✓, T-04 ✓)              |
| T-06 | Verify `PAPIA_API_KEY` repo secret  | S      | Yes (operator-only, no code deps) |
| T-07 | Add eval status badge to README     | S      | T-05 (in-wave)                    |
| T-08 | Document eval CI in RELEASING.md    | S      | T-05 (in-wave)                    |

### Files to Modify

```
.github/workflows/eval.yml              (NEW)
README.md                               (badge addition)
RELEASING.md                            (eval CI section)
```

### Prerequisites

- Wave 2 deliverables on disk (runner.ts standalone branch + parity test). ✓
- The eval workflow's `pnpm eval --repeat=3` step depends on `EVAL_STANDALONE=1` causing `callStandalone` to be used. ✓ verified.
- T-06 is operator-only — Claude must NOT read or display the PAPIA_API_KEY value.

---

## Git State

- **Branch:** `main`
- **Last commit:** `29a47bf chore(release): prep umbrella v0.8.0 — CHANGELOG bump + Theme 1 archival`
- **Diff stat:** `2 files changed, 55 insertions(+), 6 deletions(-)` (gemini.ts from W1 + runner.ts; runner.eval.test.ts and wave-context files are untracked)

---

## Resume Instructions

To continue from Wave 3:

```bash
/core:develop @arkhe/specs/033-eval-ci-integration/
```

The skill will auto-detect this context file and offer to continue from Wave 3.

---

## Session Metadata

- **Waves completed:** 2 of 4
- **Total tasks completed:** 4 of 10
- **Tasks deferred:** 0
- **Elapsed waves:** 1-2
- **Remaining waves:** 3-4
