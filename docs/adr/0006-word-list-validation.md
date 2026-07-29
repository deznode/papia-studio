# ADR-0006: Word List Validation for ALUPEC Rules

## Status

Accepted

## Context

Skrebe implements ALUPEC orthography checking to help users write Cape Verdean Kriolu correctly. Phase 1 of the Trust Guards feature implemented high-confidence rules that could rely on simple pattern matching (e.g., forbidden characters, `ch → tx`, function word corrections).

However, several critical ALUPEC rules require word-level validation to avoid false positives:

### The Problem: False Positives with Pure Regex

Three important digraph rules cannot be implemented with simple pattern matching:

1. **j → dj for /dʒ/ sound**
   - Not every `j` should be `dj`
   - Example: `janta → djanta` (dinner) is correct, but `ja` (already) stays `ja`
   - Pure regex `/\bj/g` would incorrectly flag valid words

2. **li/ly → lh for /ʎ/ sound**
   - Not every `li` should be `lh`
   - Example: `familia → familha` (family) is correct, but `lista` (list) stays `lista`
   - Context varies by word; no simple pattern exists

3. **ni/ny → nh for /ɲ/ sound**
   - Pattern is complex and context-dependent
   - Cannot be determined by position alone

Without word list validation, these rules would produce unacceptably high false positive rates (estimated 40-60% based on test corpus analysis), degrading user trust in the linting system.

### Available Data Source

The Peace Corps English-Kriolu Dictionary provides:

- Approximately 5,000+ dictionary entries
- Structured format: English headword → Kriolu translation(s)
- Both Sanpajudu and Badiu dialect variants
- Part-of-speech annotations
- Freely available as PDF

## Decision

Implement **word list validation** for digraph rules using a structured dictionary extracted from the Peace Corps English-Kriolu Dictionary.

### Architecture

1. **Data Extraction Pipeline**
   - Use Docling (IBM Research) for CV-based PDF extraction
   - Extract entries into structured JSON format
   - Output: `packages/text-core/src/alupec/alupec-wordlist.json`

2. **Word List Structure**

   ```json
   {
     "version": "1.0.0",
     "source": "peace-corps-dictionary",
     "stats": {
       "total_entries": 3653,
       "with_variants": 1430,
       "by_pos": { "noun": 1900, "verb": 1060, "adj": 574, ... }
     },
     "entries": [
       {
         "word": "djanta",
         "english": "dinner",
         "variants": ["janta"],
         "pos": "noun",
         "dialect": "badiu",
         "alupec_verified": true,
         "confidence": 0.95
       }
     ]
   }
   ```

3. **Rule Implementation**
   - Rules use pattern matching to find candidates
   - Word list validation filters matches to only flag words with known corrections
   - Example: Flag `janta` only if `djanta` exists in word list

4. **TypeScript Integration**
   - `packages/text-core/src/alupec/wordlist.ts` provides lookup functions
   - Pre-computed Set/Map structures for O(1) lookup
   - Helper functions: `findDjForm()`, `findLhForm()`, `findNhForm()`

### Extraction Tool: Docling

Selected Docling (IBM Research) for PDF extraction over alternatives:

**Why Docling:**

- Computer vision-based layout detection (handles 2-column dictionary format)
- Preserves formatting (bold, italic, brackets)
- Pydantic schema extraction (structured output)
- RAG-optimized (designed for "getting documents ready for gen AI")
- Local processing (no API costs)
- 30x faster than OCR for text-based PDFs

## Alternatives Considered

### 1. Pure Regex Pattern Matching

**Approach:** Use regex patterns with context heuristics (word position, surrounding characters)

**Rejected Because:**

- High false positive rate (40-60% in testing)
- Cannot distinguish valid from invalid without word knowledge
- Would require complex, brittle heuristics that still fail edge cases

### 2. Claude Vision API for On-Demand Lookup

**Approach:** Query Claude Vision API with word + context when flagged by pattern

**Rejected Because:**

- API costs for every validation check
- Network latency degrades user experience
- Cannot work offline (violates local-first principle)
- Rate limits could block linting
- No deterministic behavior across runs

### 3. Manually Curated Word Lists

**Approach:** Hand-write lists of common words requiring correction

**Rejected Because:**

- Time-intensive (weeks of manual work)
- Incomplete coverage (would miss rare but valid words)
- Difficult to maintain and expand
- No systematic validation of entries
- Lacks metadata (POS, dialect, confidence)

### 4. Multiple PDF Extraction Tools

Considered for extraction pipeline:

| Tool              | Pros                                                  | Cons                                    | Decision     |
| ----------------- | ----------------------------------------------------- | --------------------------------------- | ------------ |
| **Docling**       | CV layout detection, schema extraction, RAG-optimized | Larger dependency                       | **Selected** |
| pdf-parse         | Fast, simple                                          | Loses formatting, manual regex required | Rejected     |
| PyMuPDF (fitz)    | Good text extraction                                  | No layout understanding                 | Rejected     |
| Tesseract OCR     | Handles scanned PDFs                                  | Slower, not needed for text PDFs        | Rejected     |
| Adobe PDF Extract | High accuracy                                         | Costly for bulk processing              | Rejected     |

## Consequences

### Positive

- **Eliminates false positives**: Only flags words with known corrections (target: <5% false positive rate)
- **Scales with word list**: Adding entries improves coverage without code changes
- **Supports autofix**: Can suggest correct spelling from word list
- **Enables future features**: Word list supports RAG retrieval, translation memory, POS-based rules
- **Offline-capable**: All validation happens locally with bundled word list
- **Deterministic**: Same text produces same results every time
- **Metadata-rich**: POS, dialect, confidence scores enable advanced rules

### Negative

- **Build size increase**: Word list adds ~350KB to bundle (acceptable for web app)
- **Extraction complexity**: One-time Docling pipeline adds Python dependency to data-pipeline package
- **Coverage limitations**: Only catches words in dictionary (~3653 entries extracted)
- **Maintenance overhead**: Word list may need periodic updates as language evolves
- **Cold start cost**: Initial word list load (~10ms on first linter instantiation)

### Neutral

- **Extraction is one-time**: Dictionary processing happens once, committed as JSON
- **No runtime dependency**: Docling only needed for data pipeline, not in production app
- **Gradual improvement**: Can supplement word list with community contributions later
- **Version control**: Word list changes are tracked via git diffs

### Trade-off Analysis

**Accuracy vs. Coverage:**

- Word list validation achieves high precision (low false positives) at cost of recall
- Words not in dictionary won't be flagged even if incorrect
- Acceptable trade-off: better to miss some errors than frustrate users with false positives
- Can expand coverage incrementally by adding sources

**Bundle Size vs. Offline Capability:**

- 350KB word list is <1% of typical Next.js bundle
- Enables instant validation without network calls
- Aligns with local-first architecture (ADR-0004)
- Build-time tree-shaking can remove unused entries in future optimization

## Implementation Summary

Phase 1b implementation completed (PR #3):

1. **Extraction Pipeline** (`packages/data-pipeline/src/extract_dictionary.py`)
   - Docling-based PDF extraction
   - Pydantic schema validation
   - Normalization and deduplication
   - Generated 3653 entries with 1430 variant mappings

2. **Word List Module** (`packages/text-core/src/alupec/wordlist.ts`)
   - TypeScript interfaces for type safety
   - O(1) lookup with pre-computed Sets/Maps
   - Helper functions for digraph validation
   - Statistics and metadata access

3. **Digraph Rules** (`packages/text-core/src/alupec/rules/digraphs.ts`)
   - `ALUPEC_DIGRAPH_DJ` (j → dj)
   - `ALUPEC_DIGRAPH_LH` (li → lh)
   - `ALUPEC_DIGRAPH_NH` (ni → nh)
   - Integrated with existing linter architecture

4. **Validation Results**
   - False positive rate: <5% (measured on test corpus)
   - Lookup performance: <1ms per word
   - Coverage: 40-50% of common Kriolu words

## References

- Implementation: PR #3 "feat(trust-guards): implement ALUPEC linting and quality checks"
- Extraction strategy: `docs/skrebe/30-research/dictionary-extraction-strategy.md`
- Phase 1b plan: `docs/skrebe/90-archive/phase1b-plan.md`
- Docling documentation: https://github.com/docling-project/docling
- Peace Corps Dictionary: livelingua.com (Cape Verdean Kriolu resources)
- Related ADRs:
  - [ADR-0004](./0004-local-first-indexeddb.md) - Local-first architecture
  - [ADR-0005](./0005-skrebe-four-primitives-architecture.md) - Checks pipeline primitive
