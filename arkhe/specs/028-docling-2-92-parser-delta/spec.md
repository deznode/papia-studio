# Spec 028 — Docling 2.92 Parser-Delta Investigation

**Status:** Draft (scaffold)
**Created:** 2026-04-29
**Predecessor:** [027-docling-table-structure](../027-docling-table-structure/) (failed; closed with full revert)

---

## Background

Spec 027 attempted an upstream-fix experiment. After full revert, a post-close probe disproved the framing's "rapidocr was the culprit" hypothesis. The actual finding: **Docling 2.92.0 itself parses the dictionary PDF differently than Docling 2.69.1**, regardless of OCR config or table-structure config. Holding all extraction code at HEAD and merely upgrading the lock produces:

- 3,220 entries (vs. HEAD's 3,239 — drops 19)
- 134 `accented_in_english` flags from `verify_entries`
- 4 broken `pnpm test:core` Data Quality Gates in `packages/text-core/src/alupec/wordlist.test.ts`:
  - `should have no unflagged OCR artifacts`
  - `should have no Portuguese calques (não)`
  - `should have no non-ALUPEC accents in word field`
  - `should have no non-ALUPEC accents in variants`

Both probes (`do_ocr=False` and HEAD config with OCR on) produced **identical** output, confirming the delta is in Docling's parser/layout pipeline rather than the OCR step.

Reference probe runs:

- `arkhe/audit/extraction-no-ocr-probe.log`
- `arkhe/audit/extraction-headcfg-on-kept-lock.log`

## Hypothesis Under Test

> One specific transitive package bump within the Docling 2.69.1 → 2.92.0 window introduces the new text-segmentation behavior that produces the regression. The most likely candidates (ordered by suspicion):
>
> 1. `docling-parse` 4.7.3 → 5.10.1 (major-version jump; PDF parser core)
> 2. `docling-core` 2.60.1 → 2.74.1 (data model layer)
> 3. `docling-ibm-models` 3.10.3 → 3.13.2 (layout detector)
> 4. `docling-slim` (newly added sibling)

> Once identified, the response is one of: (a) downstream extraction-code adjustment to handle the new output shape, (b) accept the change and update `wordlist.test.ts` data-quality gates, or (c) stay pinned at Docling 2.69.x indefinitely.

## Success Bar (FR-001 — Investigation Complete)

The investigation is complete when:

1. The specific Docling minor version where the regression first appears is identified (e.g., "introduced in 2.81.0").
2. The specific transitive package responsible is named (e.g., "caused by docling-parse 5.x").
3. The behavioral change is characterized in human-readable terms (e.g., "5.x merges adjacent low-spacing tokens that 4.x kept separate").
4. A decision is made between paths (a)/(b)/(c) above, with rationale.

## Out of Scope

- The multi-column reading-order leakage problem itself (covered by ADR-0011 Phase 0 downstream cleanup; spec 027 closed that path).
- A general Docling-version upgrade policy. This investigation answers "what specifically changed in 2.92" — not "should we be upgrading at all".
- Image-only-PDF support. The probe established the dictionary PDF has a usable text layer; OCR is a no-op for this corpus.

## Constraints

- **Worktree-only**: this work modifies `pyproject.toml` + `uv.lock` repeatedly during bisection. Must run on a separate branch via `git worktree`, not on `main`.
- **Reversibility**: every bisection step must be revertable to HEAD with a single `git checkout --` command; do not commit intermediate-version locks to the bisection branch.
- **Test-gate evidence per step**: each tested version must have both `pytest tests/` and `pnpm test:core` results captured. The latter is the critical signal that pytest alone misses.
- **Time-boxed**: budget ≤4h for the bisection + decision; if the regression is in a transitive that can't be cleanly pinned (e.g., Docling 2.92 hard-requires `docling-parse` 5.x), exit early to path (b) or (c).

## Functional Requirements

| ID     | Requirement                                                                                                                                                       |
| ------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| FR-001 | Reproduce the regression at HEAD config + Docling 2.92.0 (already done; reuse as fixture).                                                                        |
| FR-002 | Test ≥3 intermediate Docling minor versions in the 2.69 → 2.92 range to narrow the introduction point.                                                            |
| FR-003 | Once narrowed to a Docling minor version, identify which transitive package(s) bumped at that release.                                                            |
| FR-004 | If feasible, attempt to pin the suspect transitive at its earlier version while keeping the surrounding Docling release; observe whether `pnpm test:core` passes. |
| FR-005 | Document findings in `result.md` (analogous to spec 027) with the version-by-version test results table.                                                          |
| FR-006 | Recommend a path (a/b/c) with rationale; if (a), prototype the extraction-code adjustment in the worktree before merging back to `main`.                          |

## Key Files (consumers and tools)

- `packages/data-pipeline/pyproject.toml` — version pin manipulated per bisection step
- `packages/data-pipeline/uv.lock` — regenerated per bisection step
- `packages/data-pipeline/src/extract_dictionary.py` — extraction code under test (HEAD-state during bisection; may be modified in path (a))
- `packages/text-core/src/alupec/wordlist.test.ts` — the data-quality gate suite that distinguishes pass/fail
- `packages/data-pipeline/tests/test_extract_dictionary.py` — pytest golden-file (insufficient on its own; the lesson from spec 027)
- `arkhe/audit/extraction-*.log` — pre-existing baseline + probe runs for comparison

## References

- Spec 027 result + post-experiment correction: `arkhe/specs/027-docling-table-structure/result.md`
- ADR-0011 addendum: `docs/adr/0011-typed-variant-fields.md`
- Docling release notes: https://github.com/docling-project/docling/releases
- Docling-parse release notes: https://github.com/docling-project/docling-parse/releases
- Roadmap entry: `arkhe/roadmap/next-actions.md` "User-Added"
