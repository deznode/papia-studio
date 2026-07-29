# Docling Table-Structure Experiment Component Reuse Matrix

**Spec:** 027-docling-table-structure
**Analysis Date:** 2026-04-28

---

## Summary

| Decision | Count | Components                                                                                        |
| -------- | ----- | ------------------------------------------------------------------------------------------------- |
| REUSE    | 4     | probe-gloss-leakage.mjs, probe-variants.mjs, test_extract_dictionary.py, parse/clean/verify chain |
| ENHANCE  | 2     | extract_dictionary.py build_converter, pyproject.toml docling version                             |
| CREATE   | 0     | —                                                                                                 |

The experiment is a tightly scoped change to the Docling configuration in one Python file plus a `pyproject.toml` version bump. All measurement instruments and downstream parsing logic are reused unchanged.

---

## REUSE - Use Existing As-Is

### probe-gloss-leakage.mjs

**Location:** `scripts/audit/probe-gloss-leakage.mjs`
**Current Purpose:** Detects N≥3 parents sharing the same `(english, variants[])` pair. Outputs `arkhe/audit/gloss-leakage.csv` and prints a summary; current baseline is 81 suspect blocks / 654 affected entries.
**Why Reuse:** This is the measurement instrument for the success bar (<30 blocks). It runs over any wordlist JSON without modification — exactly what we need to compare baseline vs. experimental output.

### probe-variants.mjs

**Location:** `scripts/audit/probe-variants.mjs`
**Current Purpose:** Classifies all variant pairs into `dialect | orthographic | synonym | reject` buckets using phonological rules; current baseline is 1,223 pairs.
**Why Reuse:** Sanity check that Docling isn't silently dropping legitimate variants. A massive change in the pair count or tag distribution would indicate the new extraction broke something other than column-break leakage.

### test_extract_dictionary.py (93 tests, golden-file regression)

**Location:** `packages/data-pipeline/tests/test_extract_dictionary.py:1-734`, especially the golden-file regression at `672-734`
**Current Purpose:** Asserts wordlist JSON shape post-extraction: 3,100–3,500 entries, required words present, no POS prefixes or header leaks.
**Why Reuse:** Catches structural regressions automatically. Will protect us from accidentally breaking the parser when the upstream Docling output shape changes.

### parse_entry_line / clean_entries / verify_entries pipeline

**Location:** `packages/data-pipeline/src/extract_dictionary.py:179-297` (parse), `390-429` (clean), `458-512` (verify)
**Current Purpose:** Downstream of Docling — converts markdown lines to `WordEntry`, strips POS prefixes and header leaks, applies confidence penalties.
**Why Reuse:** This logic is correct given the markdown input shape. The bug is upstream (column-break leakage _into_ the markdown). If Docling emits cleaner markdown, this chain produces a cleaner wordlist with zero changes.

---

## ENHANCE - Extend Existing

### extract_dictionary.py build_converter

**Location:** `packages/data-pipeline/src/extract_dictionary.py:300-313`
**Current Purpose:** Constructs the Docling `DocumentConverter` with `PdfPipelineOptions`. Currently sets `do_table_structure = False` (line 304), `do_ocr = True` (line 306), `ocr_options.lang = ["en", "pt"]` (line 307).
**Enhancement Needed:** Flip `do_table_structure` to `True`, set `TableFormerMode.ACCURATE`, add `do_cell_matching = False`. Add the `TableFormerMode` import.
**Why Enhance:** This _is_ the experiment. The current config treats a two-column dictionary as flowing text — exactly the misuse documented in [docling#2067](https://github.com/docling-project/docling/issues/2067). Replacing the function would discard the OCR config we want to keep.

**Proposed Changes:**

- Line 304: `pipeline_options.do_table_structure = True`
- After 304: add `pipeline_options.table_structure_options.mode = TableFormerMode.ACCURATE`
- After 304: add `pipeline_options.table_structure_options.do_cell_matching = False`
- Update imports near top of file: add `TableFormerMode` to the existing Docling imports
- Lines 306–307 (`do_ocr`, `ocr_options.lang`) unchanged

### pyproject.toml docling version

**Location:** `packages/data-pipeline/pyproject.toml:15`
**Current Purpose:** Declares `docling>=2.0`; resolves to 2.69.1 (uv.lock:757-758).
**Enhancement Needed:** Tighten to `docling>=2.91,<3` and refresh `uv.lock`.
**Why Enhance:** Docling Issue #2067 was opened Aug 2025; fixes may have landed between 2.69 and 2.91. Bundling the version bump with the config change ensures we test against the most recent layout/reading-order improvements.

**Proposed Changes:**

- Line 15: `"docling>=2.91,<3"`
- Run `uv lock --upgrade-package docling` from `packages/data-pipeline/`
- Run `uv run pytest tests/` to confirm 2.91 + old config still passes the golden-file regression _before_ the config change (isolates version effect from config effect)

---

## CREATE - Build New

None. The experiment requires no new components.

---

## Integration Points

| Existing Component                                    | Integration Type                                      | Notes                                                              |
| ----------------------------------------------------- | ----------------------------------------------------- | ------------------------------------------------------------------ |
| Docling library (PdfPipelineOptions, TableFormerMode) | Imported by extract_dictionary.py                     | Version pinned via uv.lock; experiment bumps to ≥2.91              |
| `extract_dictionary.py` `build_converter`             | Internal entry from `extract_dictionary.py` main flow | Called once per extraction run                                     |
| `extract_dictionary.py` → `alupec-wordlist.json`      | Writes output                                         | Regenerated by experiment; golden-file pytest gates the JSON shape |
| `alupec-wordlist.json` → `@papia/text-core`           | Consumed unchanged                                    | If JSON shape regresses, `pnpm test:core` catches it               |
| `alupec-wordlist.json` → audit scripts                | Input for leakage + variant probes                    | Both scripts are read-only consumers of the JSON                   |
