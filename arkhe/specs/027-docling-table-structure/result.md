# Result — Spec 027: Docling Table-Structure Experiment

**Outcome:** **FAIL** (per FR-005 success bar). **Disposition: full revert** (corrected from "partial keep" — see Post-Experiment Correction below).
**Date:** 2026-04-29
**Decided by:** Joaquim (operator), with skill-driven evidence collection across Waves 1–4 plus a follow-up probe.

---

## Post-Experiment Correction (2026-04-29, after initial close)

The original disposition (above the line) was "partial keep — revert config and wordlist, keep `pyproject.toml` + `uv.lock`" on the assumption that the test-breaking regression was caused by the OCR backend swap (`ocrmac → rapidocr`) introduced by Wave 1's lock churn. That assumption was **wrong**.

A follow-up probe ran two extra extractions on the kept lock (`docling==2.92.0`):

| Probe | Config                                        | test:core     | Wordlist                           |
| ----- | --------------------------------------------- | ------------- | ---------------------------------- |
| 1     | `do_ocr=False` (text layer only)              | ❌ FAIL 4/386 | 3,220 entries, identical to Wave 3 |
| 2     | HEAD config (OCR=True, table_structure=False) | ❌ FAIL 4/386 | 3,220 entries, identical           |

The data-quality gates fail **regardless** of OCR/config knobs. The PDF has a usable text layer (175,077 chars extracted with OCR off), so `rapidocr` was effectively a no-op — it only runs on pages without a text layer. **Docling 2.92 itself parses the same PDF differently than Docling 2.69.1**, dropping 19 entries and introducing forbidden diacritics in `variants[]`. Wave 1's 93/93 pytest pass was misleading because pytest does not include the JS-side data-quality gates in `packages/text-core/src/alupec/wordlist.test.ts`.

**Disposition revised to full revert.** `pyproject.toml` (`docling>=2.91,<3` → `docling>=2.0`) and `uv.lock` (`docling==2.92.0` → `docling==2.69.1`) reverted to HEAD via `git checkout --`. Repository state after full revert: `pnpm test:core` 386/386, `pytest` 93/93.

The Docling 2.92 parser delta is now a separate follow-up — see "Follow-ups" below (item 1) and `arkhe/roadmap/next-actions.md` "User-Added".

---

## Hypothesis under test

> Switching Docling's pipeline to `do_table_structure=True` + `TableFormerMode.ACCURATE` + `do_cell_matching=False` will treat the Peace Corps dictionary's two-column layout as structured cells, eliminating the reading-order leakage that puts identical `english`/`variants` pairs onto unrelated parent entries (e.g., 17 parents sharing `english: "Kitchen"` + `variants: ["konki"]`).

> If the upstream config knob fixes this, ADR-0011 Phase 0 (downstream gloss-leakage cleanup) can be scoped down or deleted.

---

## Gate metrics (from Wave 4)

| Metric                                                               | Baseline   | After experiment     | Target       | Verdict                            |
| -------------------------------------------------------------------- | ---------- | -------------------- | ------------ | ---------------------------------- |
| Suspect blocks (`probe-gloss-leakage.mjs`)                           | 81         | **78**               | <30          | ❌ FAIL (−3, no meaningful change) |
| Affected parent entries                                              | 654        | **691**              | reduction    | ❌ FAIL (got worse)                |
| Kitchen/konki cohort size                                            | 17 parents | **17 parents**       | 0            | ❌ FAIL (unchanged)                |
| Spot-check (5 entries: dorminhoka, dura, kafuka, kanderu, kortadera) | all leaked | **5/5 still leaked** | ≤1/5 leaked  | ❌ FAIL                            |
| `pnpm test:core` (data-quality gates)                                | 386/386    | **382/386**          | 386/386      | ❌ FAIL (4 broken)                 |
| `data-pipeline` pytest (golden-file)                                 | 93/93      | 93/93                | 93/93        | ✅ PASS                            |
| Variant-pair count (`probe-variants.mjs`)                            | ~1,223     | 1,280                | 1,000–1,300  | ✅ PASS (within band)              |
| Total entry count                                                    | 3,239      | 3,220                | 3,100–3,500  | ✅ PASS                            |
| Wall-clock extraction runtime                                        | n/a        | 44.9s                | ≤3× baseline | ✅ PASS                            |

**By the spec's literal FR-005 thresholds:** "any test breakage → FAIL branch". `pnpm test:core` had 4 failures, so the disposition is the FAIL branch unconditionally.

---

## Why it failed — two independent failure modes

### (A) The table-structure config did not fix the leakage

The flagship Kitchen/konki cohort is unchanged: still 17 parents per the probe, 5/5 of the spot-checked entries still carry the leaked gloss. Block count moved from 81 → 78 (a ~4% improvement, well short of the <30 success bar). ACCURATE TableFormer mode + `do_cell_matching=False` does not, in practice, repair the reading-order on this PDF's two-column layout. The hypothesis is falsified.

Plausible reason (not investigated further this wave): the dictionary's PDF is laid out as two columns of _flowing_ text, not as a structural HTML/Word table. TableFormer's segmentation appears to treat the visual columns as one logical sequence regardless. A more invasive fix (e.g., `pdftotext -layout`, manual column-region masks, or a different layout detector entirely) would be needed.

### (B) The Wave 1 OCR-backend swap (ocrmac → rapidocr) introduced new data-quality regressions

The Docling 2.69.1 → 2.92.0 lock churn dropped `ocrmac` (Apple Vision OCR) and replaced it with `rapidocr`. Wave 1's confessions explicitly flagged this as a watch-point: _"If extraction quality drifts subtly in Wave 3 (T-03), this is the first place to look."_

That risk materialized. `pnpm test:core`'s 4 failures are all in `packages/text-core/src/alupec/wordlist.test.ts > Data Quality Gates`:

- `should have no unflagged OCR artifacts` — FAIL
- `should have no Portuguese calques (não)` — FAIL
- `should have no non-ALUPEC accents in word field` — FAIL
- `should have no non-ALUPEC accents in variants` — FAIL

The failing assertions check for forbidden diacritics (`ô`, `ê`, `ò`, `ì`) in `word` and `variants` fields. These weren't present in the baseline wordlist. The new OCR backend is producing different (and noisier) text on the same PDF.

---

## Disposition: ~~partial keep~~ → full revert (superseded by Post-Experiment Correction)

> **Note:** The partial-keep disposition described below was the _initial_ close-out decision. It has been **superseded by full revert** following the post-close probe documented above. The text below is preserved for the audit trail. The actual final state is: all four experiment files reverted to HEAD; Docling at 2.69.1.

Three options were on the table at the close of Wave 4. The initially-chosen path was **option 3 — partial keep**:

| File                                                 | Wave-3 state                  | Disposition  | Why                                                                                                                                   |
| ---------------------------------------------------- | ----------------------------- | ------------ | ------------------------------------------------------------------------------------------------------------------------------------- |
| `packages/data-pipeline/src/extract_dictionary.py`   | Modified (Wave 2 config)      | **Reverted** | Config change had no measurable benefit; reverting restores the known-good extraction shape                                           |
| `packages/text-core/src/alupec/alupec-wordlist.json` | Regenerated (Wave 3)          | **Reverted** | The regenerated JSON has the data-quality regressions; baseline JSON is the artifact that ships                                       |
| `packages/data-pipeline/pyproject.toml`              | Modified (Wave 1 version pin) | **Kept**     | `docling>=2.91,<3` is forward-compatible and brings non-experiment improvements; no observable runtime effect without a re-extraction |
| `uv.lock`                                            | Modified (Wave 1 lock churn)  | **Kept**     | Locked at `docling==2.92.0`. Resolution is deterministic; rapidocr swap is dormant unless extraction is re-run                        |

**Verification of partial-keep state:** `pnpm test:core` re-run after revert → **386/386 pass** (output: `arkhe/audit/test-core-postrevert.log`). The repository is back to a green state.

### Latent risk carried by the partial keep

The `uv.lock` retains `rapidocr` instead of `ocrmac` as the OCR backend. **No observable effect at runtime** — the regenerated wordlist isn't on disk, and `extract_dictionary.py` only runs when someone explicitly invokes it. **But:** anyone who runs `cd packages/data-pipeline && uv run python -m src.extract_dictionary` against the current lock will produce a wordlist with the same data-quality regressions documented above.

**Mitigation:** future re-extraction work (e.g., when ADR-0011 Phase 0 cleanup runs the pipeline again) must explicitly choose between (a) restoring `ocrmac` as a direct dependency, (b) deciding the rapidocr output is acceptable + revising the data-quality gates, or (c) bypassing the OCR step entirely if the underlying PDF text layer is sufficient. This is a known follow-up, captured in `arkhe/roadmap/next-actions.md`.

---

## What this means for ADR-0011

ADR-0011 Phase 0 (gloss-leakage cleanup) **retains its full scope**. The experiment was an attempt to short-circuit Phase 0 by fixing the upstream extraction; that path is now confirmed closed. The downstream cleanup work — `probe-gloss-leakage.mjs` triage, gloss-blanking, and quarantine — is the remaining path forward.

A short addendum has been added to ADR-0011 referencing this result so the same upstream-fix avenue does not get re-litigated.

---

## Files touched (final state, after full revert)

**Reverted to HEAD (all four experiment files):**

- `packages/data-pipeline/pyproject.toml` (back to `docling>=2.0`)
- `uv.lock` (back to `docling==2.69.1` with `ocrmac` restored)
- `packages/data-pipeline/src/extract_dictionary.py`
- `packages/text-core/src/alupec/alupec-wordlist.json`

**Verification of full-revert state:** `pnpm test:core` 386/386 passing; `cd packages/data-pipeline && uv run pytest tests/` 93/93 passing; `uv sync` clean.

**Evidence retained (untracked, ready for staging if user wants the audit trail in-repo):**

- `arkhe/audit/extraction-run-wave3.log`
- `arkhe/audit/gloss-leakage.csv` (Wave 4 T-04 output)
- `arkhe/audit/gloss-leakage-run.log`
- `arkhe/audit/variant-probe.csv` (Wave 4 T-05 output)
- `arkhe/audit/variant-probe-run.log`
- `arkhe/audit/test-core-run-wave4.log`
- `arkhe/audit/pytest-wave4.log`
- `arkhe/audit/test-core-postrevert.log`
- `arkhe/specs/027-docling-table-structure/` (this experiment's full trail: spec, plan, tasks, wave-{1..5}-context.md, this result.md)

**Amended:**

- `docs/adr/0011-typed-variant-fields.md` (still untracked at the repo level; addendum added at the bottom)

---

## Follow-ups (for `arkhe/roadmap/next-actions.md`)

> Items 1 and 2 below were rewritten on 2026-04-29 after the Post-Experiment Correction. Items 3 and 4 are unchanged.

1. **Investigate the Docling 2.92 parser delta** — _new follow-up_, replaces the prior "kept lock disposition" and "rapidocr precondition" items (both were premised on the disproved hypothesis that the OCR backend was the culprit). Concrete unknowns: which transitive component (`docling-core` 2.60.1 → 2.74.1, `docling-parse` 4.7.3 → 5.10.1, `docling-ibm-models` 3.10.3 → 3.13.2, or the new `docling-slim` sibling) introduced the layout/text-segmentation change that drops 19 entries and adds forbidden diacritics in `variants[]`. Approach: bisect the version range (lock the four packages at intermediate versions, run extraction + `pnpm test:core` at each step), or read the changelogs/release notes for the relevant 2.69 → 2.92 window. Output: identify the delta and decide between (a) a downstream extraction-code adjustment (different patterns, normalization, layout strategy), (b) accepting the change and updating the JS data-quality gates, or (c) staying on Docling 2.69.x indefinitely. Likely deserves its own spec.
2. **(Removed)** ~~Track the rapidocr-vs-ocrmac OCR-backend question~~ — superseded. The probe confirmed the PDF text layer is sufficient (175,077 chars extracted with `do_ocr=False`); rapidocr never runs on this corpus. This is no longer a precondition for re-extraction. The OCR config can stay at `do_ocr=True` for safety on hypothetical future image-only PDFs.
3. **Resume ADR-0011 Phase 0** as planned: full scope, downstream cleanup of the 81-block gloss-leakage cohort. This experiment removed one possible shortcut from the planning surface but does not change the destination.
4. **(Done)** ~~Stage `arkhe/audit/*` and `arkhe/specs/027-docling-table-structure/` into a `docs:` commit~~ — completed in commit `c28fa11`.
