# Quality Sprint Plan

**Created:** 2026-04-07
**Status:** Phase 1 complete, Phases 2-4 pending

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

### Phase 2: Golden Pairs Review

**Goal:** Fix uncertain keywords, improve coverage and schema

1. **Validate 3 uncertain pairs** (needs Joaquim's Kriolu knowledge):
   - `gp-004`: Is `txu` correct for "small"? Or `pikenu`/`txikitu`?
   - `gp-012`: Is `onfo` correct for "yesterday"?
   - `gp-014`: Is `trabadja` correct ALUPEC spelling?
   - Action: Fix keywords based on validation, or add `acceptableKeywords` field

2. **Add `acceptableKeywords` schema support** — New optional field where at least one keyword from an array must match (handles dialect variation). Update `llm-regression.spec.ts` to handle it

3. **Add 4-6 new golden pairs** targeting coverage gaps:
   - Conditional sentence ("If it rains...")
   - Comparative construction ("bigger than")
   - Subordinate clause ("The woman who...")
   - Reported speech ("He told me that...")
   - Each pair needs keyword validation from Joaquim

**Files:**
- `packages/skrebe-web/e2e/llm-regression/golden-pairs.json` — fix + expand
- `packages/skrebe-web/e2e/llm-regression.spec.ts` — add `acceptableKeywords` handling

**Verification:** `pnpm test:llm-regression` (requires dev server + API key)

### Phase 3: Dialect Consistency

**Goal:** Close the gap between dialect types in code vs data

1. **Promote Sanpajudu variants to entries** — Write a Node script that reads `alupec-wordlist.json`, finds entries with non-empty `variants` arrays, and creates new entries with `dialect: "sanpajudu"` for each variant. This produces ~1,098 new entries

2. **Add dialect mapping tests** — New `packages/text-core/src/dialect/mapping.test.ts` covering all conversion functions (`variantToPreference`, `preferenceToWordlistDialects`, `filterByDialect`, `isDialectCompatible`)

3. **Verify dialect filtering works end-to-end** — After adding sanpajudu entries, `filterByDialect(entries, 'barlavento')` should return >0 sanpajudu entries + all common entries

**Files:**
- `packages/text-core/src/alupec/alupec-wordlist.json` — add sanpajudu entries
- `packages/text-core/src/dialect/mapping.test.ts` — new test file
- `packages/text-core/src/alupec/wordlist.test.ts` — add dialect distribution assertions

**Verification:** `pnpm test:core`

### Phase 4: Extraction Pipeline Hardening

**Goal:** Prevent regressions in future re-extractions

1. **Add OCR artifact detection** to `verify_entries()` in `extract_dictionary.py` — explicit pattern matching for `"Da kumida Feel"`, `"Ruga Create"` with severe confidence penalty
2. **Add accent normalization step** — Strip circumflex/grave accents from `word` field during `clean_entries()`
3. **Add Portuguese calque filter** — `KNOWN_PORTUGUESE` set in extraction script

**Files:**
- `packages/data-pipeline/src/extract_dictionary.py`
- `packages/data-pipeline/tests/test_extract_dictionary.py` — add quality gate tests

**Verification:** `cd packages/data-pipeline && uv run pytest`

## Execution Order

```
Phase 1 (wordlist cleanup) ✅ ──→ Phase 2 (golden pairs)
                               ──→ Phase 3 (dialect consistency)
                               ──→ Phase 4 (pipeline hardening)
```

Phase 1 first (data quality improves everything downstream). Phases 2-4 are independent and can be done in any order after Phase 1.

## Out of Scope

- New linter rules (feature work)
- UI for quality metrics
- Veiga dictionary integration
- LLM prompt changes
- Eval batch runner (separate spec needed)
