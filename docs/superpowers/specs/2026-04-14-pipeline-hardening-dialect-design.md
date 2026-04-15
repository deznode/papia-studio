# Pipeline Hardening & Dialect Consistency Design

**Created:** 2026-04-14
**Status:** Draft
**Origin:** Quality Sprint Plan Phases 3 + 4 (merged)

## Context

The quality sprint plan originally defined Phase 3 (Dialect Consistency) and Phase 4 (Extraction Pipeline Hardening) as separate efforts. During design review, we merged them into a single effort: improve the extraction pipeline first, then re-extract from the PDF. This produces a clean wordlist with sanpajudu entries promoted, variants cleared, and quality gates strengthened — all in one pass.

### Current State

- **Wordlist:** 3,239 entries — 2,162 badiu, 1,077 common, 0 sanpajudu
- **Variants:** 1,097 entries have non-empty `variants` arrays (1,223 total variant values). These are Sanpajudu (Barlavento) spelling alternatives parsed from the Peace Corps dictionary.
- **Pipeline quality gates:** `verify_entries()` penalizes 5 issue types (semicolons, accented English, header leaks, high-freq duplicates, multi-word) but lacks OCR artifact detection, accent normalization, and Portuguese calque filtering.
- **Dialect mapping:** 3-tier system (UI → Linter → Wordlist) is well-designed but `filterByDialect(entries, 'barlavento')` returns 0 sanpajudu entries. No dedicated dialect mapping tests.
- **Variant functions:** `isVariant()`, `getCorrectSpelling()`, `getVariants()` in `wordlist.ts` are exported but have zero callers in `skrebe-web`. Only used internally by `findDjForm()` fallback path and in tests.

### Design Decisions

1. **Merge Phase 3 into Phase 4** — variant promotion happens in the pipeline, not as a one-time Node script. Re-extraction produces the final wordlist.
2. **Keep wordlist dialect terms** — `badiu`, `sanpajudu`, `common` remain at the wordlist layer. The 3-tier mapping system is intentional and documented.
3. **Clear variants after promotion** — promoted sanpajudu entries are first-class; the `variants` array on parent entries is cleared.
4. **Remove dead variant code** — `isVariant()`, `getCorrectSpelling()`, `getVariants()`, and `variantToWord` map become dead code after variants are cleared. Remove them.
5. **Keep all entries** — bad entries get low confidence (0.1 floor) rather than being removed. `MIN_SUGGESTION_CONFIDENCE = 0.5` gates them from linter suggestions.
6. **Don't expand digraph rule scope** — digraph rules remain dialect-unaware. Making them dialect-aware is future work.

## Pipeline Improvements

Four changes to `packages/data-pipeline/src/extract_dictionary.py`:

### a) OCR Artifact Detection (in `verify_entries()`)

Pattern match against known OCR artifacts — mixed English words appearing in Kriolu fields (e.g., "Da kumida Feel", "Ruga Create"). Matched entries get confidence set to 0.1. Patterns stored in an `OCR_ARTIFACT_PATTERNS` set.

### b) Accent Normalization (in `clean_entries()`)

Strip non-ALUPEC diacritics from the `word` field. ALUPEC allows only: `a-z`, `n` with tilde (`ñ`), digraphs (`dj`, `lh`, `nh`, `tx`), apostrophe, hyphen. Circumflex (`ô`, `ê`), grave (`ò`, `ì`), and acute accents on vowels are normalized to plain vowels.

### c) Portuguese Calque Filter (new step after `clean_entries()`)

A `KNOWN_PORTUGUESE` set of common Portuguese function words that should not appear in a Kriolu dictionary: `não`, `sim`, `mais`, `muito`, `também`, `porque`, `quando`, `sempre`, `ainda`, `depois`, `antes`, `agora`, `aqui`, `onde`, `como`, `quem`. Matched entries get confidence set to 0.1 (kept but gated from suggestions).

### d) Variant Promotion (new step after `deduplicate_entries()`)

For each entry with a non-empty `variants` array:
- Create a new entry per variant with `dialect: "sanpajudu"`, inheriting `english`, `pos`, and `confidence` from the parent
- The new entry's `word` field = the variant string, run through `normalize_kriolu()`
- Clear the parent's `variants` array
- Parent keeps its original dialect (`badiu` or `common`)

## Updated Pipeline Flow

```
PDF -> Docling (markdown export)
  |
join_continuation_lines()
  |
parse_entry_line()
  |
clean_entries()              <-- accent normalization added here
  |
portuguese_calque_filter()   <-- NEW step
  |
verify_entries()             <-- OCR artifact detection added here
  |
SUPPLEMENTAL_WORDS merge
  |
deduplicate_entries()
  |
promote_variants()           <-- NEW step
  |
sort alphabetically
  |
compute_stats() -> WordList JSON
```

**Ordering rationale:**
- Accent normalization in `clean_entries()` ensures variants are normalized before promotion
- Calque filter before `verify_entries()` so calques don't get double-penalized
- Variant promotion after deduplication to avoid creating duplicate sanpajudu entries
- `compute_stats()` at the end captures final counts including promoted entries

## Python Tests

New test classes in `packages/data-pipeline/tests/test_extract_dictionary.py`:

**`TestAccentNormalization`**
- Circumflex stripped: `diskôntradu` -> `diskontradu`
- Grave stripped: `pitròlio` -> `pitrolio`
- `ñ` preserved (in ALUPEC alphabet)
- Apostrophes and hyphens preserved
- Already-clean words unchanged

**`TestPortugueseCalqueFilter`**
- Known calques get confidence 0.1
- Non-calques unaffected
- Case-insensitive matching

**`TestOCRArtifactDetection`** (extends existing `TestVerifyEntries`)
- Entries matching OCR patterns get confidence 0.1
- Penalty doesn't stack below floor

**`TestPromoteVariants`**
- Entry with 2 variants -> 2 new sanpajudu entries
- Parent's variants array cleared
- New entries inherit `english`, `pos`, `confidence`
- New entry `word` run through `normalize_kriolu()`
- Empty variants -> no change
- Common parent -> new sanpajudu entries (parent stays common)
- Badiu parent -> new sanpajudu entries (parent stays badiu)

**Updated `TestGoldenFile`**
- Entry count bounds: 4,300-4,500 (includes promoted sanpajudu)
- Assert sanpajudu entries > 0
- Assert no entries have non-empty variants arrays

## TypeScript Changes

### `packages/text-core/src/alupec/wordlist.ts`

- Remove `variantToWord` map and its population loop
- Remove `isVariant()`, `getCorrectSpelling()`, `getVariants()`
- Remove the variant fallback in `findDjForm()` (the `getCorrectSpelling()` call) — primary `hasWord` path remains
- Keep `WordEntry.variants` field in the type (`string[]`, always `[]`)

### `packages/text-core/src/alupec/index.ts`

- Remove exports: `isVariant`, `getCorrectSpelling`, `getVariants`

### `packages/text-core/src/alupec/wordlist.test.ts`

- Remove "Variant Handling" test suite
- Add structural invariants:
  - `sanpajudu entries > 0`
  - `no entries with non-empty variants arrays`
  - `total entries > 3000`
- Existing Phase 1 quality gates remain (OCR at 0.1, no calques, no non-ALUPEC accents)

### `packages/text-core/src/dialect/mapping.test.ts` (new file)

- `variantToPreference()`: Sotavento -> sotavento, Barlavento -> barlavento
- `preferenceToVariant()`: sotavento -> Sotavento, barlavento -> Barlavento, general -> Sotavento
- `preferenceToWordlistDialects()`: sotavento -> [badiu, common], barlavento -> [sanpajudu, common], general -> [badiu, sanpajudu, common]
- `isDialectCompatible()`: badiu+sotavento yes, sanpajudu+barlavento yes, common+any yes, badiu+barlavento no
- `filterByDialect()`: filters correctly, always includes common, barlavento returns sanpajudu + common (count > 0)

### `packages/text-core/src/dictionary/peace-corps-provider.ts`

- No code change needed. `variants` field gracefully becomes undefined when arrays are empty.

## Re-extraction and Verification

**Process:**
1. Run improved pipeline against `docs/english-kriolu-dictionary.pdf`
2. Output overwrites `packages/text-core/src/alupec/alupec-wordlist.json`

**Expected output:**
- Entry count: ~4,300-4,500 (up from 3,239)
- Dialect distribution: badiu ~2,100+, common ~1,000+, sanpajudu ~1,000+
- All `variants` arrays are `[]`
- Stats metadata updated

**Verification gates:**

Python (`cd packages/data-pipeline && uv run pytest`):
- All existing 100+ tests pass
- New tests pass (OCR, accents, calques, variant promotion)
- Golden file assertions updated

TypeScript (`pnpm test:core`):
- Structural invariants pass
- Dialect mapping tests pass
- Removed variant functions no longer referenced
- Existing digraph, linter, and Phase 1 quality tests pass

## Out of Scope

- Digraph rules dialect-awareness (future improvement)
- UI rendering changes for the wordlist
- LLM translation quality (separate concern)
- New linter rules
- Eval batch runner
