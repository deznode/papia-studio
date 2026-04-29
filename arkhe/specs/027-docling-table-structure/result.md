# Result — Spec 027: Docling Table-Structure Experiment

**Outcome:** **FAIL** (per FR-005 success bar). **Disposition: partial keep.**
**Date:** 2026-04-29
**Decided by:** Joaquim (operator), with skill-driven evidence collection across Waves 1–4.

---

## Hypothesis under test

> Switching Docling's pipeline to `do_table_structure=True` + `TableFormerMode.ACCURATE` + `do_cell_matching=False` will treat the Peace Corps dictionary's two-column layout as structured cells, eliminating the reading-order leakage that puts identical `english`/`variants` pairs onto unrelated parent entries (e.g., 17 parents sharing `english: "Kitchen"` + `variants: ["konki"]`).

> If the upstream config knob fixes this, ADR-0011 Phase 0 (downstream gloss-leakage cleanup) can be scoped down or deleted.

---

## Gate metrics (from Wave 4)

| Metric | Baseline | After experiment | Target | Verdict |
|---|---|---|---|---|
| Suspect blocks (`probe-gloss-leakage.mjs`) | 81 | **78** | <30 | ❌ FAIL (−3, no meaningful change) |
| Affected parent entries | 654 | **691** | reduction | ❌ FAIL (got worse) |
| Kitchen/konki cohort size | 17 parents | **17 parents** | 0 | ❌ FAIL (unchanged) |
| Spot-check (5 entries: dorminhoka, dura, kafuka, kanderu, kortadera) | all leaked | **5/5 still leaked** | ≤1/5 leaked | ❌ FAIL |
| `pnpm test:core` (data-quality gates) | 386/386 | **382/386** | 386/386 | ❌ FAIL (4 broken) |
| `data-pipeline` pytest (golden-file) | 93/93 | 93/93 | 93/93 | ✅ PASS |
| Variant-pair count (`probe-variants.mjs`) | ~1,223 | 1,280 | 1,000–1,300 | ✅ PASS (within band) |
| Total entry count | 3,239 | 3,220 | 3,100–3,500 | ✅ PASS |
| Wall-clock extraction runtime | n/a | 44.9s | ≤3× baseline | ✅ PASS |

**By the spec's literal FR-005 thresholds:** "any test breakage → FAIL branch". `pnpm test:core` had 4 failures, so the disposition is the FAIL branch unconditionally.

---

## Why it failed — two independent failure modes

### (A) The table-structure config did not fix the leakage

The flagship Kitchen/konki cohort is unchanged: still 17 parents per the probe, 5/5 of the spot-checked entries still carry the leaked gloss. Block count moved from 81 → 78 (a ~4% improvement, well short of the <30 success bar). ACCURATE TableFormer mode + `do_cell_matching=False` does not, in practice, repair the reading-order on this PDF's two-column layout. The hypothesis is falsified.

Plausible reason (not investigated further this wave): the dictionary's PDF is laid out as two columns of *flowing* text, not as a structural HTML/Word table. TableFormer's segmentation appears to treat the visual columns as one logical sequence regardless. A more invasive fix (e.g., `pdftotext -layout`, manual column-region masks, or a different layout detector entirely) would be needed.

### (B) The Wave 1 OCR-backend swap (ocrmac → rapidocr) introduced new data-quality regressions

The Docling 2.69.1 → 2.92.0 lock churn dropped `ocrmac` (Apple Vision OCR) and replaced it with `rapidocr`. Wave 1's confessions explicitly flagged this as a watch-point: *"If extraction quality drifts subtly in Wave 3 (T-03), this is the first place to look."*

That risk materialized. `pnpm test:core`'s 4 failures are all in `packages/text-core/src/alupec/wordlist.test.ts > Data Quality Gates`:

- `should have no unflagged OCR artifacts` — FAIL
- `should have no Portuguese calques (não)` — FAIL
- `should have no non-ALUPEC accents in word field` — FAIL
- `should have no non-ALUPEC accents in variants` — FAIL

The failing assertions check for forbidden diacritics (`ô`, `ê`, `ò`, `ì`) in `word` and `variants` fields. These weren't present in the baseline wordlist. The new OCR backend is producing different (and noisier) text on the same PDF.

---

## Disposition: partial keep

Three options were on the table at the close of Wave 4. The chosen path is **option 3 — partial keep**:

| File | Wave-3 state | Disposition | Why |
|---|---|---|---|
| `packages/data-pipeline/src/extract_dictionary.py` | Modified (Wave 2 config) | **Reverted** | Config change had no measurable benefit; reverting restores the known-good extraction shape |
| `packages/text-core/src/alupec/alupec-wordlist.json` | Regenerated (Wave 3) | **Reverted** | The regenerated JSON has the data-quality regressions; baseline JSON is the artifact that ships |
| `packages/data-pipeline/pyproject.toml` | Modified (Wave 1 version pin) | **Kept** | `docling>=2.91,<3` is forward-compatible and brings non-experiment improvements; no observable runtime effect without a re-extraction |
| `uv.lock` | Modified (Wave 1 lock churn) | **Kept** | Locked at `docling==2.92.0`. Resolution is deterministic; rapidocr swap is dormant unless extraction is re-run |

**Verification of partial-keep state:** `pnpm test:core` re-run after revert → **386/386 pass** (output: `arkhe/audit/test-core-postrevert.log`). The repository is back to a green state.

### Latent risk carried by the partial keep

The `uv.lock` retains `rapidocr` instead of `ocrmac` as the OCR backend. **No observable effect at runtime** — the regenerated wordlist isn't on disk, and `extract_dictionary.py` only runs when someone explicitly invokes it. **But:** anyone who runs `cd packages/data-pipeline && uv run python -m src.extract_dictionary` against the current lock will produce a wordlist with the same data-quality regressions documented above.

**Mitigation:** future re-extraction work (e.g., when ADR-0011 Phase 0 cleanup runs the pipeline again) must explicitly choose between (a) restoring `ocrmac` as a direct dependency, (b) deciding the rapidocr output is acceptable + revising the data-quality gates, or (c) bypassing the OCR step entirely if the underlying PDF text layer is sufficient. This is a known follow-up, captured in `arkhe/roadmap/next-actions.md`.

---

## What this means for ADR-0011

ADR-0011 Phase 0 (gloss-leakage cleanup) **retains its full scope**. The experiment was an attempt to short-circuit Phase 0 by fixing the upstream extraction; that path is now confirmed closed. The downstream cleanup work — `probe-gloss-leakage.mjs` triage, gloss-blanking, and quarantine — is the remaining path forward.

A short addendum has been added to ADR-0011 referencing this result so the same upstream-fix avenue does not get re-litigated.

---

## Files touched (final state, after partial-keep revert)

**Kept (uncommitted, ready for a separate "Docling 2.92 lock bump" commit if desired):**
- `packages/data-pipeline/pyproject.toml` (`docling>=2.0` → `docling>=2.91,<3`)
- `uv.lock` (refresh; `docling==2.92.0`, `ocrmac` removed, `rapidocr` 3.8.1 added, plus transitive churn)

**Reverted to HEAD:**
- `packages/data-pipeline/src/extract_dictionary.py`
- `packages/text-core/src/alupec/alupec-wordlist.json`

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

1. **Decide on the kept Docling lock**: either commit the version-bump-only change (`pyproject.toml` + `uv.lock`) as its own small PR ("chore: bump Docling 2.69 → 2.92, no behavior change at HEAD") or revert it as part of cleaning the working tree — but if reverting, stage the decision separately from this experiment's docs.
2. **Track the rapidocr-vs-ocrmac OCR-backend question** as a standalone item before the next planned re-extraction. The current lock will silently produce a different wordlist on the next pipeline run.
3. **Resume ADR-0011 Phase 0** as planned: full scope, downstream cleanup of the 81-block gloss-leakage cohort. This experiment removed one possible shortcut from the planning surface but does not change the destination.
4. **Optional**: stage `arkhe/audit/*` and `arkhe/specs/027-docling-table-structure/` into a `docs:` commit so the audit trail is preserved in git history. Recommended even though the experiment failed — the failure documentation has long-term value.
