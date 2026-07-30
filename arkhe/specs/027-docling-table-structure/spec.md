# Docling Table-Structure Experiment Specification

**ID:** 027-docling-table-structure
**Created:** 2026-04-28
**Status:** Reverted

---

## Overview

Re-extract the Cape Verdean Kriolu dictionary with corrected Docling configuration to test whether multi-column reading-order leakage (currently 81 suspect blocks affecting 654 entries) can be fixed at the source rather than cleaned up downstream.

Source plan: `~/.claude/plans/vivid-herding-bentley.md`. ADR-0011 (Proposed) governs the downstream-cleanup fallback if this experiment misses its success bar.

---

## Requirements

### FR-001: Docling version upgrade

**Description:** Pin Docling at ≥2.91.0 (from current 2.69.1) so the experiment runs against the most recent layout/reading-order improvements.
**Acceptance Criteria:**

- [ ] `packages/data-pipeline/pyproject.toml:15` constraint tightened to `"docling>=2.91,<3"`
- [ ] `uv.lock` resolves docling at 2.91.x (verifiable via `grep -A1 'name = "docling"' uv.lock`)
- [ ] `cd packages/data-pipeline && uv run pytest tests/` passes against the upgraded docling _with the existing config unchanged_, isolating the version-bump effect from the config-change effect
- [ ] No unrelated transitive dependency makes a major-version jump (recorded if it does)

### FR-002: Column-aware Docling configuration

**Description:** Modify `build_converter` in `packages/data-pipeline/src/extract_dictionary.py` so the Docling pipeline treats two-column dictionary layout as structured cells rather than flowing text.
**Acceptance Criteria:**

- [ ] `pipeline_options.do_table_structure = True` (was `False` at line 304)
- [ ] `pipeline_options.table_structure_options.mode = TableFormerMode.ACCURATE` set
- [ ] `pipeline_options.table_structure_options.do_cell_matching = False` set (per Issue #2067)
- [ ] `TableFormerMode` import added to existing Docling imports
- [ ] `do_ocr = True` and `ocr_options.lang = ["en", "pt"]` unchanged (lines 306–307)
- [ ] No other files modified by this change (config-only)

### FR-003: Wordlist regeneration

**Description:** Re-run extraction end-to-end against `docs/english-kriolu-dictionary.pdf` with the upgraded Docling and new config, producing a fresh `packages/text-core/src/alupec/alupec-wordlist.json`.
**Acceptance Criteria:**

- [ ] Extraction completes without errors
- [ ] New wordlist JSON is well-formed (parseable, schema matches existing entries)
- [ ] `cd packages/data-pipeline && uv run pytest tests/` passes — golden-file regression at `tests/test_extract_dictionary.py:672-734` confirms entry count is in the 3,100–3,500 band, required words present, no POS prefixes or header leaks
- [ ] `pnpm test:core` passes — text-core consumes the new wordlist without regression
- [ ] Pipeline timing captured (note any slowdown introduced by ACCURATE mode for future reference)

### FR-004: Leakage measurement

**Description:** Run `scripts/audit/probe-gloss-leakage.mjs` and `probe-variants.mjs` against the new wordlist; record metrics relative to the current baseline (81 leakage blocks / 654 affected entries / ~1,200 variant pairs).
**Acceptance Criteria:**

- [ ] `node scripts/audit/probe-gloss-leakage.mjs` runs to completion against the new wordlist
- [ ] Resulting `arkhe/audit/gloss-leakage.csv` and console summary captured for the gate decision
- [ ] `node scripts/audit/probe-variants.mjs` runs to completion; tag distribution and total pair count captured for sanity check
- [ ] Manual spot check on 5 entries from the previous Kitchen/konki block (e.g., `dorminhoka`, `dura`, `kafuka`) — verify their `english` field is now plausible or null (not the leaked "Kitchen")

### FR-005: Decision gate

**Description:** Use the measured metrics to decide whether to merge the experiment, treat it as a partial improvement, or revert.
**Acceptance Criteria:**

- [ ] **Success (<30 leakage blocks)**: experiment branch is mergeable; `arkhe/roadmap/next-actions.md` item #1 updated to note Phase 0 scope is reduced; ADR-0011 amended with the finding
- [ ] **Partial (30–80 blocks)**: new wordlist adopted as baseline; ADR-0011 Phase 0 runs against the residual blocks; outcome documented so future re-runs know the upstream-vs-downstream boundary
- [ ] **Failure (≥80 blocks, or any test breakage)**: revert experiment changes via `git checkout` on the affected files (`extract_dictionary.py`, `pyproject.toml`, `uv.lock`); do not commit the new wordlist; ADR-0011 amended to record that the Docling experiment was tried and didn't pay off (so the question doesn't get re-litigated)
- [ ] Gate decision recorded in `arkhe/specs/027-docling-table-structure/` (e.g., a `result.md` or summary commit) regardless of outcome

---

## Constraints

### Performance

- ACCURATE mode is acceptable to be slower than the current default. Capture timing; flag if extraction time exceeds ~3× current.
- Golden-file pytest must continue to complete within its existing test budget.

### Security

- N/A — purely a data-pipeline experiment; no auth/PII surface touched.

### Compatibility

- The wordlist JSON schema (`{ word, english, variants, pos, dialect, alupec_verified, confidence }` per entry) must remain unchanged. Schema drift would break `@papia/text-core` consumers and is out of scope for this experiment (separately governed by ADR-0011 Phase 1).
- Existing audit scripts (`probe-gloss-leakage.mjs`, `probe-variants.mjs`) must continue to work without modification.

### Dependencies

- Docling 2.91.x must be available on PyPI. No internal forks.
- No new Python dependencies introduced by this change.
- No npm/pnpm dependency changes.

### Risk-bounded execution

- Work directly on `main` (per user direction — no worktree, no feature branch). Rollback strategy is `git checkout` on modified files if the experiment fails.
- Do not commit the regenerated `alupec-wordlist.json` until the gate decision is positive (success or partial). Other artifacts (config change, version bump) can be committed early as setup commits if useful, but the wordlist itself stays uncommitted until the gate clears.
- Keep the `git status` clean of unrelated drift — the existing untracked items (`arkhe/audit/`, `scripts/audit/`, this spec dir, ADR-0011) are expected; new noise should be reviewed before any commit.
