# Wave 1 — Classifier + Schema Foundation (Context Handoff)

**Spec:** 030-adr0011-close
**Wave:** 1 of 9
**PR:** PR1 (Waves 1-6 bundle)
**Date:** 2026-05-01
**Status:** COMPLETE — gates green

---

## Tasks Completed

| Task | Title                                                | Files                                              |
| ---- | ---------------------------------------------------- | -------------------------------------------------- |
| T-01 | Add three new phonological rules to classifier       | `scripts/audit/classify-variants.mjs`              |
| T-02 | POS-equality filter + tighten orthographic criterion | `scripts/audit/classify-variants.mjs`              |
| T-03 | Define `DialectVariants` Pydantic submodel           | `packages/data-pipeline/src/extract_dictionary.py` |

## Files Changed

```
arkhe/audit/variant-classification.csv             | 350 ++++++++++-----------
packages/data-pipeline/src/extract_dictionary.py   |  41 ++-
packages/data-pipeline/tests/test_extract_dictionary.py | 43 ++-
scripts/audit/classify-variants.mjs                |  53 +++-
4 files changed, 290 insertions(+), 197 deletions(-)
```

The CSV is regenerated output (Wave 2 input). Production code change is the three source files.

## Quality Gates (Fresh Evidence)

| Gate                   | Command                                                  | Result                                                  |
| ---------------------- | -------------------------------------------------------- | ------------------------------------------------------- |
| classify --check-truth | `node scripts/audit/classify-variants.mjs --check-truth` | PASS — Matched: 32/32                                   |
| pytest data-pipeline   | `uv run pytest tests/test_extract_dictionary.py`         | PASS — 131 passed (was 128, +3 new)                     |
| ruff data-pipeline     | `uv run ruff check packages/data-pipeline/{src,tests}`   | PASS — All checks passed                                |
| pnpm test:core         | `pnpm -C packages/text-core test`                        | PASS — 420/420 (no text-core code changed in this wave) |

## Bucket Distribution After Wave 1

```
synonym                   1036  70.8%
duplicate                  193  13.2%
noise                      143   9.8%
dialect_variant             47   3.2%   (was 47 @0.95 + 14 @0.70 = 61 in pre-tightening)
orthographic_variant        44   3.0%   (gate now: dist=1 + sharedFirst3 + same-POS)
```

Dialect_variant @ 0.70 bucket is now zero (FR-001 acceptance criterion satisfied).
Dialect_variant @ 0.95 bucket: 47 entries, all `dialect_bucket=sanpajudu`.

---

## Confessions — Wave 1

### T-01: Add three new phonological rules to classifier

- **Shortcuts**: Apostrophe-elision rule generates 5 vowel-insertion candidates (a/e/i/o/u) per apostrophe position. Cheap loop, but expands the candidate set noticeably for words with multiple apostrophes (none in current wordset). Not optimised — measured cost is fine on the 1,463-row wordset.
- **Assumptions**: Assumed `apostrophe-elision` is conceptually one rule (covers any internal vowel elision marked with `'`). The truth set is silent on apostrophe-bearing pairs (it covers accent-only orthographic, not elision-dialect), so the rule's correctness is verified by manual inspection of the regenerated CSV — `b'ta`, `s'gui`, `d'zenha` rows now show `apostrophe-elision` in `rule_hits` but most still classify as `synonym` because they fail `sharedFirst` (different first letter, e.g., `bafa/s'gui`). That's actually correct behaviour: the rule fires but the synonym filter dominates.
- **Uncertainties**: `final:u<->i` and `final:u<->e` activate on rows where the parent already has `final:drop-u` or `final:drop-i`. The rule_hits column accumulates them all. Whether the multi-rule listing is signal or noise for downstream review is unclear — the classifier still uses `ruleHits.length > 0` as a binary, not a strength signal.
- **Deviations**: None from plan.md.

### T-02: POS-equality filter + tighten orthographic criterion

- **Shortcuts**: POS lookup is a separate `wordPosMap` built once at module load. Could be merged into `wordSet` but the cost is one extra `Map` of identical size — readable.
- **Assumptions**: When parent and variant POS are both known and DIFFER, the pair gets demoted from `orthographic_variant` to `synonym` (per FR-001). When variant POS is unknown (variant not a standalone entry), the orthographic gate still fires if `dist=1 + sharedFirst3` — i.e., we trust the parent POS alone. This is the recommended fallback in the technical-notes line of T-02.
- **Uncertainties**: The orthographic-bucket tightening dropped from `raw <= 2 + sharedFirst` to `raw === 1 + sharedFirst3 + same-POS`. This is stricter than spec.md's "default" (`dist=1 + same POS + shared 3-char prefix`) — actually identical. Validation precision will be measured in T-06. If precision is < 95%, FR-001 hybrid policy kicks in (hand-curate residual via T-07). The bucket size is 44 rows post-tightening, well within the ≤50 hand-curatable threshold if needed.
- **Deviations**: Per FR-001 acceptance criterion "dialect_variant @ 0.70 bucket dropped", the `ruleHits.length > 0 && raw <= 4` branch was deleted entirely (not retained at lower confidence). Plan.md described this as "Tighten orthographic-bucket criterion" but did not enumerate the @ 0.70 dialect bucket removal — that's a separate AC the plan implicitly required. Bucket count moved from 47+14=61 to 47+0=47.

### T-03: Define DialectVariants Pydantic submodel

- **Shortcuts**: `apply_typed_variants_from_csv` previously used `setdefault(bucket_key, []).append(...)` with a dynamic key. Now it explicitly branches on `bucket_key == "badiu"` / `"sanpajudu"` and rejects unknown keys (silently incrementing `skipped_filter`). A row with `dialect_bucket=""` or any other value is dropped on the floor. Pydantic's `extra='forbid'` would also reject it later, so the explicit branch is defence-in-depth.
- **Assumptions**: Existing tests asserted `dialect_variants == {"sanpajudu": [...]}` (a dict) and `dialect_variants == {}` (empty dict). Now they assert `dialect_variants.sanpajudu == [...]` and both buckets are empty. Three test files updated. New `TestDialectVariants` class added (3 tests) verifying default-empty, `extra='forbid'`, and WordEntry default integration.
- **Uncertainties**: The submodel is fixed-key. If a third dialect (e.g., Fogo) is ever added, this requires schema migration in both Python and TypeScript layers. ADR-0011 § Author's Notes flagged this; the deferral is intentional per the spec's Non-Functional Constraints.
- **Deviations**: None from plan.md or T-03 acceptance criteria. `compute_stats` `with_dialect_variants` count now uses `e.dialect_variants.badiu or e.dialect_variants.sanpajudu` instead of dict truthiness — semantically identical for non-empty entries.

---

## Wave 2 Inputs

Wave 2 (T-04..T-07) consumes:

1. `arkhe/audit/variant-classification.csv` — regenerated by T-04 against the post-Wave-1 classifier
2. `arkhe/audit/variant-validation-sample.csv` — regenerated by T-05 (50-row stratified sample, see T-05 description for stratification)
3. Hand-verdict by Joaquim (T-06, ~30-60 min)
4. Conditional: `arkhe/audit/orthographic-residual-curated.csv` (T-07, only if T-06 reveals <95% orthographic precision)

Wave 1's bucket distribution (47 dialect_variant @ 0.95, 44 orthographic_variant) is well-positioned for the 95% precision gate. The orthographic bucket is small enough (44 ≤ 50) to be hand-curated end-to-end if needed.

## Resume Instructions

```bash
/core:develop @arkhe/specs/030-adr0011-close/
```

The orchestrator will detect this `wave-1-context.md` and offer to continue at Wave 2 (T-04..T-07).

## Git State

```
Branch: feat/029-adr0011-phase1-variants
Last commit (pre-wave): e667e91 feat(extractor): add typed variants support (ADR-0011 Phase 1)
Wave 1 changes: uncommitted (single commit recommended at PR1 ship boundary)
```
