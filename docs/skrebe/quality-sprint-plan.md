# Quality Sprint Plan

**Created:** 2026-04-07
**Status:** Phases 1, 2, 4 complete; Phase 3 superseded by ADR-0011 (Phase 0 done, Phase 1 in progress)

## Context

Before building new features (Phase 4 eval harness, TM gutter), the project needs a quality pass on its linguistic data foundations. Three areas are interconnected: the 3,240-entry ALUPEC wordlist has known OCR artifacts and data issues, the 14 golden pairs for LLM regression have 3 uncertain keywords, and the dialect system has consistency gaps (zero Barlavento entries, unused code paths). Fixing data quality first improves everything downstream — the linter, golden pair validation, and dialect filtering.

## Phases

### Phase 1: Wordlist Data Cleanup — DONE

**Goal:** Fix known data quality issues in `alupec-wordlist.json`

**What was done (commit TBD):**
- 29 OCR artifacts flagged — `english` prefixed with `[OCR ARTIFACT]`, confidence set to 0.1
- 1 Portuguese calque removed — `não` entry deleted
- 7 word accents normalized (`ô`→`o`, `ê`→`e`, `ò`→`o`, `ì`→`i`): `diskôntradu`, `kôba`, `npêdra`, `pitròlio`, `raìs`, `rôka`, `rôtxa`
- 4 variant accents normalized: `kêmad`→`kemad` (2x), `nascê`→`nasce` (2x)
- `ñ` preserved (officially in ALUPEC alphabet)
- Wordlist metadata updated (3,239 entries, stats recalculated)
- 5 regression tests added to `wordlist.test.ts` (OCR=0, calques=0, word accents=0, variant accents=0, ñ preserved)

**Files modified:**
- `packages/text-core/src/alupec/alupec-wordlist.json`
- `packages/text-core/src/alupec/wordlist.test.ts`

### Phase 2: Golden Pairs Review — DONE

**What was done:**
- Fixed gp-004 keyword: `txu` → `pikenu` (correct ALUPEC for "small")
- Fixed gp-012 keyword: `onfo` → `onti` (correct ALUPEC for "yesterday")
- Confirmed gp-014 `trabadja` is correct — no change
- Added `acceptableKeywords` optional schema field (at least one must match)
- Added 4 new golden pairs: conditional (gp-015), comparative (gp-016), subordinate clause (gp-017), reported speech (gp-018)
- Total golden pairs: 18 (was 14)

**Files modified:**
- `packages/skrebe-web/e2e/llm-regression/golden-pairs.json`
- `packages/skrebe-web/e2e/llm-regression.spec.ts`

### Phase 3: Dialect Consistency — SUPERSEDED BY ADR-0011

The original "promote ~1,098 variants" approach was superseded after `scripts/audit/probe-variants.mjs` (output `arkhe/audit/variant-probe.csv`) showed `variants[]` is conceptually overloaded — only ~39 high-confidence dialect spellings out of 1,223 pairs; the rest are synonyms, OCR noise, or accent-only orthographic variants. Promotion would inject hundreds of bogus `sanpajudu` entries at confidence ≥ 0.5.

Replaced by [ADR-0011 Typed Variant Fields](../adr/0011-typed-variant-fields.md). Phased execution:

- **Phase 0** — `blank_leaked_glosses` post-extraction cleanup. Done (PR #53, commit `accd7f1`): 755 entries blanked across 87 leakage signatures; `scripts/audit/probe-gloss-leakage.mjs` reports 0 suspect blocks.
- **Phase 1** — Typed variant classifier + wordlist regeneration with `dialect_variants` / `orthographic_variants` / `synonyms` populated alongside legacy `variants[]`. In progress.
- **Phase 2** — Breaking API change in `wordlist.ts` (`isVariant`/`getCorrectSpelling`/`getVariants` removed; typed counterparts added) + `filterWordEntriesByDialect` in `mapping.ts`. Pending Phase 1 validation.

The `mapping.test.ts` work (sub-item 2) lands with Phase 2.

### Phase 4: Extraction Pipeline Hardening — DONE

Shipped via spec 028 (PR #43, commit `4debc83`) plus the spec-028 follow-up commits that landed programmatic equivalents of the manual `019d377` Phase 1 cleanup directly in `packages/data-pipeline/src/extract_dictionary.py`.

| Sub-item | Shipped? | Evidence (extract_dictionary.py) |
|---|---|---|
| 1. OCR artifact detection in `verify_entries()` — pattern matching for `"Da kumida Feel"`, `"Ruga Create"`, severe confidence penalty | Done | `_OCR_ARTIFACT_ENGLISH_STRINGS` frozenset (lines 103–108), `_OCR_ARTIFACT_PREFIX = "[OCR ARTIFACT] "` and `_OCR_ARTIFACT_CONFIDENCE = 0.1` (lines 109–110), applied in `clean_entries` (lines 559–562). Plus `verify_entries` adds high-frequency-cluster detection at `_HIGH_FREQ_THRESHOLD = 10` (lines 590, 602–603). |
| 2. Accent normalization in `clean_entries()` — strip circumflex/grave from `word` field | Done | `_NON_ALUPEC_ACCENT_TRANS = str.maketrans("ôêòì", "oeoi")` (line 91), applied to word + variants in `clean_entries` (lines 511–512). |
| 3. Portuguese calque filter | Done (alternate approach) | Implemented as `_FORBIDDEN_ALUPEC_CHARS = re.compile(r"[çãõ]")` (line 96): a whitelist-by-orthography filter rather than the originally-planned `KNOWN_PORTUGUESE` denylist. More general — Portuguese loanwords with `ç`/`ã`/`õ` (e.g., `não`) are dropped at the entry level (lines 515–518), and `ñ` is intentionally preserved (it IS in the ALUPEC alphabet). |

**Both Docling 2.69.1 and 2.92.0** now produce wordlists that pass `pnpm test:core` 420/420 and `pytest` 119/119 (after Phase 0 cleanup).

**Carry-overs from spec 028 — closed:**
- **`multi_word` flags** (20 from 2-page sample): leave compound headwords inline. Phrases collection is a future feature, out of scope for v1.
- **`_ORIGIN_TAGS` only handles `"P"`** (Portuguese): scope-down for v1. Other origin annotations can be added if and when they surface in regen.

**Files modified:**
- `packages/data-pipeline/src/extract_dictionary.py` (constants, `clean_entries`, `verify_entries`, `blank_leaked_glosses`)
- `packages/data-pipeline/tests/test_extract_dictionary.py`

## Execution Order

```
Phase 1 (wordlist cleanup) ✅ ──→ Phase 2 (golden pairs) ✅
                               ──→ Phase 3 (dialect consistency) → SUPERSEDED by ADR-0011
                               ──→ Phase 4 (pipeline hardening) ✅
```

Phase 1 first (data quality improves everything downstream). Phases 2 and 4 shipped independently. Phase 3 evolved into ADR-0011 after the variant probe revealed `variants[]` was conceptually overloaded.

## Out of Scope

- New linter rules (feature work)
- UI for quality metrics
- Veiga dictionary integration
- LLM prompt changes
- Eval batch runner (separate spec needed)
