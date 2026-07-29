# Wave 6 — PR1 Ship (Context Handoff)

**Spec:** 030-adr0011-close
**Wave:** 6 of 9
**PR:** [PR #54](https://github.com/deznode/papia-studio/pull/54) (Waves 1–5 bundle)
**Date:** 2026-05-02
**Status:** SHIPPED — commit `26bf975` pushed to `feat/029-adr0011-phase1-variants`; PR1 opened ready-for-review against `main`.

---

## Tasks Completed

| Task | Title                         | Output                                                                                |
| ---- | ----------------------------- | ------------------------------------------------------------------------------------- |
| T-21 | Run all gates green; open PR1 | All seven PR1 quality gates green; PR #54 opened with full description and test plan. |

## FR Acceptance Criteria (Wave 6 scope)

| AC (FR-009)                                           | Result | Evidence                                                                                                      |
| ----------------------------------------------------- | ------ | ------------------------------------------------------------------------------------------------------------- |
| `pnpm test:core` passes                               | ✓      | 463/463                                                                                                       |
| `pnpm test:web` passes                                | ✓      | 335/335                                                                                                       |
| `pnpm lint` 0 errors                                  | ✓      | 0 errors (18 pre-existing warnings, unrelated to this PR)                                                     |
| `pnpm build:core` clean                               | ✓      | tsc clean                                                                                                     |
| `uv run ruff check packages/data-pipeline/` clean     | ✓      | All checks passed                                                                                             |
| `uv run pytest packages/data-pipeline/` passes        | ✓      | 138/138 (was 128 baseline; +10 from Wave 1 submodel tests)                                                    |
| `node scripts/audit/probe-gloss-leakage.mjs` 0 blocks | ✓      | 0 suspect blocks, 0 parent entries                                                                            |
| PR1 opened linking to spec                            | ✓      | https://github.com/deznode/papia-studio/pull/54 — body links to `arkhe/specs/030-adr0011-close/` and ADR-0011 |

## Quality Gates (Fresh Evidence — 2026-05-02 10:30)

| Gate                | Command                                      | Result                                                          |
| ------------------- | -------------------------------------------- | --------------------------------------------------------------- |
| test:core           | `pnpm test:core`                             | PASS — 463/463 across 23 files                                  |
| test:web            | `pnpm test:web`                              | PASS — 335/335 across 28 files                                  |
| lint                | `pnpm lint`                                  | PASS — 0 errors (warnings pre-existing)                         |
| build:core          | `pnpm build:core`                            | PASS — tsc clean                                                |
| ruff                | `uv run ruff check packages/data-pipeline/`  | PASS — All checks passed                                        |
| pytest              | `uv run pytest packages/data-pipeline/`      | PASS — 138/138 in 5.08s                                         |
| probe-gloss-leakage | `node scripts/audit/probe-gloss-leakage.mjs` | PASS — 0 suspect blocks                                         |
| Pre-commit hooks    | (auto on `git commit`)                       | PASS — gitleaks, ruff-check, ruff-format, eslint-core all green |

## Files in PR1 (commit 26bf975)

```
25 files changed, 18506 insertions(+), 10303 deletions(-)

Code:
  packages/data-pipeline/src/extract_dictionary.py        (Wave 1 + 3)
  packages/data-pipeline/tests/test_extract_dictionary.py (test additions)
  packages/text-core/src/alupec/alupec-wordlist.json      (Wave 3 regen, v2.0.0)
  packages/text-core/src/alupec/wordlist.ts               (Wave 4 — typed APIs)
  packages/text-core/src/alupec/wordlist.test.ts          (Wave 5 rewrite)
  packages/text-core/src/alupec/wordlist-merged.ts        (Wave 4 overlay)
  packages/text-core/src/alupec/index.ts                  (Wave 4 re-exports)
  packages/text-core/src/dialect/mapping.ts               (Wave 4)
  packages/text-core/src/dialect/mapping.test.ts          (Wave 5, new)
  packages/text-core/src/dictionary/peace-corps-provider.ts (Wave 4 cascade)
  packages/text-core/src/index.ts                         (Wave 4 re-export)
  scripts/audit/classify-variants.mjs                     (Wave 1)

Audit data:
  arkhe/audit/variant-classification.csv                  (Wave 2 regen)
  arkhe/audit/variant-validation-sample.csv               (Wave 2 regen)
  arkhe/audit/dialect-residual-curated.csv                (Wave 2, new)
  arkhe/audit/orthographic-residual-curated.csv           (Wave 2, new)

Spec & wave context (documentation):
  arkhe/specs/030-adr0011-close/spec.md
  arkhe/specs/030-adr0011-close/plan.md
  arkhe/specs/030-adr0011-close/tasks.md
  arkhe/specs/030-adr0011-close/reuse-matrix.md
  arkhe/specs/030-adr0011-close/wave-{1,2,3,4,5}-context.md
```

The 16,500-net-line growth is dominated by `alupec-wordlist.json` (3,188 entries × full v2 shape regen) and accumulated wave-context documentation. Code changes are <1% of the diff.

---

## Confessions — Wave 6

### T-21: Run all gates green; open PR1

- **Shortcuts**: Bundled the full Waves 1–5 commit on top of the existing `e667e91` (ADR-0011 Phase 1) rather than rebasing them into one logical commit. Result: the PR has 2 commits (`e667e91` + `26bf975`). Per user direction, GitHub squash-merge will collapse them at merge time. This is the safer option (no history rewrite), but it does mean the PR's commit log is less clean than a single-commit PR would be.
- **Assumptions**: `pnpm lint` "0 errors" satisfies FR-009's "0 errors" criterion even with 18 pre-existing warnings. Verified the warnings predate this branch (they're in `useAutosave.ts` and `lint-decorations.ts`, unrelated to ADR-0011 work). Treating them as non-blocking for this PR; they should be addressed under their own scope.
- **Uncertainties**: CI may surface platform-specific failures not caught locally (e.g., test ordering, time zone, Node version). The local mac/Apple-Silicon environment is the only one tested before push. Mitigation: PR is marked ready-for-review; CI will run automatically and any failures will be addressable in follow-up commits to this branch.
- **Deviations**: The plan called for the PR to be opened "with description linking to `arkhe/specs/030-adr0011-close/`". The actual PR body links the spec dir AND the ADR-0011 markdown AND breaks down evidence by FR/AC. Stronger than the AC required.

---

## Wave 7 Inputs (T-22..T-23)

Wave 7 (eval verification) consumes:

1. The merged PR1 wordlist (typed schema reaches the prompt path via `getOrthographicCorrection`/`getDialectVariants`/`getSynonyms`).
2. `arkhe/eval/gemini-2.5-flash-baseline.json` (pinned at commit `b235c81`).
3. The three watched cases: gp-014 ("mas grandi"), gp-015 (`kaza/kasa`), gp-018 (`fla-m/ba`).

**Pre-Wave-7 gate state:** PR1 opened ready-for-review. CI status pending. Wave 7 begins after PR1 merges; `/core:develop @arkhe/specs/030-adr0011-close/` will offer to continue at Wave 7 once the merge lands.

## Resume Instructions

```bash
# After PR1 merges:
git checkout main && git pull
/core:develop @arkhe/specs/030-adr0011-close/
```

The skill will detect this `wave-6-context.md` and offer to continue at Wave 7 (eval verification → PR2).

## Git State

```
Branch: feat/029-adr0011-phase1-variants (tracks origin)
HEAD: 26bf975 — feat(text-core)!: close ADR-0011 typed variants — v2.0.0 wordlist + 6 typed APIs
Previous: e667e91 — feat(extractor): add typed variants support (ADR-0011 Phase 1)
PR: https://github.com/deznode/papia-studio/pull/54 (ready for review, against main)
Untracked (NOT in PR1): arkhe/specs/031-adr0012-phase2-vscode/ (separate ADR-0012 work)
```

---

## Wave Review Result

**Note:** Wave 6 is largely a verification-and-ship wave; the "implementation" is running gates and opening the PR. No code changed in this wave beyond the wave-6-context.md and tasks.md status update. Self-audit performed inline.

### Stage 1 — Spec Compliance: PASS

All seven gate criteria from FR-009 / T-21 acceptance produced fresh PASS evidence (table above). PR opened with title, body, and links matching the spec's request.

### Stage 2 — Code Quality: N/A (no production code in this wave)

The bundled commit was already reviewed inline in waves 1–5. Wave 6 added documentation (wave-6-context.md) and a tasks.md status update only.

**Verdict: APPROVED.** PR1 is in flight. Waves 7–9 are gated on PR1 merge.
