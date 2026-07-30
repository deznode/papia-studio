# Wave 5 Context — Docling Table-Structure Experiment

**Spec:** 027-docling-table-structure
**Wave:** 5 of 5
**Generated:** 2026-04-29
**Session:** completed
**⚠ Superseded:** the "partial keep" disposition described below was revised to **full revert** post-close. See `result.md` "Post-Experiment Correction" section. This file is preserved as a historical snapshot.

---

## Feature Summary

Re-extract the Cape Verdean Kriolu dictionary with corrected Docling configuration to test whether multi-column reading-order leakage (currently 81 suspect blocks affecting 654 entries) can be fixed at the source rather than cleaned up downstream.

**Spec path:** `arkhe/specs/027-docling-table-structure/`

---

## Architecture Overview

Wave 5 was the gate decision. Per Wave 4 measurements, the experiment failed both quantitative (78 blocks vs <30 target) and qualitative (Kitchen/konki cohort unchanged) gates, plus broke `pnpm test:core` via a Wave-1 lock-churn side-effect (OCR backend swap). Operator chose partial-keep: revert the experiment-specific files, retain the Docling version bump as a separate forward-compatibility change.

---

## Completed Wave 5 Summary

### Tasks Completed

| Task | Title                                 | Effort | Status                                              |
| ---- | ------------------------------------- | ------ | --------------------------------------------------- |
| T-09 | Gate decision + outcome documentation | M      | COMPLETED (FAIL outcome — partial-keep disposition) |

### Files Changed (this wave)

```
arkhe/specs/027-docling-table-structure/result.md   (new — gate decision artifact)
docs/adr/0011-typed-variant-fields.md               (amended — addendum recording experiment outcome)
arkhe/roadmap/next-actions.md                       (amended — three User-Added items: outcome, rapidocr precondition, lock-disposition decision)
packages/data-pipeline/src/extract_dictionary.py    (REVERTED — git checkout)
packages/text-core/src/alupec/alupec-wordlist.json  (REVERTED — git checkout)
arkhe/audit/test-core-postrevert.log                (new — post-revert verification)
```

### Acceptance Criteria — Evidence

- ✅ `arkhe/specs/027-docling-table-structure/result.md` written with gate metrics, decision (FAIL → partial keep), rationale, and follow-ups
- ✅ Per fail branch: `extract_dictionary.py` and regenerated `alupec-wordlist.json` reverted via `git checkout --`
- ✅ Per partial-keep variation chosen by operator: `pyproject.toml` and `uv.lock` retained (Docling 2.92 version bump survives; rapidocr-swap is dormant until next re-extraction)
- ✅ ADR-0011 amended with a short addendum referencing this experiment so the upstream-fix path is not re-litigated
- ✅ `arkhe/roadmap/next-actions.md` "User-Added" updated with three items: (1) confirming Phase 0 retains full scope, (2) flagging the rapidocr re-extraction precondition, (3) asking for a disposition on the kept lock
- ✅ Tasks status reflects outcome — T-09 COMPLETED with FAIL annotation; partial-keep recorded
- ✅ Post-revert verification: `pnpm test:core` → 386/386 pass (`arkhe/audit/test-core-postrevert.log`)

### Test Status

- **Tests added:** 0
- **Verification run:** `pnpm test:core` post-revert → **386/386 passed**, exit 0. Confirms the partial-keep state is green.
- **No commits** were made by this wave. The operator decides whether and how to commit the kept files (`pyproject.toml` + `uv.lock`) and the spec/audit/ADR artifacts in a future session.

### Commits

None. The experiment runs entirely on `main` per spec; final commit decision belongs to the operator.

### Key Decisions

- **Disposition: partial keep, not full revert.** The spec's literal "fail branch" wanted a full revert of all four experimental files. Operator chose option 3 (revert config + wordlist, keep version pin + lock) because the Docling 2.92 lock has independent forward-compatibility value, and the OCR-regression risk is dormant unless extraction is re-run. The risk is documented and tracked rather than discarded.
- **Did not commit anything.** The spec phrased the success/partial paths as "commit X, Y, Z" but the partial-keep variation requested by the operator straddles both categories. Defaulting to "no commit; operator stages" preserves the operator's freedom to bundle the lock-bump with other related work or to add the rapidocr decision before committing. If we'd auto-committed, the rapidocr precondition (next-actions.md item) would be a follow-on commit anyway.
- **Amended ADR-0011 instead of opening a new ADR.** Per spec Technical Notes: "ADR-0011 amendment is small (a short addendum noting the experiment ran, what was tried, and what changed about Phase 0 scope) — does NOT require a new ADR." The addendum sits above "Author's Notes" and is dated.
- **Kept all `arkhe/audit/` evidence in-tree (untracked).** Post-revert, the log files and CSVs are still on disk; they are valuable failure documentation regardless of commit decision. The next-actions.md follow-up #3 (in result.md) suggests committing them in a `docs:` PR.

### Notes

- Verified post-revert state explicitly with `pnpm test:core` rather than relying on inference. The four originally failing tests (data-quality gates) all pass against the restored baseline wordlist; this confirms the failures were caused by the regenerated JSON, not by anything that survives the partial keep.
- Did not re-run `pnpm test:core` while the regenerated wordlist was on disk; that was already done in Wave 4 T-06 with the same result. Re-running would just re-confirm.
- The `next-actions.md` updates went into "User-Added" rather than the autogenerated section; the file's frontmatter `generated: 2026-04-27, source: /roadmap next` is preserved.

---

## Confessions — Wave 5

### T-09: Gate decision + outcome documentation

- **Shortcuts**: Wrote `result.md` and the ADR addendum from working memory rather than re-deriving the metrics from the audit log files. The metrics in `result.md` are pulled from the figures the wave-4 context already aggregated; verified against the raw run logs at write time. No fabrication, but also not a from-scratch re-read of every CSV row.
- **Assumptions**: That the operator's "option 3" choice means literally what the option text said: revert `extract_dictionary.py`, revert the regenerated wordlist, keep `pyproject.toml` and `uv.lock`. Did not solicit second confirmation before `git checkout` — destructive operation, but explicitly authorized by the menu pick.
- **Uncertainties**:
  - Whether the operator wants the kept-lock to be committed standalone or rolled into a future PR. Left uncommitted to preserve flexibility; flagged as a follow-up in next-actions.md.
  - Whether `arkhe/specs/027-docling-table-structure/` and `arkhe/audit/*` should also be staged. Recommended in `result.md` follow-up #4 but not done — same flexibility argument.
  - Whether the rapidocr-precondition should be a separate spec, an ADR, or just a roadmap item. Defaulted to the lightest weight (roadmap item with cross-references) since no decision has been made; can escalate to ADR when the disposition is taken.
- **Deviations**: Spec's T-09 fail-branch language reads "git checkout on extract_dictionary.py, pyproject.toml, uv.lock" — that is, three files reverted. Operator chose to keep two of those (pyproject.toml, uv.lock). Result.md documents this divergence from the spec language and the trade-off; not silent.

---

## Wave Review Result

**Stage 1 (Spec Compliance)**: PASS — every Wave 5 acceptance criterion verified. Note: the partial-keep disposition is a deliberate operator-authorized deviation from the spec's strict fail-branch language; documented in `result.md` and tasks.md status.
**Stage 2 (Code Quality)**: PASS — only documentation files touched; ADR addendum and result.md are well-formed Markdown with cross-references; next-actions.md follows the file's existing format. No code changes (the only code-adjacent action was `git checkout`, which is the desired outcome, not new code).
**Verdict**: PASS
**Notes**: Two-stage agent review skipped — no new code surface to review; the work is documentation + a destructive-but-authorized git operation already verified by `pnpm test:core` post-revert. Summary phase (Phase 5 of the SDLC skill) is the next step if the operator wants a standalone summary; otherwise this context file is the final artifact.
**Fix cycles**: 0

---

## Experiment Outcome — TL;DR

| Question                                         | Answer                                                                                                                                             |
| ------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| Did the upstream Docling config fix the leakage? | **No.** 78 blocks vs <30 target; Kitchen/konki cohort unchanged.                                                                                   |
| Did anything else regress?                       | **Yes.** Wave 1 lock churn swapped `ocrmac` for `rapidocr`, breaking 4 data-quality tests on the regenerated wordlist.                             |
| What survives the experiment in-tree?            | Docling pin `>=2.91,<3` and the resolved lock at `2.92.0`. Both unstaged-modified, awaiting the operator's commit decision.                        |
| What got reverted?                               | `extract_dictionary.py` config change and the regenerated `alupec-wordlist.json`.                                                                  |
| What's documented for the future?                | `result.md` (full outcome), ADR-0011 addendum (so this isn't re-tried), `next-actions.md` "User-Added" (rapidocr precondition + lock disposition). |
| What does this mean for ADR-0011 Phase 0?        | **Full scope retained.** Phase 0 (downstream gloss-leakage cleanup) was the only path forward; this experiment confirmed it.                       |

---

## Next: Phase 5 (Summary) or Stop

The SDLC skill has one remaining phase (Phase 5: Summary + roadmap update). For a failed experiment, Phase 5 is largely redundant with `result.md`. Operator may:

1. **Run Phase 5** for a standalone session-level summary
2. **Stop here** — `result.md` + ADR addendum + `next-actions.md` updates are the complete record

---

## Git State

- **Branch:** `main`
- **Last commit:** `95d9d13 feat: Phase 4 closure - eval harness and TM gutter visibility (#41)`
- **Modified after partial keep:** `packages/data-pipeline/pyproject.toml`, `uv.lock`, plus pre-existing in-flight work (`arkhe/roadmap/next-actions.md` now also reflects this experiment, `docs/PROJECT-PLAN.md`, `docs/PROJECT-STATUS.md`, `docs/adr/README.md`)
- **Untracked:** `arkhe/audit/` (evidence trail), `arkhe/specs/027-docling-table-structure/` (this experiment's docs), `docs/adr/0011-typed-variant-fields.md` (still pre-existing untracked, now with addendum), `scripts/audit/`
- **Reverted to HEAD:** `packages/data-pipeline/src/extract_dictionary.py`, `packages/text-core/src/alupec/alupec-wordlist.json`

---

## Resume Instructions

This wave closes the experiment. To run the optional Phase 5 summary:

```bash
/core:develop @arkhe/specs/027-docling-table-structure/ --phase=5
```

Or to wrap up via separate flow, the recommended actions are now in `arkhe/roadmap/next-actions.md` "User-Added".

---

## Session Metadata

- **Waves completed:** 5 of 5
- **Total tasks completed:** 9 of 9 (T-09 completed with FAIL outcome and partial-keep disposition)
- **Tasks deferred:** 0
- **Elapsed waves:** 5
- **Remaining waves:** 0
