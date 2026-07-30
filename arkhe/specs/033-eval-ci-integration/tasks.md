# Eval CI Integration — Tasks

**Spec:** 033-eval-ci-integration
**Status:** Phase 3 complete
**Created:** 2026-05-04

> Note: throughout this document, "eval" refers to the **LLM evaluation harness** (`pnpm eval`, golden-pair scoring, baseline comparison) — never to JavaScript's `eval()` function. No code in this spec calls JS `eval()`.

---

## Summary

| Wave      | Tasks                  | Total Effort    |
| --------- | ---------------------- | --------------- |
| W1        | T-01, T-02             | 2 × S = ~1h     |
| W2        | T-03, T-04             | M + M = ~4-5h   |
| W3        | T-05, T-06, T-07, T-08 | M + 3×S = ~3-4h |
| W4        | T-09, T-10             | M + S = ~2-3h   |
| **Total** | **10 tasks**           | **~10-13h**     |

---

## Dependency Graph

```mermaid
graph TD
    subgraph W1["Wave 1 - Provider parity (parallel)"]
        T01["T-01: gemini.ts topK option"]
        T02["T-02: gemini topK unit test"]
    end

    subgraph W2["Wave 2 - Standalone runner"]
        T03["T-03: runner.ts callStandalone branch"]
        T04["T-04: standalone vs HTTP parity test"]
    end

    subgraph W3["Wave 3 - Workflow + docs"]
        T05["T-05: .github/workflows/eval.yml"]
        T06["T-06: verify PAPIA_API_KEY secret"]
        T07["T-07: README eval badge"]
        T08["T-08: RELEASING.md eval CI section"]
    end

    subgraph W4["Wave 4 - Smoke + closure"]
        T09["T-09: smoke verification on throwaway branch"]
        T10["T-10: close spec 033 + update status docs"]
    end

    T01 --> T03
    T01 --> T04
    T02 --> T04
    T03 --> T04
    T03 --> T05
    T04 --> T05
    T05 --> T09
    T06 --> T09
    T07 --> T09
    T08 --> T09
    T09 --> T10
```

---

## Wave 1 — Provider topK Extension

### T-01: Add `topK` option to `GeminiProviderOptions`

**Type**: feature
**Priority**: P0
**Effort**: S
**Dependencies**: none
**Wave**: 1
**Status**: COMPLETED
**Files**: `packages/llm-core/src/providers/gemini.ts`

#### Description

Extend `GeminiProviderOptions` with optional `topK?: number` and pass it through to the provider's `generationConfig` when set. Required for standalone evaluation mode to pin `temperature: 0 + topK: 1` for variance suppression parity with the existing `X-Eval-Run` header path.

#### Acceptance Criteria

- [ ] `GeminiProviderOptions` interface has optional `topK?: number` (after `temperature?`)
- [ ] When `topK` is provided, it is included in `generationConfig` passed to `@google/generative-ai`
- [ ] When `topK` is omitted, behavior is identical to today (no `topK` field in `generationConfig`)
- [ ] `pnpm build:core` and `pnpm -C packages/llm-core build` succeed
- [ ] No runtime regression in `pnpm test:web` (route handler still works without `topK`)

#### Technical Notes

- `gemini.ts:8-11` interface; `gemini.ts:46` is the `generationConfig` construction site
- Use conditional spread: `...(options.topK !== undefined && { topK: options.topK })` — avoids `topK: undefined` reaching the SDK
- Don't change the default; production stays at `temperature: 0.3` with no `topK`

#### Verification

```bash
pnpm -C packages/llm-core typecheck && pnpm -C packages/llm-core build
```

**Expected:** exit 0, build artifact reflects new `topK` field in TS declarations.

---

### T-02: Unit test — `topK` reaches `generationConfig`

**Type**: test
**Priority**: P1
**Effort**: S
**Dependencies**: T-01
**Wave**: 1
**Status**: COMPLETED
**Files**: `packages/llm-core/src/__tests__/gemini.test.ts` (new — followed existing `__tests__/` convention)

#### Description

Add a unit test that verifies `topK` passes through to the SDK's `generationConfig` when provided, and is omitted when not. Use a mock for `@google/generative-ai` to capture the config without making a real API call.

#### Acceptance Criteria

- [ ] Test asserts `topK: 1` reaches `generationConfig` when `createGeminiProvider(key, model, { topK: 1 })` is called
- [ ] Test asserts `generationConfig` does NOT contain a `topK` key when `topK` is omitted from options
- [ ] Test asserts `temperature` behaves identically (covers existing path)
- [ ] `pnpm -C packages/llm-core test` passes locally and in CI

#### Technical Notes

- Check if `gemini.ts` already has a sibling test file. If so, extend it; if not, create one.
- Vitest mock for `@google/generative-ai` `GoogleGenerativeAI` constructor; capture `getGenerativeModel` arg or `generationConfig`.
- No live API call — strictly unit-level.

#### Verification

```bash
pnpm -C packages/llm-core test
```

**Expected:** all tests pass, including 2+ new assertions for `topK` behavior.

---

## Wave 2 — Standalone Runner

### T-03: `runner.ts` `callStandalone` branch + `EVAL_STANDALONE` gating

**Type**: feature
**Priority**: P0
**Effort**: M
**Dependencies**: T-01
**Wave**: 2
**Status**: COMPLETED
**Files**: `packages/skrebe-web/src/eval/runner.ts`

#### Description

Refactor `callTranslate` to branch on `process.env.EVAL_STANDALONE === '1'`. The existing HTTP path becomes `callHttp` (unchanged behavior). The new `callStandalone` imports `createGeminiProvider` from `@papia/llm-core/providers` and `buildTranslateSystemPrompt` / `buildTranslateUserPrompt` from `@papia/llm-core/prompts`, then calls the provider directly with `temperature: 0, topK: 1`.

#### Acceptance Criteria

- [ ] `callTranslate(text)` checks `process.env.EVAL_STANDALONE === '1'` and dispatches to `callStandalone` or `callHttp`
- [ ] `callHttp` is the existing implementation, renamed (no behavior change; `localhost:3001` + `X-Eval-Run: 1`)
- [ ] `callStandalone` reads `process.env.PAPIA_API_KEY`; if unset, prints a clear error to stderr and `process.exit(2)` (consistent with existing error exit codes)
- [ ] `callStandalone` returns the same `{ translation, provider, model }` shape as `callHttp`
- [ ] Standalone path uses `temperature: 0` and `topK: 1` (variance suppression locked)
- [ ] `model: "gemini-2.5-flash"` hard-coded for standalone (matches the only baseline we have)
- [ ] `pnpm -C packages/skrebe-web typecheck` passes
- [ ] Without `EVAL_STANDALONE`, default `pnpm eval` still uses HTTP path (back-compat for local dev)

#### Technical Notes

- runner.ts:118-141 is the existing `callTranslate` body — preserve as `callHttp`
- Imports needed:
  ```ts
  import { createGeminiProvider } from "@papia/llm-core/providers";
  import {
    buildTranslateSystemPrompt,
    buildTranslateUserPrompt,
  } from "@papia/llm-core/prompts";
  ```
- Verify those import paths against `packages/llm-core/package.json` `exports` field — if subpath exports aren't configured, import from the package root and access via named exports
- For `userPrompt`, pass `{ glossary: [], userWords: [] }` to match the route's invocation
- Error message for missing key should be actionable: `"EVAL_STANDALONE=1 set but PAPIA_API_KEY is missing. Set the env var or unset EVAL_STANDALONE to use the HTTP path."`

#### Verification

```bash
# Local HTTP path still works (requires dev server)
pnpm -C packages/skrebe-web typecheck
EVAL_STANDALONE=1 PAPIA_API_KEY=invalid pnpm -C packages/skrebe-web eval --repeat=1 2>&1 | head -20
```

**Expected:** typecheck exits 0; standalone run with invalid key produces a clear API error (or rejects parse), proving the branch is taken.

---

### T-04: Standalone vs HTTP parity test (3 golden pairs)

**Type**: test
**Priority**: P0
**Effort**: M
**Dependencies**: T-01, T-02, T-03
**Wave**: 2
**Status**: COMPLETED
**Files**: `packages/skrebe-web/src/eval/runner.eval.test.ts` (new, opt-in via existing eval-test config)

#### Description

Add an opt-in eval-mode test (run with `pnpm test:eval` per existing convention) that proves standalone-mode output matches HTTP-mode output for at least 3 golden pairs under `temperature: 0 + topK: 1`. This is the **mitigation for spec.md Risk #1** (standalone vs HTTP output divergence).

#### Acceptance Criteria

- [ ] Test file follows the existing `*.eval.test.ts` naming convention (per memory: `vitest_eval_test_isolation.md`)
- [ ] Test runs against 3 selected pairs from `golden-pairs.json` (small, deterministic, low API cost)
- [ ] For each pair: invoke standalone path AND HTTP path; assert `translation` strings match exactly
- [ ] Test gated on `PAPIA_API_KEY` presence: if absent, test is skipped with a clear `it.skip` message (no failure on fork PRs / no-key envs)
- [ ] Test honors CI-aware wall-clock budget per `CLAUDE.md` (no hard wall-clock unless gated on `process.env.CI`)
- [ ] Test runs cleanly with `pnpm -C packages/skrebe-web test:eval` against a running dev server

#### Technical Notes

- HTTP path requires dev server. For test isolation, either:
  - (a) Skip HTTP arm if `localhost:3001` is unreachable, AND emit a clear warning. This degrades to a smoke test of standalone-only.
  - (b) Boot the dev server in a `beforeAll` (heavier; complicates CI later).
- **Pick (a)**: parity is best-effort during the eval-test run when both paths are available. CI runs standalone only; local dev can run with both for full parity verification.
- Use a single shared baseline expectation per pair (the `expected` field already in golden-pairs.json) as a sanity floor — even if HTTP isn't available, standalone output should at least pass `scoreGoldenPair` against expected.

#### Verification

```bash
# With dev server running:
pnpm -C packages/skrebe-web dev:web &
sleep 5
EVAL_STANDALONE=1 PAPIA_API_KEY=$PAPIA_API_KEY pnpm -C packages/skrebe-web test:eval
```

**Expected:** parity test reports 3/3 pair matches between standalone and HTTP paths (or skips HTTP arm with a warning if dev server unreachable).

---

## Wave 3 — Workflow + Documentation

### T-05: Author `.github/workflows/eval.yml`

**Type**: feature
**Priority**: P0
**Effort**: M
**Dependencies**: T-03, T-04
**Wave**: 3
**Status**: COMPLETED
**Files**: `.github/workflows/eval.yml` (new)

#### Description

Create the eval workflow with the three-trigger matrix (weekly cron + workflow_dispatch + path-filtered PR), fork-PR safety guard, secret access, sticky regression comment, and 90-day artifact retention. See plan.md "Component 3: `eval.yml` workflow" for the full template.

#### Acceptance Criteria

- [ ] File at `.github/workflows/eval.yml`
- [ ] Triggers: `schedule: '0 9 * * 1'`, `workflow_dispatch`, `pull_request` with paths from spec
- [ ] `concurrency.cancel-in-progress: true`
- [ ] `permissions: { contents: read, pull-requests: write }` — minimal
- [ ] Fork-PR guard: `if: github.event_name != 'pull_request' || github.event.pull_request.head.repo.full_name == github.repository`
- [ ] Job env: `EVAL_STANDALONE: '1'`, `PAPIA_API_KEY: ${{ secrets.PAPIA_API_KEY }}`
- [ ] Reuses `./.github/actions/setup-node-pnpm` composite action
- [ ] "Verify API key present" step fails with `::error::` annotation if `PAPIA_API_KEY` is empty
- [ ] `pnpm build:core` step (text-core must be built before evaluation, per `CLAUDE.md`)
- [ ] `pnpm eval --repeat=3` step with `working-directory: packages/skrebe-web`, `continue-on-error: true`
- [ ] "Locate diff artifact" step writes `regressed`, `diff`, `snapshot` to `$GITHUB_OUTPUT`
- [ ] `actions/upload-artifact@v4` with name templated on event + run-id, `retention-days: 90`, `if: always()`
- [ ] `marocchino/sticky-pull-request-comment@v2` with `header: eval-regression`, only on PR + regression
- [ ] "Fail on regression" step exits 1 if `steps.eval.outcome == 'failure'`
- [ ] `timeout-minutes: 10`
- [ ] YAML lints clean (no `actionlint` errors if available; else manual review)

#### Technical Notes

- Pin marocchino at `@v2` (current major); review before bumping
- `pnpm build:core` is needed because `runner.ts` imports `@papia/text-core` (alupec scoring); without the build, the `dist/` artifacts won't exist
- The composite action `./.github/actions/setup-node-pnpm` already runs `pnpm install --frozen-lockfile` — do not duplicate
- Don't add `--update-baseline` to the eval invocation under any condition (constraint C-6)
- Use `find arkhe/eval/runs -maxdepth 1 -name '*.diff.md'` (not glob) for portability across runners

#### Verification

```bash
# Local lint:
actionlint .github/workflows/eval.yml || echo "Install actionlint to verify locally"
# Or manual review against checklist above
```

**Expected:** YAML parses, no `actionlint` errors, all acceptance criteria above visually confirmed.

---

### T-06: Verify `PAPIA_API_KEY` repo secret exists

**Type**: task
**Priority**: P0
**Effort**: S
**Dependencies**: none
**Wave**: 3
**Status**: COMPLETED
**Files**: (none — repo settings)

#### Description

Confirm `PAPIA_API_KEY` is configured as a repository secret. If absent, prompt the user to set it via `gh secret set PAPIA_API_KEY` (operator action — Claude must NOT read or paste the actual key per global rules).

#### Acceptance Criteria

- [ ] `gh secret list --repo joaquimscosta/papia-studio` includes `PAPIA_API_KEY`
- [ ] If absent: user is prompted to set it manually; secret is set; re-verified

#### Technical Notes

- Operator-only action: per global CLAUDE.md, NEVER read or display API keys. The `gh secret set` invocation, if needed, must be run by the user with the key value supplied at their prompt.
- This task is independent of T-03/T-04/T-05 in code terms — but the workflow won't function without it, so it gates W4 smoke verification.

#### Verification

```bash
gh secret list --repo joaquimscosta/papia-studio | grep PAPIA_API_KEY
```

**Expected:** one matching line.

---

### T-07: Add eval status badge to README

**Type**: task
**Priority**: P2
**Effort**: S
**Dependencies**: T-05
**Wave**: 3
**Status**: COMPLETED
**Files**: `README.md`

#### Description

Add a workflow status badge for `eval.yml` to `README.md`, placed alongside the existing CI badge (or in a Status section if none exists yet).

#### Acceptance Criteria

- [ ] Badge markdown: `[![Eval](https://github.com/joaquimscosta/papia-studio/actions/workflows/eval.yml/badge.svg?branch=main)](https://github.com/joaquimscosta/papia-studio/actions/workflows/eval.yml)`
- [ ] Placement is consistent with existing badge style (e.g., grouped at top, or in Status section)
- [ ] Badge renders correctly after the workflow has at least one run

#### Verification

```bash
grep -F 'workflows/eval.yml/badge.svg' README.md
```

**Expected:** one matching line.

---

### T-08: Document eval CI in RELEASING.md

**Type**: task
**Priority**: P2
**Effort**: S
**Dependencies**: T-05
**Wave**: 3
**Status**: COMPLETED
**Files**: `RELEASING.md`

#### Description

Add a section to `RELEASING.md` documenting the eval workflow's purpose, triggers, on-failure remediation, and baseline update protocol. See plan.md "Component 5: Documentation" for content outline.

#### Acceptance Criteria

- [ ] Section explains the three triggers and the rationale for each (cross-link to spec 033)
- [ ] Documents how to inspect a failed eval run: artifact location (`actions/upload-artifact` UI), structure of the diff Markdown
- [ ] Documents the baseline update protocol: run `pnpm -C packages/skrebe-web eval --update-baseline` locally, commit `arkhe/eval/gemini-2.5-flash-baseline.json` with explicit justification, open a PR for review
- [ ] Mentions the standalone vs HTTP mode toggle (`EVAL_STANDALONE=1`) for developers debugging CI runs locally

#### Verification

```bash
grep -E 'eval(.yml)?|EVAL_STANDALONE|gemini-2.5-flash-baseline' RELEASING.md | head
```

**Expected:** multiple matches confirming the section was added.

---

## Wave 4 — Smoke & Closure

### T-09: Smoke verification on throwaway branch

**Type**: test
**Priority**: P0
**Effort**: M
**Dependencies**: T-05, T-06, T-07, T-08
**Wave**: 4
**Status**: SELECTED
**Files**: (operational — branch lifecycle, no committed files)

#### Description

On a throwaway branch, exercise all three workflow paths to verify standalone mode, secret access, artifact upload, sticky-comment behavior, and fork-PR guard logic.

#### Acceptance Criteria

- [ ] Branch `chore/eval-ci-smoke` (or similar) created from `main` after W3 merge
- [ ] **Smoke 1 — clean run**: `workflow_dispatch` trigger; job exits 0; artifact uploaded; no PR comment (no PR exists yet)
- [ ] **Smoke 2 — clean PR run**: open a draft PR from the smoke branch with no eval-relevant changes; verify PR trigger does NOT fire (paths-filtered)
- [ ] **Smoke 3 — regression PR run**: edit a path on the trigger list (e.g., add a comment to `translate-prompt.ts`) AND deliberately perturb the prompt to induce regression; push; verify PR trigger fires, job fails, sticky comment posted with diff Markdown body
- [ ] **Smoke 4 — restore**: revert the prompt perturbation; verify next push fires another run, job exits 0, sticky comment is updated/removed (sticky-comment v2 with same header upserts)
- [ ] Branch and PR closed/deleted after verification

#### Technical Notes

- Don't merge the smoke branch — it's a verification artifact only
- Smoke 3 perturbation should be obvious (e.g., delete a glossary entry from the system prompt) so the regression is unambiguous and easy to revert
- Capture screenshots / run URLs for the PR description if T-10 closure mentions them

#### Verification

```bash
# After smoke complete
gh run list --workflow=eval.yml --limit=10
```

**Expected:** at least 2 successful runs (smoke 1 + smoke 4) and 1 failed run (smoke 3) within the last hour.

---

### T-10: Close spec 033 + update status docs

**Type**: task
**Priority**: P1
**Effort**: S
**Dependencies**: T-09
**Wave**: 4
**Status**: SELECTED
**Files**: `arkhe/specs/033-eval-ci-integration/spec.md`, `arkhe/roadmap/next-actions.md`, `docs/PROJECT-STATUS.md`, `~/.claude/plans/tingly-hugging-donut.md`

#### Description

Mark spec 033 status as Shipped, update next-actions.md and PROJECT-STATUS.md, and mark Stage 2 complete in the multi-session arc plan.

#### Acceptance Criteria

- [ ] `spec.md` Status: `Shipped` with date stamp
- [ ] `arkhe/roadmap/next-actions.md`: eval CI item moved to "Done" or removed (per its convention)
- [ ] `docs/PROJECT-STATUS.md`: eval CI integration listed under recent shipments
- [ ] `~/.claude/plans/tingly-hugging-donut.md`: Stage 2 marked complete; Stage 3 (LINT-002) flagged as next
- [ ] CHANGELOG entry under `[Unreleased]` if other release-affecting changes will accompany this (optional — eval CI is mostly tooling, may not need a user-facing CHANGELOG line)

#### Verification

```bash
grep -A2 'Status' arkhe/specs/033-eval-ci-integration/spec.md | head -5
grep -i 'eval' arkhe/roadmap/next-actions.md | head
```

**Expected:** spec status reads "Shipped"; eval item moved to Done/removed in next-actions.md.

---

## Notes

### Testing posture (per CLAUDE.md)

- T-02 unit test must remain deterministic (`pnpm test`)
- T-04 parity test uses `*.eval.test.ts` naming so it runs only under `pnpm test:eval` (live LLM, opt-in)
- No hard wall-clock budgets in any test added by this work — gate any perf assertions on `process.env.CI`

### What's intentionally NOT in this breakdown

- Multi-model baseline matrix (single-model only for now)
- Modal Sotavento variant evaluation
- Automatic baseline drift correction
- Production rate-limiter hardening (separate work track)
