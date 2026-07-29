# Wave 2 Context — Docling Table-Structure Experiment

**Spec:** 027-docling-table-structure
**Wave:** 2 of 5
**Generated:** 2026-04-29
**Session:** completed

---

## Feature Summary

Re-extract the Cape Verdean Kriolu dictionary with corrected Docling configuration to test whether multi-column reading-order leakage (currently 81 suspect blocks affecting 654 entries) can be fixed at the source rather than cleaned up downstream.

**Spec path:** `arkhe/specs/027-docling-table-structure/`

---

## Architecture Overview

Upstream pipeline fix on `main`. Wave 2 applies the column-aware Docling config (`do_table_structure=True` + `TableFormerMode.ACCURATE` + `do_cell_matching=False`) on top of Wave 1's version bump. No re-extraction in this wave — that is Wave 3. Behavior verification of the new config is deferred to Wave 4 (T-07 pytest, T-04/T-05 probes against regenerated wordlist).

---

## Completed Wave 2 Summary

### Tasks Completed

| Task | Title                                             | Effort | Status    |
| ---- | ------------------------------------------------- | ------ | --------- |
| T-02 | Enable Docling table_structure with ACCURATE mode | S      | COMPLETED |

### Files Changed

```
packages/data-pipeline/src/extract_dictionary.py | 12 +++++++++---
1 file changed, 9 insertions(+), 3 deletions(-)
```

### Acceptance Criteria — Evidence

- ✅ `pipeline_options.do_table_structure = True` — `extract_dictionary.py:306`
- ✅ `pipeline_options.table_structure_options.mode = TableFormerMode.ACCURATE` — `extract_dictionary.py:307`
- ✅ `pipeline_options.table_structure_options.do_cell_matching = False` — `extract_dictionary.py:308`
- ✅ `TableFormerMode` added to existing Docling imports — `extract_dictionary.py:28` (`from docling.datamodel.pipeline_options import PdfPipelineOptions, TableFormerMode`)
- ✅ Lines for `do_ocr` / `ocr_options.lang` untouched (now `extract_dictionary.py:310-311` after the inserted block)
- ✅ Only `extract_dictionary.py` changed for this task — `git diff --stat` reports `1 file changed`

### Test Status

- **Tests added:** 0 (config change only; behavior gated through Wave 4 T-07)
- **Tests run:** None in this wave; the spec defers pytest to Wave 4 after re-extraction
- **Sanity check:** `uv run python -c "from src.extract_dictionary import build_converter; c = build_converter()"` → `build_converter OK` (module imports cleanly, `TableFormerMode.ACCURATE` accepted by installed Docling 2.92 API)
- **Coverage:** unchanged

### Commits

No commits made in this wave. Per spec, the regenerated wordlist stays uncommitted until the Wave 5 gate decision; Wave 2 + Wave 1 + later waves likely batch into one commit at gate-pass.

### Key Decisions

- **Comment rewritten in place** rather than deleted. Original line 304 said "Table structure OFF — dictionary is flowing columnar text, not bordered tables." The new five-line comment documents the inverted decision, names the leakage cohort being targeted (Kitchen/konki, ~654 entries), and points readers to spec 027 and ADR-0011, plus the `do_cell_matching=False` rationale from Docling Issue #2067. Future readers should not need to spelunk git blame to understand the change.
- **No early pytest** in this wave. The spec gates pytest at Wave 4 (T-07) after re-extraction. Running it here would just re-confirm the Wave 1 baseline since the wordlist isn't regenerated yet — pytest reads the existing JSON.

### Notes

- `TableFormerMode` import path verified before edit: `from docling.datamodel.pipeline_options import TableFormerMode` resolves and `TableFormerMode.ACCURATE` is the correct enum value on Docling 2.92.
- `pipeline_options.table_structure_options` is auto-instantiated by `PdfPipelineOptions()`; no need to construct it explicitly. Confirmed by the `build_converter()` smoke test passing.

---

## Confessions — Wave 2

### T-02: Enable Docling table_structure with ACCURATE mode

- **Shortcuts**: None. Two surgical edits — one import line, one block in `build_converter`. Did not touch `do_ocr` / `ocr_options.lang` per acceptance criterion.
- **Assumptions**: That `pipeline_options.table_structure_options` is auto-initialized by `PdfPipelineOptions()` so direct attribute assignment works. Verified by smoke-running `build_converter()` after the edit — the Pydantic model accepts the assignments without error.
- **Uncertainties**: Whether `do_cell_matching=False` is honored when `mode=ACCURATE`. The Docling docs and Issue #2067 say yes for non-tabular multi-column layouts, but the actual reading-order behavior is only observable after re-extraction in Wave 3 + measurement in Wave 4. If the leakage doesn't drop, the first hypothesis to test is "does ACCURATE mode silently override `do_cell_matching=False`?".
- **Deviations**: None from plan.md. Comment was rewritten in place (per Technical Note's "either update it inline to record the new reasoning or replace it with a short pointer to ADR-0011 / spec 027") rather than replaced with a one-line pointer, because the rewritten comment carries the _why_ — leakage cohort, scale, ADR cross-reference — and a single-line pointer would have been thinner than what readers need.

---

## Wave Review Result

**Stage 1 (Spec Compliance)**: PASS — implementer self-review against the 6 acceptance criteria; all 6 verified with file:line evidence (see above).
**Stage 2 (Code Quality)**: PASS — implementer self-review. Two-stage agent review skipped per Wave 1's plan ("resume two-stage review on Wave 3 (T-03 extraction) where there is meaningful code-and-output to review"). T-02 is a 9-line config change with no behavioral surface beyond what Wave 4 measures — pytest, probes, and spot-check are the actual review.
**Verdict**: PASS
**Notes**: All 6 quality gates passed with fresh evidence (tasks.md COMPLETED, `git diff --stat` shows 1 expected file, smoke test for `build_converter()` succeeds, no TODO/FIXME in the diff, file:line evidence per AC, confession recorded). Will resume two-stage agent review on Wave 3 (T-03 extraction) per the original plan.
**Fix cycles**: 0

---

## Next Wave: Wave 3

### Tasks

| Task | Title                        | Effort   | Dependencies Met?   |
| ---- | ---------------------------- | -------- | ------------------- |
| T-03 | Re-run extraction end-to-end | M (1–3h) | Yes (T-02 complete) |

### Files to Modify

```
packages/text-core/src/alupec/alupec-wordlist.json  (regenerated, NOT committed)
```

### Prerequisites

- Identify the extraction CLI entry-point in `extract_dictionary.py` before running — likely `python -m src.extract_dictionary` from `packages/data-pipeline/` per the module docstring.
- Capture wall-clock time vs. Wave 1 baseline; flag if runtime exceeds ~3× prior.
- Output should be ~3,100–3,500 entries (matches existing pytest assertion) and parse as JSON.
- DO NOT commit the regenerated wordlist — gate decision in Wave 5 chooses keep / partial / revert.

---

## Git State

- **Branch:** `main`
- **Last commit:** `95d9d13 feat: Phase 4 closure - eval harness and TM gutter visibility (#41)` (HEAD; T-01 and T-02 changes are unstaged on top)
- **Diff stat (T-02 changes only):** `1 file changed, 9 insertions(+), 3 deletions(-)` on `packages/data-pipeline/src/extract_dictionary.py`
- **Cumulative experiment diff (T-01 + T-02):** `pyproject.toml`, `uv.lock`, `extract_dictionary.py`
- **Pre-existing in-flight work** (not part of this experiment, untouched by Wave 2): `arkhe/roadmap/next-actions.md`, `docs/PROJECT-PLAN.md` (staged), `docs/PROJECT-STATUS.md` (staged), `docs/adr/README.md`, plus untracked `arkhe/audit/`, `arkhe/specs/027-docling-table-structure/`, `docs/adr/0011-typed-variant-fields.md`, `scripts/audit/`.

---

## Resume Instructions

To continue from Wave 3:

```bash
/core:develop @arkhe/specs/027-docling-table-structure/
```

The skill will auto-detect this context file and offer to continue from Wave 3 (re-run extraction end-to-end).

---

## Session Metadata

- **Waves completed:** 2 of 5
- **Total tasks completed:** 2 of 9
- **Tasks deferred:** 0
- **Elapsed waves:** 2
- **Remaining waves:** 3-5
