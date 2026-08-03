# Wave 3 — Wordlist Regeneration v2.0.0 (Context Handoff)

**Spec:** 030-adr0011-close
**Wave:** 3 of 9
**PR:** PR1 (Waves 1-6 bundle)
**Date:** 2026-05-02
**Status:** COMPLETE — data-pipeline gates green; test:core fails as expected (Wave 4-5 fixes)

---

## Tasks Completed

| Task | Title                                                                    | Output                          |
| ---- | ------------------------------------------------------------------------ | ------------------------------- |
| T-08 | Update `apply_typed_variants_from_csv` (curation + strip + version bump) | `extract_dictionary.py` updated |
| T-09 | Regenerate `alupec-wordlist.json` v2.0.0                                 | wordlist v2.0.0 produced        |
| T-10 | Verify probe-gloss-leakage clean                                         | 0 suspect blocks                |

## v2 Wordlist Stats

```json
{
  "version": "2.0.0",
  "schema_version": 2,
  "stats": {
    "total_entries": 3188,
    "with_dialect_variants": 42,
    "with_orthographic_variants": 27,
    "with_synonyms": 896,
    "unique_words": 3188
  }
}
```

**FR-003 acceptance criteria:**

| AC                                                                                            | Result                          |
| --------------------------------------------------------------------------------------------- | ------------------------------- |
| Every entry has `dialect_variants: { badiu: string[], sanpajudu: string[] }` (always present) | ✓ 3188/3188                     |
| Every entry has `orthographic_variants: string[]` (always present)                            | ✓ 3188/3188                     |
| Every entry has `synonyms: string[]` (always present)                                         | ✓ 3188/3188                     |
| Top-level `version === "2.0.0"`                                                               | ✓                               |
| Top-level `schema_version === 2`                                                              | ✓                               |
| `dialect_variants` non-empty count ≥ 45 (Phase 1 baseline)                                    | **42** — DEVIATION (see below)  |
| `orthographic_variants` non-empty count > 0                                                   | ✓ 27                            |
| `synonyms` non-empty count > 0                                                                | ✓ 896                           |
| `probe-gloss-leakage` reports 0 suspect blocks                                                | ✓                               |
| No legacy `variants[]` field on any entry                                                     | ✓ 0 entries with `variants` key |

## Quality Gates (Fresh Evidence)

| Gate                 | Command                                          | Result                                                                                                                                                                                   |
| -------------------- | ------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| pytest data-pipeline | `uv run pytest tests/test_extract_dictionary.py` | PASS — 138/138 (was 131, +7 new for curation gating + v2 schema)                                                                                                                         |
| ruff data-pipeline   | `uv run ruff check packages/data-pipeline`       | PASS — All checks passed                                                                                                                                                                 |
| probe-gloss-leakage  | `node scripts/audit/probe-gloss-leakage.mjs`     | PASS — 0 suspect blocks                                                                                                                                                                  |
| test:core            | `pnpm -C packages/text-core test`                | **EXPECTED FAIL** — 7 test files fail because text-core API still references `entry.variants` and v1 shape. Wave 4 (T-11..T-17) updates the API; Wave 5 (T-18..T-20) rewrites the tests. |

## Files Changed (Wave 3)

```
arkhe/audit/variant-classification.csv         (regen — 1,463 rows; bucket distribution unchanged from Wave 2)
arkhe/audit/variant-validation-sample.csv      (verdict columns populated in Wave 2)
packages/data-pipeline/src/extract_dictionary.py  (~179 lines diff)
packages/data-pipeline/tests/test_extract_dictionary.py  (~181 lines diff; +7 tests)
packages/text-core/src/alupec/alupec-wordlist.json  (regenerated; ~25K lines diff — full rewrite to v2 shape)
scripts/audit/classify-variants.mjs            (no Wave 3 changes; carries Wave 1 + Wave 2 sample-stratification edit)
arkhe/specs/030-adr0011-close/plan.md          (build-order step [8] + component-level details updated for dialect curation)
arkhe/specs/030-adr0011-close/tasks.md         (T-08..T-10 → COMPLETED; T-08 description extended)
```

---

## Confessions — Wave 3

### T-08: Update apply_typed_variants_from_csv (curation + strip + version bump)

- **Shortcuts**: Used Pydantic `Field(exclude=True)` to suppress `variants` from JSON instead of removing the field from `WordEntry` entirely. Trade-off: in-memory `entry.variants` remains accessible (used by `extract_from_docling`, `clean_entries`, `blank_leaked_glosses` signature path), but the JSON bundle drops it cleanly. Cleaner than rewriting the extraction pipeline to never populate the field.
- **Assumptions**: Curation files are read at the start of `apply_typed_variants_from_csv`, before iterating classification rows. If the curated CSV has malformed rows (missing `decision` or `parent`/`variant` columns), `_load_curation_drops` skips them silently (no validation errors). This is intentional — curation is best-effort, not gating.
- **Uncertainties**: The default `min_confidence=0.30` in `main()`'s call to `apply_typed_variants_from_csv` ships the entire synonym bucket (1,036 raw rows; 896 unique entries) per ADR-0011 § Decision ("synonyms get no precision gate"). FR-003 AC #5 requires `> 0`. This adds ~50KB to the JSON bundle but the ADR explicitly accepts silent misclassification. If review pushes back, the synonym bucket can be tightened by adding a synonym-curated CSV (mirrors dialect/ortho); the function already supports it via the same `_load_curation_drops` machinery.
- **Deviations**:
  1. **dialect_variants count: 42 vs FR-003 AC's "≥ 45"**. Phase 1 narrow ship was 45 entries; Phase 2 hand-curation dropped 5 pairs (`fastenta`, `fastentu`, `kamada`, `nasi`, `pertu`) → 42 entries with non-empty `dialect_variants.sanpajudu`. The drops are dictionary-side data quality issues (variant strings that aren't real Kriolu words), not regression. **Recommendation**: update FR-003 AC to "≥ 40" or add a "post-curation" rationale clause. The drop count is auditable via `arkhe/audit/dialect-residual-curated.csv` (5 drop rows).
  2. Removed legacy `with_variants` from `compute_stats` output (mirrors the TS `WordListStats` interface change in T-11). Existing test `test_with_variants` was renamed to `test_legacy_with_variants_stat_removed_in_v2` and now asserts the field is absent.

### T-09: Regenerate alupec-wordlist.json v2.0.0

- **Shortcuts**: None — single command, ~30s wall time, deterministic output (entries sorted alphabetically per existing `entries.sort(key=lambda e: e.word)`).
- **Assumptions**: The supplemental words list (35 manually curated entries) carries default `dialect_variants` / `orthographic_variants` / `synonyms` (all empty). They appear in the output at their alphabetical positions. No supplemental word has typed variants — they're targets, not sources.
- **Uncertainties**: Re-extraction is end-to-end every time (no incremental cache). Each regen takes ~30s due to Docling PDF parsing + RapidOCR model load. Acceptable for an artifact regenerated once per spec, but a future optimization could cache the post-Docling entries.json.
- **Deviations**: None.

### T-10: Verify probe-gloss-leakage clean

- **Shortcuts**: None.
- **Assumptions**: The Phase 0 cleanup (PR #53) successfully prefixed all leaked glosses with `[GLOSS LEAKAGE]`, and `probe-gloss-leakage.mjs` skips those when computing collision groups. With 87 leakage signatures tagged in the source data, the probe should find 0 unflagged leaks. Confirmed.
- **Uncertainties**: None.
- **Deviations**: None.

---

## Wave 4 Inputs (T-11..T-17)

Wave 4 (text-core API hard cutover) consumes:

1. `packages/text-core/src/alupec/alupec-wordlist.json` v2 (this wave's output)
2. `packages/text-core/src/alupec/wordlist.ts` — `WordEntry` and `WordListStats` interfaces need update; lookup map split; 6 new APIs
3. `packages/text-core/src/alupec/wordlist-merged.ts` — `WordCorrectionOverlay.corrections` overlay shape
4. `packages/text-core/src/alupec/index.ts` — re-exports
5. `packages/text-core/src/dialect/mapping.ts` — add `filterWordEntriesByDialect`

The 7 test:core file failures observed in this wave map directly to T-11..T-17 work:

- `wordlist.ts:88` references `entry.variants` (T-12 splits the lookup map)
- `peace-corps-provider.ts:8` and `registry.ts:14` rely on the old `WordEntry` interface (T-11)
- The legacy `isVariant`/`getCorrectSpelling`/`getVariants` callers (T-13, T-14, T-16)

After Wave 4, test:core will still fail until Wave 5 rewrites the test files (T-18, T-19, T-20).

## Resume Instructions

```bash
/core:develop @arkhe/specs/030-adr0011-close/
```

Will detect this `wave-3-context.md` and offer to continue at Wave 4 (T-11..T-17).

## Git State

```
Branch: feat/029-adr0011-phase1-variants
Wave 1+2+3 changes: uncommitted (single commit recommended at PR1 ship boundary, OR commit per wave for revert granularity)
Files staged: scripts/audit/, arkhe/audit/, arkhe/specs/030-adr0011-close/, packages/data-pipeline/, packages/text-core/src/alupec/alupec-wordlist.json
Pending Wave 4: packages/text-core/src/alupec/{wordlist,wordlist-merged,index}.ts, packages/text-core/src/dialect/mapping.ts
```
