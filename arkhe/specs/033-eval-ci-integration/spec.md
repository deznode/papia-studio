# Eval CI Integration Specification

**Spec ID:** 033-eval-ci-integration
**Status:** Shipped — 2026-05-05
**Created:** 2026-05-04
**Stage:** Stage 2 of multi-session arc (`~/.claude/plans/tingly-hugging-donut.md`)

---

## Summary

Wire the existing `pnpm eval` harness into GitHub Actions so prompt, wordlist, and translation regressions surface automatically against the 18-pair golden baseline (currently pinned 16/18 in `arkhe/eval/gemini-2.5-flash-baseline.json`).

The eval foundation shipped in v0.8.0 (commit `29a47bf`, 2026-05-04) — variance suppression locked, baseline pinned, manual `pnpm -C packages/skrebe-web eval` working against a dev server. Stage 2 closes the loop: regressions block merges and surface on a weekly drumbeat without requiring a developer to run them locally.

---

## Trigger Decision

```yaml
on:
  schedule:
    - cron: "0 9 * * 1" # Weekly drumbeat — Mondays 09:00 UTC
  workflow_dispatch: {} # On-demand pre-release
  pull_request:
    paths:
      - "packages/text-core/src/alupec/**"
      - "packages/skrebe-web/src/services/translate*"
      - "packages/skrebe-web/src/lib/translate-prompt.ts"
      - "packages/skrebe-web/eval/**"
      - "packages/skrebe-web/src/eval/**"
      - "packages/skrebe-web/e2e/llm-regression/**"
      - "arkhe/eval/**"
      - "packages/llm-core/src/prompts/translate-prompt.ts"
      - "packages/llm-core/src/providers/gemini.ts"
```

**Rationale**: nightly burns CI minutes (~~18 hr/yr) and devalues the green tick on quiet days; token cost is irrelevant (~~$3/yr nightly vs ~$0.44/yr weekly). Hybrid hits drift detection (weekly) + active-change detection (path-filtered PR) + escape hatch (workflow_dispatch).

> Path filter expanded vs Phase 0 draft: `llm-core/src/prompts/translate-prompt.ts` and `llm-core/src/providers/gemini.ts` are now under regression watch because the standalone runner depends on them directly.

---

## Functional Requirements

### FR-001: Workflow file with three-trigger matrix

**Description:** Create `.github/workflows/eval.yml` triggered by weekly cron, `workflow_dispatch`, and path-filtered `pull_request`.

**Acceptance Criteria:**

- [ ] Workflow runs on schedule `0 9 * * 1` (Mondays 09:00 UTC)
- [ ] `workflow_dispatch` available from Actions UI
- [ ] PR trigger fires only when paths in trigger list are touched
- [ ] Job name and step names self-documenting (`Run eval against baseline`, `Upload regression artifacts`, `Post PR comment on regression`)

### FR-002: Standalone runner mode (no dev-server dependency)

**Description:** `runner.ts` calls the LLM provider directly when running in CI, eliminating `localhost:3001` dependency and Next.js boot cost.

**Acceptance Criteria:**

- [ ] Runner branches on env var or flag: `EVAL_MODE=standalone` (or equivalent) → calls `createGeminiProvider(apiKey, model, { temperature: 0, topK: 1 }).generate(systemPrompt, userPrompt)` directly
- [ ] Default mode (no env var) preserves existing HTTP path against `localhost:3001` (back-compat for local dev)
- [ ] Standalone mode reads `PAPIA_API_KEY` from env; missing key → exit code 2 with clear error
- [ ] Pair-by-pair output schema unchanged (downstream baseline diff/snapshot logic untouched)

### FR-003: Provider topK parameter for variance suppression parity

**Description:** `@papia/llm-core` `GeminiProviderOptions` accepts `topK` so standalone mode can pin `temperature:0 + topK:1` without going through the `X-Eval-Run` header path.

**Acceptance Criteria:**

- [ ] `GeminiProviderOptions` interface exposes optional `topK?: number`
- [ ] When provided, `topK` is included in `generationConfig` passed to `@google/generative-ai`
- [ ] When omitted, behavior is identical to today (no-op)
- [ ] Unit test asserts `topK` reaches the provider's generation config

### FR-004: Regression detection drives non-zero exit

**Description:** Workflow inherits the runner's existing exit-code semantics; regression on the weekly cron or `workflow_dispatch` run fails the job.

**Acceptance Criteria:**

- [ ] Weekly cron run fails (job exit ≠ 0) on `hasRegressions` (newly-failing pairs OR ALUPEC score drop ≥5 points)
- [ ] `workflow_dispatch` run fails on `hasRegressions`
- [ ] PR-trigger run fails on `hasRegressions` (per [Q-2 decision](#decisions-locked))
- [ ] Job exits 0 when no regressions, even if absolute score drops within tolerance

### FR-005: Artifact upload on every run

**Description:** Job uploads the snapshot JSON and (if present) the diff Markdown via `actions/upload-artifact` on every run.

**Acceptance Criteria:**

- [ ] Artifact name includes run id and trigger source (e.g., `eval-results-pr-1234` / `eval-results-weekly-<run-id>`)
- [ ] Includes `arkhe/eval/runs/<model>-<timestamp>.json` (always)
- [ ] Includes `arkhe/eval/runs/<model>-<timestamp>.json.diff.md` (when regressions exist)
- [ ] Retention: 90 days (`retention-days: 90`)
- [ ] Artifact uploaded even when job fails (`if: always()` on the upload step)

### FR-006: PR comment on regression

**Description:** When a PR-trigger run detects regressions, post the rendered diff Markdown as a PR comment. Clean runs post nothing.

**Acceptance Criteria:**

- [ ] Comment body is the contents of `<snapshot>.diff.md`
- [ ] Comment is upserted (sticky / single comment per PR), not duplicated on subsequent runs
- [ ] No comment posted when `hasRegressions === false`
- [ ] Comment skipped on fork PRs (no `pull-requests: write` permission for forks)

### FR-007: Fork PR safety

**Description:** Fork-originated PRs cannot access `PAPIA_API_KEY` and must skip the eval job entirely.

**Acceptance Criteria:**

- [ ] Eval job has `if: github.event_name != 'pull_request' || github.event.pull_request.head.repo.full_name == github.repository`
- [ ] Skipped fork-PR runs do not block merge (status check is "skipped", not "failed")
- [ ] No log lines exposing the API key value, even truncated

### FR-008: Status badge in README

**Description:** Add a workflow status badge to `README.md` linking to the eval workflow's runs page.

**Acceptance Criteria:**

- [ ] Badge image: `https://github.com/joaquimscosta/papia-studio/actions/workflows/eval.yml/badge.svg?branch=main`
- [ ] Badge links to `https://github.com/joaquimscosta/papia-studio/actions/workflows/eval.yml`
- [ ] Badge placed next to other status badges (or in a "Status" section if none exist)

### FR-009: Documentation update

**Description:** Document the new workflow's purpose, triggers, and on-failure remediation in the existing docs.

**Acceptance Criteria:**

- [ ] Reference added to `RELEASING.md` (or new `docs/skrebe/20-architecture/eval-ci.md`) explaining triggers, baseline location, and how to update the baseline (`pnpm -C packages/skrebe-web eval --update-baseline`)
- [ ] On-failure remediation: how to inspect artifact, when to update baseline vs investigate prompt regression
- [ ] Cross-link from spec 033 status to docs

### FR-010: Smoke test on throwaway branch

**Description:** Before merging eval.yml to main, exercise it on a throwaway branch via `workflow_dispatch` to verify the standalone path, secret access, artifact upload, and PR-comment behavior.

**Acceptance Criteria:**

- [ ] At least one successful `workflow_dispatch` run on a throwaway branch (job exit 0)
- [ ] At least one deliberately regression-inducing run (e.g., perturbed prompt) showing the diff comment posts and the job fails
- [ ] Throwaway branch deleted after verification

---

## Decisions Locked (Phase 1)

| ID  | Decision                         | Resolution                                                                                                     |
| --- | -------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| Q-1 | Weekly cron failure notification | GH default failure email + README status badge                                                                 |
| Q-2 | PR comment policy                | Post diff Markdown comment **only on regression**; sticky/upsert                                               |
| Q-3 | Historical results storage       | Artifact-only, 90-day retention. No `arkhe/eval/history/` directory                                            |
| Q-4 | Cwd-anchor handling in CI        | Workflow step uses `working-directory: packages/skrebe-web`. **No code change** to `baseline.ts`/`snapshot.ts` |

**Scope shrink from Q-4**: `baseline.ts` and `snapshot.ts` move from ENHANCE → REUSE in the matrix. Phase 4 work narrows to `gemini.ts` (FR-003), `runner.ts` (FR-002), and the new `eval.yml` (FR-001 + FR-004..008).

---

## Non-Functional Requirements

- **NFR-1** — CI runtime budget: ≤5 min wall-clock per run on `ubuntu-latest`. (Reference: ~2–3 min observed locally with `--repeat=3`. Standalone mode should be faster — no Next boot.)
- **NFR-2** — Cost budget: ≤$2/year at projected cadence (weekly + ~50–200 PR-triggered runs). At ~$0.009/run × 2,808 weekly + ~200 PR = ~$0.44 + $1.80 = ~$2.24/yr — within margin.
- **NFR-3** — All wall-clock perf assertions in eval-related tests must remain CI-aware (`process.env.CI` gate). CI runners are 3–5× slower than dev Apple Silicon.
- **NFR-4** — No `--no-verify` or `--no-gpg-sign` on commits. Lefthook gitleaks + typecheck must pass.

---

## Constraints & Assumptions

- **C-1** — Variance suppression locked: `--repeat=3` + `temperature: 0` + `topK: 1`. Production translation API stays at `temperature: 0.3`. The `X-Eval-Run` header path (`route.ts:84`) remains intact for the legacy HTTP mode; standalone mode achieves the same via direct `createGeminiProvider` call.
- **C-2** — Baseline pinned at 16/18 in `arkhe/eval/gemini-2.5-flash-baseline.json`. matchesKeyword ortho-equivalence (T-22b) applies during scoring.
- **C-3** — `PAPIA_API_KEY` must exist as a repo secret. Verify via `gh secret list` before merging the workflow.
- **C-4** — Baseline file is committed to repo (`arkhe/eval/gemini-2.5-flash-baseline.json`); no fetch step required in workflow.
- **C-5** — Eval is intentionally a **separate workflow** from `ci.yml` because the trigger matrix differs and the failure modes are independent (LLM regression ≠ build/lint/test failure).
- **C-6** — `--update-baseline` is **never** invoked from CI. Baseline updates are explicit local commits by a developer after deliberate prompt/wordlist changes.

---

## Out of Scope

- Modal Sotavento variant evaluation (single-variant baseline only)
- Multi-model baselines (gemini-2.5-flash only; gemini-2.5-pro / claude eval CI deferred)
- Production rate-limiter + `/api/health` hardening (next-actions #1, separate work)
- ADR-0012 P1 CLI (`@papia/text-cli`) — Stage 4 of the multi-session arc
- LINT-002 MWE-aware linter — Stage 3
- Automatic baseline regeneration / drift correction (manual `--update-baseline` only)

---

## Risks

| Risk                                                                                             | Mitigation                                                                                                                                                           |
| ------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Standalone runner's output diverges from HTTP path output (different model behavior)             | NFR: assert standalone-mode output matches HTTP-mode output for at least 3 golden pairs in a unit test before merging                                                |
| `topK: 1` parity gap — `@google/generative-ai` SDK applies `topK` differently than Vercel AI SDK | FR-003 acceptance test verifies `topK` reaches `generationConfig`; smoke run (FR-010) compares standalone snapshot against baseline that was generated via HTTP path |
| Path filter false negatives — a future file relevant to eval is added but not in the path list   | Mitigated by `workflow_dispatch` escape hatch + weekly cron catching drift; review path list during quarterly housekeeping                                           |
| Fork PR safety regression                                                                        | FR-007 acceptance criterion + runtime check (no API key reference outside `if:` guarded steps)                                                                       |
| PR comment spam if upsert logic breaks                                                           | Use established action (e.g., `marocchino/sticky-pull-request-comment@v2` or `peter-evans/create-or-update-comment@v4` with comment-id lookup)                       |

---

_Architecture and implementation plan: see [plan.md](plan.md) (populated in Phase 2)._
