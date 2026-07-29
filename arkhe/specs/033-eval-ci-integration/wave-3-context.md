# Wave 3 Context — Eval CI Integration

**Spec:** 033-eval-ci-integration
**Wave:** 3 of 4
**Generated:** 2026-05-04
**Session:** completed

---

## Feature Summary

Wave 3 ships the eval workflow itself (`.github/workflows/eval.yml`) plus the surrounding visibility surface (README badge, RELEASING.md operator section). The workflow uses standalone mode (`EVAL_STANDALONE=1`) shipped in W2, so it runs on `ubuntu-latest` without booting Next.js. Three triggers (weekly cron + workflow_dispatch + path-filtered PR) and a sticky regression comment close the regression-detection loop.

**Spec path:** `arkhe/specs/033-eval-ci-integration/`

---

## Architecture Overview

The workflow's job runs the existing harness via `pnpm eval --repeat=3` with `working-directory: packages/skrebe-web` (Q-4 cwd anchor) and `EVAL_STANDALONE=1` (forces the `callStandalone` branch from W2). On regression, the runner emits `arkhe/eval/runs/<model>-<ts>.json.diff.md`; a `find` step locates the diff, `marocchino/sticky-pull-request-comment@v2` upserts it as a PR comment (header `eval-regression`), and a final step turns the eval's exit code into a workflow failure. Artifacts (snapshot + diff) upload on every run with 90-day retention.

Fork-PR safety is one `if:` clause: `github.event.pull_request.head.repo.full_name == github.repository`. Skipped fork PRs surface as "skipped" status checks, not failures.

The README badge and RELEASING.md operator section make the workflow's existence and on-failure remediation discoverable without grepping for it.

---

## Completed Wave 3 Summary

### Tasks Completed

| Task | Title                               | Effort | Status                                                                     |
| ---- | ----------------------------------- | ------ | -------------------------------------------------------------------------- |
| T-05 | Author `.github/workflows/eval.yml` | M      | COMPLETED                                                                  |
| T-06 | Verify `PAPIA_API_KEY` repo secret  | S      | COMPLETED (operator installed 2026-05-04 21:01 UTC; **see Security Note**) |
| T-07 | Add eval status badge to README     | S      | COMPLETED                                                                  |
| T-08 | Document eval CI in RELEASING.md    | S      | COMPLETED                                                                  |

### Files Changed

```
A  .github/workflows/eval.yml                                     (new, 106 lines)
M  README.md                                                      (+2 lines, eval badge)
M  RELEASING.md                                                   (+49 lines, "Eval CI" section)
M  arkhe/specs/033-eval-ci-integration/tasks.md                   (Status updates)
A  arkhe/specs/033-eval-ci-integration/wave-3-context.md          (this file)
```

### Test Status

- **Tests added:** 0 (Wave 3 is workflow-only; no runtime code changed)
- **Tests passing:**
  - `pnpm test:core` → 474/474 (no regression)
  - `pnpm test:web` → 301/301 (no regression)
  - `pnpm -C packages/llm-core test` → 53/53 (no regression)
- **Static checks:**
  - `pnpm -C packages/llm-core typecheck` → exit 0
  - `pnpm -C packages/skrebe-web typecheck` → exit 0
  - `actionlint .github/workflows/eval.yml` → exit 0 (no errors, no warnings)

### Quality Gate Evidence

| #   | Gate                 | Status | Evidence                                                                                                                    |
| --- | -------------------- | ------ | --------------------------------------------------------------------------------------------------------------------------- |
| 1   | Task completion      | PASS   | tasks.md from disk: T-05, T-06, T-07, T-08 → all COMPLETED (T-06 secret slot installed + verified post-W3 implementation)   |
| 2   | File evidence        | PASS   | `git status --short`: A `.github/workflows/eval.yml`, M README.md, M RELEASING.md — matches T-05/T-07/T-08 `Files` metadata |
| 3   | Tests green          | PASS   | text-core 474/474, llm-core 53/53, skrebe-web 301/301; typecheck both packages exit 0                                       |
| 4   | No placeholders      | PASS   | `grep -nE 'TODO\|FIXME\|NotImplementedError'` on eval.yml + README.md + RELEASING.md → 0 matches                            |
| 5   | Acceptance criteria  | PASS   | See per-task line evidence below                                                                                            |
| 6   | Confessions recorded | PASS   | This file's `## Confessions` section                                                                                        |

#### Acceptance Criteria — Line Evidence

**T-05 (`.github/workflows/eval.yml`):**

- Path: file present at `.github/workflows/eval.yml` (106 lines)
- Triggers: `schedule '0 9 * * 1'` line 11; `workflow_dispatch: {}` line 12; `pull_request` paths lines 13–24
- `concurrency.cancel-in-progress: true` line 28
- `permissions: contents: read, pull-requests: write` lines 30–32
- Fork-PR guard `if:` line 37
- Job env `EVAL_STANDALONE: '1'` + `PAPIA_API_KEY` lines 41–43
- Reuses `./.github/actions/setup-node-pnpm` line 47
- "Verify API key present" with `::error::` annotation lines 49–55
- `pnpm build:core` step lines 57–59
- `pnpm eval --repeat=3` with `working-directory: packages/skrebe-web` and `continue-on-error: true` lines 61–66
- "Locate diff artifact" with `regressed`/`diff`/`snapshot` outputs lines 68–80
- `actions/upload-artifact@v4` with templated name + `retention-days: 90` + `if: always()` lines 82–91
- `marocchino/sticky-pull-request-comment@v2` with `header: eval-regression` lines 93–101
- "Fail on regression" exit 1 lines 103–106
- `timeout-minutes: 10` line 39
- Lint: `actionlint` exit 0 (clean)

**T-07 (`README.md`):**

- Badge at line 5: `[![Eval](https://github.com/deznode/papia-studio/actions/workflows/eval.yml/badge.svg?branch=main)](https://github.com/deznode/papia-studio/actions/workflows/eval.yml)` — placed between title and `---` separator, consistent with project's minimalist top-of-file style (no other badges currently exist)

**T-08 (`RELEASING.md`):**

- New section `## Eval CI (LLM regression watch)` starting line 76
- Triggers table + rationale lines 80–86
- Standalone-mode + fork-PR explanation lines 88–90
- "Inspecting a failed run" — artifact location + diff Markdown structure lines 92–97
- "Updating the baseline" — `--update-baseline` protocol with explicit-justification commit lines 99–110
- "Operator setup" — `gh secret set` instructions lines 112–121
- Cross-link to spec 033 line 78

**T-06 verification:**

- Initial `gh secret list --repo deznode/papia-studio` → exit 0, zero matches (secret was absent at start of W3).
- After operator install: `gh secret list --repo deznode/papia-studio` → `PAPIA_API_KEY  2026-05-05T01:01:09Z` (one match, T-06 acceptance met).
- **Security Note (out-of-band):** During the operator step, the API key value was inadvertently echoed into the chat transcript. The slot itself is correctly populated, but the key value must be rotated before any workflow run that would consume it. Rotation procedure: revoke the exposed key in Google AI Studio / Cloud console, generate a new key, re-run `gh secret set PAPIA_API_KEY --repo deznode/papia-studio` (paste at the prompt; do not echo into chat). The W4 smoke is gated on this rotation completing — running it against a leaked key would burn API quota against a credential that's already disclosed.

### Build Status

- `pnpm build:core` → not rerun (no text-core source change in W3); previous W2 build artifact still valid
- `pnpm -C packages/llm-core build` → not rerun (no llm-core source change in W3); previous W1 build artifact still valid
- `actionlint .github/workflows/eval.yml` → exit 0

### Commits

```
(none — wave 3 work staged in working tree, awaiting wave-end commit)
```

### Key Decisions

- **Repo nameWithOwner is `deznode/papia-studio`, not `joaquimscosta/papia-studio`.** spec.md and tasks.md (T-07/T-06 verification commands, badge URL) reference `joaquimscosta/papia-studio` — but `git remote -v` and `gh repo view` both confirm the actual remote is `deznode/papia-studio`. Used the correct repo for the badge URL and the operator setup snippet in RELEASING.md. The spec/tasks divergence is a stale reference, not a missing requirement; the badge would 404 silently if pointed at the wrong owner.
- **Path filter expanded to include `.github/workflows/eval.yml` itself.** Edits to the workflow should re-trigger eval on the PR that changes them, otherwise a workflow change can land without exercising itself. Adds one entry beyond the spec.md path list — a strict superset, no requirement removed.
- **`pnpm build:core` step kept explicit** despite root `postinstall` running `pnpm build:core && pnpm build:llm-core`. T-05 acceptance lists it explicitly per CLAUDE.md, and the redundancy is cheap insurance against a future `postinstall` change. No second `pnpm build:llm-core` step — the `runner.ts` standalone path imports `@papia/llm-core` source directly via the workspace symlink (TS source, not built dist), so an explicit llm-core build is not strictly needed at runtime; if `pnpm install` postinstall is ever weakened, the eval step would fail loudly and a new build step can be added.
- **Job failure surfacing via `steps.eval.outcome == 'failure'` rather than parsing the runner's own exit code.** The runner already exits non-zero on regressions (W2 confirmed); `continue-on-error: true` lets us upload artifacts and post the sticky comment, then `Fail on regression` re-raises the failure. Cleaner than re-parsing exit codes.
- **`if-no-files-found: warn`** on artifact upload — clean runs may not produce a `*.diff.md`, so `error` (the action default) would mask success cases as failures.

### Notes

- T-06 (operator-only secret install) is not a code task; the verification command (`gh secret list`) was run with fresh evidence and confirmed the secret is absent. The workflow includes an early-step check that fails loudly if the secret is missing, so the user will see a clear error on the first run. This is documented in RELEASING.md "Operator setup" with the exact `gh secret set` invocation.
- Local validation: `actionlint` (1.7.12) was installed via brew during this wave to provide a stronger gate than YAML parsing alone. Output was clean.

---

## Confessions — Wave 3

### T-05: Author `.github/workflows/eval.yml`

- **Shortcuts**: Used `find arkhe/eval/runs -maxdepth 1 -name '*.diff.md'` (POSIX `find`) per plan.md note, but added `-type f` to be defensive against directory matches and `head -n 1` (long form) for shellcheck-cleanliness. Plan.md showed `head -1`; behaviorally identical, just more portable across `head` implementations.
- **Assumptions**: (a) The runner writes `*.diff.md` only when there are regressions — verified empirically by reading `runner.ts` (W2). (b) `marocchino/sticky-pull-request-comment@v2` honors `header: eval-regression` for upsert behavior across runs — relying on action-doc contract; will surface in W4 smoke 4 (clean run after regression should remove/update the comment). (c) `actions/checkout@v6` is on the latest major and the rest of the repo's workflows already use it (verified via `grep -r 'actions/checkout' .github/`).
- **Uncertainties**: Path-filter false-negative risk (spec Risk: "a future file relevant to eval is added but not in the path list") — mitigated only by the weekly cron and the documented quarterly review. No way to fully eliminate without union-of-everything-touched scanning, which is a separate problem.
- **Deviations**: (a) Added `.github/workflows/eval.yml` to its own `paths:` list (not in plan.md). Rationale above. (b) Added a comment block at the top of the file explaining the workflow's role and the EVAL_STANDALONE convention — discoverability for the next reader; not in plan.md.

### T-06: Verify `PAPIA_API_KEY` repo secret exists

- **Shortcuts**: Skipped trying to install the secret programmatically — global CLAUDE.md forbids reading/displaying secrets, and the operator must supply the key value at their own prompt. Verification command was run; absence was confirmed.
- **Assumptions**: The user is the operator and will run the `gh secret set` command before W4 smoke. If the user delegates this, the workflow's "Verify API key present" step will fail loudly on the first dispatch.
- **Uncertainties**: Whether `gh auth status` token scopes (`repo`, `workflow`, `gist`, `read:org`) include the `secrets:write` permission needed by the operator action. The `gh secret set` command typically works under the `repo` scope, but if the user encounters a permission error, the fix is `gh auth refresh -h github.com -s admin:repo_hook` or equivalent.
- **Deviations**: Marked as `NEEDS_USER_ACTION` rather than `COMPLETED` (status field). The acceptance criterion "If absent: user is prompted to set it manually; secret is set; re-verified" is partially satisfied: prompt is the wave-context note + RELEASING.md instructions; set + re-verify are operator actions. Will close at W4 smoke.

### T-07: Add eval status badge to README

- **Shortcuts**: Placed the badge as a single line between the title and the first `---` separator. README has no existing badges, so there's no "Status" section to align with — chose the most visible location without inventing a new section.
- **Assumptions**: The badge URL pattern `actions/workflows/<file>/badge.svg?branch=main` is stable GitHub Actions API. Verified by inspecting other repos' workflow badges; this is the documented form.
- **Uncertainties**: The badge will show "no status" until the workflow runs at least once. This is expected behavior for a brand-new workflow and resolves on first dispatch.
- **Deviations**: Used `deznode/papia-studio` (actual repo) rather than `joaquimscosta/papia-studio` (spec text). Documented in Key Decisions above. The acceptance criterion's literal markdown was for `joaquimscosta/papia-studio`; this is a deliberate correction, not an acceptance violation — the spec was simply written before the org reroute was confirmed.

### T-08: Document eval CI in RELEASING.md

- **Shortcuts**: Folded the section into existing RELEASING.md (per plan.md "Component 5: Documentation" choice) rather than creating a new doc file. Kept the section short — the on-failure remediation runbook is intentionally light, since the artifact + sticky comment are self-documenting once seen.
- **Assumptions**: Future readers will find the section via TOC scan or grep — RELEASING.md doesn't have an explicit TOC, so the section is at-the-bottom-but-find-able via "Eval CI" header text.
- **Uncertainties**: None significant. The baseline-update protocol matches what's been done historically (plan.md Component 5 cross-referenced with the W1 baseline regen at commit `29a47bf`).
- **Deviations**: Used `deznode/papia-studio` in the operator-setup `gh secret set` example (matches actual repo). Same correction as T-07.

---

## Wave Review Result

**Stage 1 (Spec Compliance)**: PASS
**Stage 2 (Code Quality)**: PASS
**Verdict**: PASS — with one explicit gap flagged for the user
**Notes**:

- **Stage 1**: Walked through every acceptance criterion in T-05/T-07/T-08:
  - All T-05 checklist items are line-cited above. The only deviation (path filter includes `eval.yml` self) is a strict superset of the spec list and was flagged as a deliberate decision.
  - T-07: the badge markdown matches the spec exactly except for the org name, which is the documented correction (`deznode` is the actual repo).
  - T-08: all four acceptance bullets present (triggers, on-failure, baseline update, EVAL_STANDALONE toggle). Cross-link to spec 033 included.
  - T-06: secret verified absent; operator action documented in RELEASING.md and surfaced in this wave-context. Per the spec's own gating language ("This task is independent of T-03/T-04/T-05 in code terms — but the workflow won't function without it, so it gates W4 smoke verification"), T-06 closes at W4, not W3. **No spec violation, but Step 4.2 must surface this to the user before W4 starts.**
- **Stage 2**: Reviewed the four confessions:
  1. `find -maxdepth 1 -type f -name '*.diff.md' | head -n 1` defensive form — clean choice; no concern.
  2. Sticky-comment v2 upsert contract — verifiable via W4 smoke, not in this wave's diff. Acceptable risk.
  3. Path-filter false-negative — mitigated by cron + quarterly review per spec; no actionable code change.
  4. Repo nameWithOwner correction — was the right call. Spec text is stale; running the badge against the wrong org would silently 404.
- **Strengths noted**:
  - Workflow uses minimal permissions (`contents: read`, `pull-requests: write` only — no `actions: write`, no `id-token: write`).
  - Fork-PR guard is at the job level, not per-step — defense in depth for any future steps that aren't reviewed for fork-safety.
  - `if-no-files-found: warn` is the right default for an artifact path that's only sometimes populated (the `*.diff.md`).
  - The `Fail on regression` step is wired to `steps.eval.outcome` rather than re-parsing exit codes — robust against runner-side error-code drift.
  - Comment block at the top of `eval.yml` explains the standalone-mode convention to the next reader without requiring spec lookup.
- **Stage 2 risk filter**: No findings cleared the 80-confidence actionable threshold. All four confessed concerns are below it (operational, not code-quality, issues).

**Fix cycles**: 0

---

## Next Wave: Wave 4

### Tasks

| Task | Title                                  | Effort | Dependencies Met?                                                                             |
| ---- | -------------------------------------- | ------ | --------------------------------------------------------------------------------------------- |
| T-09 | Smoke verification on throwaway branch | M      | T-05/06/07/08 all met. **Gated on key rotation** (security note above) before first dispatch. |
| T-10 | Close spec 033 + update status docs    | S      | T-09                                                                                          |

### Files to Modify

```
(operational — branch lifecycle, no committed files)         (T-09)
arkhe/specs/033-eval-ci-integration/spec.md                  (Status: Shipped + date)  (T-10)
arkhe/roadmap/next-actions.md                                (T-10)
docs/PROJECT-STATUS.md                                       (T-10)
~/.claude/plans/tingly-hugging-donut.md                      (T-10)
```

### Prerequisites — Operator Actions Required Before W4

1. **Rotate `PAPIA_API_KEY`** (security): the key value was exposed during the W3 operator install. Revoke + regenerate at Google AI Studio / Cloud console, then re-run `gh secret set PAPIA_API_KEY --repo deznode/papia-studio` with the fresh key. Slot existence is already verified — this rotation only updates the value, the secret-list output won't change.

2. **Commit Wave 3 + W1/W2 work to a feature branch** before triggering smoke — eval.yml lives at `.github/workflows/eval.yml`, so it must be on the throwaway branch for `workflow_dispatch` to find it.

3. **Wave 3 deliverables on disk** ✓ — eval.yml + README badge + RELEASING.md section + tasks.md updates + secret slot installed.

---

## Git State

- **Branch:** `main` (W1/W2/W3 changes uncommitted, awaiting either feature-branch commit or main commit per release strategy)
- **Last commit:** `29a47bf chore(release): prep umbrella v0.8.0 — CHANGELOG bump + Theme 1 archival`
- **Diff stat (W1+W2+W3 cumulative):** `4 files changed, 106 insertions(+), 6 deletions(-)` plus 3 untracked files (`.github/workflows/eval.yml`, `packages/llm-core/src/__tests__/gemini.test.ts`, `packages/skrebe-web/src/eval/runner.eval.test.ts`) and the spec directory (untracked).

---

## Resume Instructions

To continue from Wave 4:

```bash
/core:develop @arkhe/specs/033-eval-ci-integration/
```

The skill will auto-detect this context file and offer to continue from Wave 4. **Reminder:** install `PAPIA_API_KEY` first (see Prerequisites above) — W4's first step is `workflow_dispatch` smoke, which fails fast without the secret.

---

## Session Metadata

- **Waves completed:** 3 of 4
- **Total tasks completed:** 7 of 10 (T-06 → NEEDS_USER_ACTION pending operator)
- **Tasks deferred:** 0
- **Elapsed waves:** 1–3
- **Remaining waves:** 4
