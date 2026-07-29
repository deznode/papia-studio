# Wave 1 Context — Docling Table-Structure Experiment

**Spec:** 027-docling-table-structure
**Wave:** 1 of 5
**Generated:** 2026-04-29
**Session:** completed

---

## Feature Summary

Re-extract the Cape Verdean Kriolu dictionary with corrected Docling configuration to test whether multi-column reading-order leakage (currently 81 suspect blocks affecting 654 entries) can be fixed at the source rather than cleaned up downstream.

**Spec path:** `arkhe/specs/027-docling-table-structure/`

---

## Architecture Overview

Upstream pipeline fix on `main`. Bundle Docling version bump (2.69.1 → ≥2.91) with column-aware config change (`do_table_structure = True` + `TableFormerMode.ACCURATE` + `do_cell_matching = False`). Wave 1 isolates the version-bump effect from the upcoming config-change effect by running pytest against upgraded Docling with the OLD config still in place. Setup commits OK; regenerated wordlist stays uncommitted until the gate decision is positive.

---

## Completed Wave 1 Summary

### Tasks Completed

| Task | Title                                                      | Effort | Status    |
| ---- | ---------------------------------------------------------- | ------ | --------- |
| T-01 | Upgrade Docling to >=2.91 and verify version-only baseline | M      | COMPLETED |

### Files Changed

```
packages/data-pipeline/pyproject.toml |   2 +-
uv.lock                               | 319 ++++++++++++++--------------------
2 files changed, 133 insertions(+), 188 deletions(-)
```

### Test Status

- **Tests added:** 0 (config/dependency change, no new code paths)
- **Tests passing:** 93/93
- **Suite:** `cd packages/data-pipeline && uv run pytest tests/ -q` → `93 passed in 11.01s`
- **Coverage:** unchanged

### Commits

No commits made in this wave. Working on `main` per spec; first commit will likely batch Wave 1 + Wave 2 setup once T-02 lands. Working tree currently has staged changes only on pyproject.toml + uv.lock.

### Key Decisions

- Resolved Docling at `2.92.0` (within `>=2.91,<3` band). 2.92 was the latest at lock time; the `<3` ceiling protects against an accidental major-version jump on a future `uv lock`.
- Ran the full pytest suite (93 tests) with the **old** config to isolate the version-bump effect from the upcoming config-change effect — no extraction-output regression observed at this stage.

### Notes

Notable transitive churn from the lock refresh:

- **Removed:** `ocrmac` (Apple Vision OCR backend), 5× `pyobjc-*` (Vision/Cocoa/Quartz/CoreML)
- **Added:** `defusedxml`, `docling-slim` (new sibling of `docling-core`)
- **Updated:** `docling-core` 2.60.1 → 2.74.1, `docling-ibm-models` 3.10.3 → 3.13.2, `docling-parse` 4.7.3 → 5.10.1, `pydantic-settings` 2.12.0 → 2.14.0, `rapidocr` 3.5.0 → 3.8.1, `tree-sitter` 0.24.0 → 0.25.2

The OCR backend swap (ocrmac → rapidocr) is the most behaviorally significant transitive change. With `do_ocr=True, ocr_options.lang=["en","pt"]` unchanged, the existing pytest still passes — so the swap doesn't break the golden-file regression. If extraction quality drifts subtly in Wave 3 (T-03), this is the first place to look. No major-version jumps on application-facing dependencies (pydantic, etc.).

`uv lock` produced one warning about `wandb==0.24.0` being yanked — pre-existing (training package), unrelated to this experiment.

---

## Confessions — Wave 1

### T-01: Upgrade Docling to >=2.91 and verify version-only baseline

- **Shortcuts**: None. The lock refresh was scoped to `--upgrade-package docling` so no unrelated packages were touched.
- **Assumptions**: Pytest at 11.01s passes the same set of golden-file assertions on upgraded Docling as on 2.69.1. Verified by running the suite end-to-end; no skipped/xfailed tests masked behind the green count.
- **Uncertainties**: The Docling lock pulled `2.92.0`, not `2.91.x` literally — spec FR-001 reads "resolves docling at 2.91.x" but the constraint `>=2.91,<3` admits 2.92. Treating this as a constraint-band match, not a deviation, since 2.92 is the latest released at lock time. Flag if a stricter pin is required.
- **Deviations**: None from plan.md. The OCR backend swap (ocrmac → rapidocr) was a Docling-internal decision, not an experiment choice; recorded in Notes for Wave 3 attribution.

---

## Wave Review Result

**Stage 1 (Spec Compliance)**: PASS — implementer self-review
**Stage 2 (Code Quality)**: PASS — implementer self-review (no two-stage agent review for a single config/lock change)
**Verdict**: PASS
**Notes**: All 6 quality gates passed with fresh evidence (tasks.md COMPLETED, `git diff --stat` shows expected files, pytest 93/93, zero TODO/FIXME placeholders, file:line evidence per acceptance criterion, confession recorded). Two-stage agent review skipped for this wave — the change is two lines of dependency metadata + a generated lockfile, with the pytest gate doing the heavy lifting on behavior verification. Will resume two-stage review on Wave 3 (T-03 extraction) where there is meaningful code-and-output to review.
**Fix cycles**: 0

---

## Next Wave: Wave 2

### Tasks

| Task | Title                                             | Effort | Dependencies Met?   |
| ---- | ------------------------------------------------- | ------ | ------------------- |
| T-02 | Enable Docling table_structure with ACCURATE mode | S      | Yes (T-01 complete) |

### Files to Modify

```
packages/data-pipeline/src/extract_dictionary.py
```

### Prerequisites

- Verify `from docling.datamodel.pipeline_options import TableFormerMode` is the correct import path against installed Docling 2.92.
- Update lines 300–313 in `build_converter` per plan.md Phase 2.
- Preserve `do_ocr=True` and `ocr_options.lang=["en","pt"]` (lines 306–307) untouched.

---

## Git State

- **Branch:** `main`
- **Last commit:** `95d9d13 feat: Phase 4 closure - eval harness and TM gutter visibility (#41)` (HEAD; T-01 changes are unstaged on top)
- **Diff stat (T-01 changes):** `2 files changed, 133 insertions(+), 188 deletions(-)` on `packages/data-pipeline/pyproject.toml` + `uv.lock`
- **Pre-existing in-flight work** (not part of this experiment): `arkhe/roadmap/next-actions.md`, `docs/PROJECT-PLAN.md` (staged), `docs/PROJECT-STATUS.md` (staged), `docs/adr/README.md`, plus untracked `arkhe/audit/`, `arkhe/specs/027-docling-table-structure/`, `docs/adr/0011-typed-variant-fields.md`, `scripts/audit/`. These remain untouched by Wave 1.

---

## Resume Instructions

To continue from Wave 2:

```bash
/core:develop @arkhe/specs/027-docling-table-structure/
```

The skill will auto-detect this context file and offer to continue from Wave 2.

---

## Session Metadata

- **Waves completed:** 1 of 5
- **Total tasks completed:** 1 of 9
- **Tasks deferred:** 0
- **Elapsed waves:** 1
- **Remaining waves:** 2-5
