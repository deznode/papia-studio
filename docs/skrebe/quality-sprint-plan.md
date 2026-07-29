# Quality Sprint Plan

**Created:** 2026-04-07
**Status:** All phases complete. Phase 3 closed via ADR-0011 (Accepted 2026-05-02; v2.0.0 wordlist + typed APIs shipped in PRs #53/#54 + PR2).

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

### Phase 3: Dialect Consistency — DONE (via ADR-0011)

The original "promote ~1,098 variants" approach was superseded after `scripts/audit/probe-variants.mjs` (output `arkhe/audit/variant-probe.csv`) showed `variants[]` was conceptually overloaded — only ~39 high-confidence dialect spellings out of 1,223 pairs; the rest were synonyms, OCR noise, or accent-only orthographic variants. Promotion would have injected hundreds of bogus `sanpajudu` entries at confidence ≥ 0.5.

Replaced by [ADR-0011 Typed Variant Fields](../adr/0011-typed-variant-fields.md) (Status: **Accepted**, 2026-05-02). Closure landed across two PRs plus a Phase 0 prerequisite:

- **Phase 0 — gloss-leakage cleanup** (PR #53, commit `accd7f1`, 2026-05-01): `blank_leaked_glosses` post-extraction step blanked 755 entries across 87 `(english, variants[])` signature collisions; `scripts/audit/probe-gloss-leakage.mjs` reports 0 suspect blocks.
- **Phase 1 — schema migration + typed APIs** (PR #54, commit `9354c4c`, 2026-05-02): tightened classifier (POS-equality filter, three new phonological rules), Pydantic `DialectVariants` submodel, regenerated `alupec-wordlist.json` to v2.0.0 + `schema_version: 2`, breaking `wordlist.ts` API rewrite (six new typed APIs replacing `isVariant`/`getCorrectSpelling`/`getVariants`), `filterWordEntriesByDialect` in `mapping.ts`, full test rewrite.
- **Phase 2 — eval verification + ADR flip** (PR2, branch `feat/030-adr0011-pr2-eval-docs`, 2026-05-02): wired `matchesKeyword` ortho-equivalence into `score.ts`, hand-curated 6 watched-pair entries via `wordlist-additions.json` + `apply_wordlist_additions()`, regenerated baseline. **Eval result: 16/18 pass (was 14/18); all three watched pairs (gp-014, gp-015, gp-018) locked to 3/3 stable.** Per-pair attribution in `arkhe/specs/030-adr0011-close/eval-delta.md`. ADR-0011 flipped Proposed → Accepted with implementation-outcome addendum.

**Validation gate evidence:**

- `dialect_variant @ 0.95` precision: 100% on the 25-row stratum (truth set held).
- `orthographic_variant` precision: hybrid path — heuristic + `arkhe/audit/orthographic-residual-curated.csv` hand-curation; every shipped row reviewed.
- Eval delta: 4 unlocked passes (gp-010 bonus + gp-014, gp-015, gp-018), 0 regressions on prior-passing pairs. Two pre-existing fails (gp-001 Portuguese leak, gp-004 lexeme substitution) sit outside the schema's design promise — documented honestly rather than rigged closed.

Spec: [`arkhe/specs/030-adr0011-close/`](../../arkhe/specs/030-adr0011-close/).

### Phase 4: Extraction Pipeline Hardening — DONE

Shipped via spec 028 (PR #43, commit `4debc83`) plus the spec-028 follow-up commits that landed programmatic equivalents of the manual `019d377` Phase 1 cleanup directly in `packages/data-pipeline/src/extract_dictionary.py`.

| Sub-item                                                                                                                              | Shipped?                  | Evidence (extract_dictionary.py)                                                                                                                                                                                                                                                                                                                                   |
| ------------------------------------------------------------------------------------------------------------------------------------- | ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1. OCR artifact detection in `verify_entries()` — pattern matching for `"Da kumida Feel"`, `"Ruga Create"`, severe confidence penalty | Done                      | `_OCR_ARTIFACT_ENGLISH_STRINGS` frozenset (lines 103–108), `_OCR_ARTIFACT_PREFIX = "[OCR ARTIFACT] "` and `_OCR_ARTIFACT_CONFIDENCE = 0.1` (lines 109–110), applied in `clean_entries` (lines 559–562). Plus `verify_entries` adds high-frequency-cluster detection at `_HIGH_FREQ_THRESHOLD = 10` (lines 590, 602–603).                                           |
| 2. Accent normalization in `clean_entries()` — strip circumflex/grave from `word` field                                               | Done                      | `_NON_ALUPEC_ACCENT_TRANS = str.maketrans("ôêòì", "oeoi")` (line 91), applied to word + variants in `clean_entries` (lines 511–512).                                                                                                                                                                                                                               |
| 3. Portuguese calque filter                                                                                                           | Done (alternate approach) | Implemented as `_FORBIDDEN_ALUPEC_CHARS = re.compile(r"[çãõ]")` (line 96): a whitelist-by-orthography filter rather than the originally-planned `KNOWN_PORTUGUESE` denylist. More general — Portuguese loanwords with `ç`/`ã`/`õ` (e.g., `não`) are dropped at the entry level (lines 515–518), and `ñ` is intentionally preserved (it IS in the ALUPEC alphabet). |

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
                               ──→ Phase 3 (dialect consistency) ✅ via ADR-0011 (PRs #53 / #54 / PR2)
                               ──→ Phase 4 (pipeline hardening) ✅
```

Phase 1 first (data quality improves everything downstream). Phases 2 and 4 shipped independently. Phase 3 evolved into ADR-0011 after the variant probe revealed `variants[]` was conceptually overloaded; the typed-schema closure shipped end-to-end with measurable eval wins (4 pair flips, 0 regressions).

## Out of Scope

- New linter rules (feature work)
- UI for quality metrics
- Veiga dictionary integration
- LLM prompt changes
- Eval batch runner (separate spec needed)
