# Phase 1b: Advanced ALUPEC Rules Implementation Plan

**Status**: P1-P5 COMPLETE (P4-P5 implemented in Phase 1c, PR #6)
**Predecessor**: Phase 1 (Trust Guards) - COMPLETE
**Date**: 2026-01-11
**Completed**: 2026-01-14 (PR #4)

> **Implementation Summary**: P1-P5 completed. P1-P3 (dictionary + digraph rules) in PR #4. P4-P5 (TMA consistency + ka negation) in PR #6. Total: 3,653 dictionary entries, 5 ALUPEC rules, 87+ unit tests.

---

## 1. Executive Summary

Phase 1b extends the Trust Guards quality checking system with advanced ALUPEC rules that were deferred from Phase 1 due to their dependency on external data sources and more complex implementation requirements.

### Scope

This phase implements 6 deferred ALUPEC rules that require:

- An ALUPEC word list derived from the Peace Corps Dictionary
- Context-aware pattern matching
- Document-level state tracking

### Priority Approach

**Word List First**: The Peace Corps Dictionary processing unlocks 3 digraph rules immediately, making it the highest-value prerequisite to complete first.

### Relationship to Phase 1

Phase 1 implemented high-confidence rules with low false positive risk:

- Forbidden characters (`ç`, `õ`, `ã`)
- Single digraph (`ch` → `tx`)
- Calques (`mas` → `ma`, `porque` → `pamodi`)
- Function words (`pra` → `pa`, `n'` → `na`, etc.)

Phase 1b adds rules that need word validation or context awareness to avoid false positives.

---

## 2. Deferred Features Inventory

### Features by Priority

| Priority | Feature              | Rule ID                   | Prerequisite           | Complexity | Est. Effort |
| -------- | -------------------- | ------------------------- | ---------------------- | ---------- | ----------- |
| **P1**   | ALUPEC Word List     | -                         | Peace Corps Dictionary | High       | 2-3 days    |
| **P2**   | j → dj digraph       | `ALUPEC_DIGRAPH_DJ`       | Word list              | Medium     | 1 day       |
| **P2**   | li/ly → lh digraph   | `ALUPEC_DIGRAPH_LH`       | Word list              | Medium     | 1 day       |
| **P2**   | Various → nh digraph | `ALUPEC_DIGRAPH_NH`       | Word list              | Medium     | 1 day       |
| **P3**   | i → e conjunction    | `ALUPEC_FUNC_I`           | Context heuristics     | Medium     | 1 day       |
| **P4**   | TMA consistency      | `ALUPEC_TMA_INCONSISTENT` | Document-level state   | High       | 2 days      |
| **P5**   | ka negation          | `ALUPEC_NEGATION_KA`      | POS tagging/verb list  | High       | 2-3 days    |

### Feature Details

#### P1: ALUPEC Word List Infrastructure

**Why Needed**: The digraph rules (j→dj, li→lh, nh) cannot use simple pattern matching because:

- Not every `j` should be `dj` (e.g., "ja" is valid)
- Many valid words contain `li` that shouldn't change
- `nh` has complex contextual rules

**Deliverable**: `data/alupec-wordlist.json` with 2000+ verified entries

> **Detailed Strategy**: See [dictionary-extraction-strategy.md](./dictionary-extraction-strategy.md) for the complete extraction plan using Docling (IBM Research), including Pydantic schemas, TypeScript integration, and RAG considerations.

---

#### P2: Digraph Rules (Word List Dependent)

##### `ALUPEC_DIGRAPH_DJ` - j → dj

**Pattern**: Flag `j` that should be written as `dj` for the /dʒ/ sound

**Examples**:

- `janta` → `djanta` (dinner)
- `jinela` → `djinela` (window)
- BUT: `ja` stays `ja` (already)

**Implementation**: Check if word exists in word list with `dj` variant

---

##### `ALUPEC_DIGRAPH_LH` - li/ly → lh

**Pattern**: Flag `li` or `ly` before vowels that should be `lh` for /ʎ/ sound

**Examples**:

- `familia` → `familha` (family)
- `filio` → `filhu` (son)
- BUT: `lista` stays `lista` (list)

**Implementation**: Check if word exists in word list with `lh` variant

---

##### `ALUPEC_DIGRAPH_NH` - Various → nh

**Pattern**: Flag patterns that should use `nh` for /ɲ/ sound

**Examples**:

- `banha` (correct ALUPEC)
- Various Portuguese patterns → `nh`

**Implementation**: Check if word exists in word list with `nh` spelling

---

#### P3: Function Word - i → e

**Pattern**: Flag `i` when used as conjunction "and" (should be `e`)

**Challenge**: The letter `i` appears in many contexts:

- As conjunction: "pai i mae" → "pai e mae" (father and mother)
- In words: "mininu" (child) - don't change!
- As pronoun: "i" meaning "he/she" in some dialects

**Heuristics**:

1. After word boundary + before word boundary
2. After punctuation (comma, period)
3. Between two nouns (requires basic POS)

**Implementation**: Context-aware regex with fallback to simple heuristics

---

#### P4: TMA Marker Consistency

**Pattern**: Flag inconsistent use of tense-mood-aspect markers within a document

**TMA Markers**:

- `ta` - progressive/habitual
- `sta` - progressive (Sotavento)
- `sa` - progressive (Barlavento)

**Challenge**: Mixing `ta` and `sta` in the same document suggests inconsistent dialect usage

**Implementation**:

1. Track all TMA marker occurrences across document
2. Detect dominant pattern
3. Flag deviations from dominant pattern

**Reference**: `phase1-context-prime.md` Section 2.4

---

#### P5: ka Negation Validation

**Pattern**: Validate that `ka` appears before verbs (not arbitrarily)

**Examples**:

- `N ka kume` (I don't eat) - correct
- `Ka bon` - potentially incorrect usage

**Challenge**: Requires verb detection to validate position

**Implementation Options**:

1. Build verb list from dictionary
2. Use heuristic patterns (ka + known verb stems)
3. Defer to Phase 2 with proper POS tagging

**Reference**: `phase1-context-prime.md` Section 2.5

---

## 3. Research Plan: Peace Corps Dictionary Processing

### Data Source

**Primary Source**: Peace Corps Kriolu-English Dictionary

- Available as PDF
- Contains ~5000+ entries
- Includes example sentences

**Secondary Sources** (for validation):

- ALUPEC official documentation
- Cape Verdean government publications
- Academic papers on Kriolu orthography

### Research Questions

1. **Format Analysis**
   - What is the exact format of the PDF?
   - Are entries structured consistently?
   - How are variants/alternative spellings indicated?

2. **Entry Structure**
   - Headword format (ALUPEC or mixed?)
   - Part-of-speech tagging present?
   - Definition structure
   - Example sentence availability

3. **Coverage Assessment**
   - How many unique ALUPEC words?
   - Coverage of digraph words (dj, lh, nh)?
   - Verb list availability for negation rule?

4. **Dialect Handling**
   - Sotavento vs Barlavento variants marked?
   - Which dialect is primary?
   - How to handle variants in word list?

### Processing Pipeline

```
┌─────────────────────────────────────────────────────────────┐
│                    Peace Corps Dictionary                    │
│                         (PDF)                                │
└─────────────────────────────────────────────────────────────┘
                            │
                            ▼
┌─────────────────────────────────────────────────────────────┐
│                   1. Data Extraction                         │
│  - PDF to text conversion                                    │
│  - Structure identification                                  │
│  - Entry boundary detection                                  │
└─────────────────────────────────────────────────────────────┘
                            │
                            ▼
┌─────────────────────────────────────────────────────────────┐
│                   2. Parsing & Normalization                 │
│  - Extract headword, POS, definition                         │
│  - Normalize to ALUPEC orthography                           │
│  - Identify variant spellings                                │
└─────────────────────────────────────────────────────────────┘
                            │
                            ▼
┌─────────────────────────────────────────────────────────────┐
│                   3. Validation                              │
│  - Verify ALUPEC spelling patterns                           │
│  - Flag uncertain entries                                    │
│  - Cross-reference with known rules                          │
└─────────────────────────────────────────────────────────────┘
                            │
                            ▼
┌─────────────────────────────────────────────────────────────┐
│                   4. Output                                  │
│  - Generate alupec-wordlist.json                             │
│  - Generate statistics report                                │
│  - Document uncertain entries                                │
└─────────────────────────────────────────────────────────────┘
```

---

## 4. Implementation Strategy

### Phase 1b-A: Word List Infrastructure (Week 1)

**Goal**: Create reusable word list infrastructure

#### Tasks

1. **Research & Data Acquisition**
   - Obtain Peace Corps Dictionary PDF
   - Evaluate extraction tools (pdf-parse, Tesseract OCR)
   - Document entry format

2. **Schema Design**
   - Design JSON schema for word list
   - Include variant spellings support
   - Add POS tagging where available
   - Include confidence scores

3. **Processing Pipeline**
   - Build extraction script (`scripts/process-dictionary.ts`)
   - Implement normalization rules
   - Create validation checks

4. **Integration**
   - Create `packages/text-core/src/data/alupec-wordlist.json`
   - Build `packages/text-core/src/alupec/wordlist.ts` utilities
   - Add word lookup functions

#### Deliverables

- `data/alupec-wordlist.json` (2000+ entries)
- `packages/text-core/src/alupec/wordlist.ts`
- Processing documentation

---

### Phase 1b-B: Word-Based Digraph Rules (Week 2)

**Goal**: Implement 3 digraph rules using word list validation

#### Tasks

1. **Rule Framework**
   - Create `packages/text-core/src/alupec/rules/digraphs-wordlist.ts`
   - Design word-list-aware rule type
   - Implement word boundary detection

2. **Individual Rules**
   - Implement `ALUPEC_DIGRAPH_DJ` (j → dj)
   - Implement `ALUPEC_DIGRAPH_LH` (li → lh)
   - Implement `ALUPEC_DIGRAPH_NH` (nh patterns)

3. **Testing**
   - Create test fixtures with known digraph words
   - Measure false positive rate
   - Validate autofix suggestions

#### Deliverables

- 3 new digraph rules in production
- Test fixtures in `__fixtures__/`
- <5% false positive rate

---

### Phase 1b-C: Context-Aware Rules (Week 3)

**Goal**: Implement rules requiring context or document state

#### Tasks

1. **i → e Conjunction Rule**
   - Develop context heuristics
   - Implement `ALUPEC_FUNC_I` rule
   - Test against real Kriolu text

2. **TMA Consistency Tracking**
   - Design document-level state interface
   - Implement `ALUPEC_TMA_INCONSISTENT` rule
   - Track marker usage across document

3. **ka Negation (if verb list available)**
   - Extract verb list from dictionary
   - Implement basic verb detection
   - Create `ALUPEC_NEGATION_KA` rule

#### Deliverables

- 2-3 context-aware rules in production
- Document-level check capability
- Updated CheckContext interface

---

## 5. Technical Architecture

### Word List Schema

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "title": "ALUPEC Word List",
  "type": "object",
  "properties": {
    "version": { "type": "string" },
    "source": { "type": "string" },
    "generated_at": { "type": "string", "format": "date-time" },
    "stats": {
      "type": "object",
      "properties": {
        "total_entries": { "type": "integer" },
        "verified_entries": { "type": "integer" },
        "with_variants": { "type": "integer" }
      }
    },
    "entries": {
      "type": "array",
      "items": {
        "type": "object",
        "properties": {
          "word": { "type": "string", "description": "ALUPEC spelling" },
          "variants": {
            "type": "array",
            "items": { "type": "string" },
            "description": "Alternative/incorrect spellings"
          },
          "pos": {
            "type": "string",
            "enum": [
              "noun",
              "verb",
              "adj",
              "adv",
              "prep",
              "conj",
              "pron",
              "other"
            ]
          },
          "dialect": {
            "type": "string",
            "enum": ["common", "sotavento", "barlavento"]
          },
          "alupec_verified": { "type": "boolean" },
          "confidence": { "type": "number", "minimum": 0, "maximum": 1 }
        },
        "required": ["word"]
      }
    }
  }
}
```

### Sample Word List Entry

```json
{
  "word": "djanta",
  "variants": ["janta", "djánta"],
  "pos": "noun",
  "dialect": "common",
  "alupec_verified": true,
  "confidence": 0.95
}
```

### Integration Points

```
packages/text-core/
├── src/
│   ├── alupec/
│   │   ├── wordlist.ts          # Word list utilities
│   │   ├── rules/
│   │   │   ├── digraphs.ts      # Existing ch→tx rule
│   │   │   └── digraphs-wordlist.ts  # NEW: Word-based digraph rules
│   │   └── index.ts             # Updated exports
│   ├── qc/
│   │   └── types.ts             # Updated CheckContext for document state
│   └── data/
│       └── alupec-wordlist.json # NEW: Generated word list
```

### Word List Utilities API

```typescript
// packages/text-core/src/alupec/wordlist.ts

export interface WordListEntry {
  word: string;
  variants?: string[];
  pos?: PartOfSpeech;
  dialect?: "common" | "sotavento" | "barlavento";
  alupec_verified?: boolean;
  confidence?: number;
}

export interface WordList {
  version: string;
  entries: WordListEntry[];
}

// Lookup functions
export function hasWord(word: string): boolean;
export function getEntry(word: string): WordListEntry | undefined;
export function getVariants(word: string): string[];
export function isVerb(word: string): boolean;
export function getCorrectSpelling(variant: string): string | undefined;
```

---

## 6. Success Criteria

### Quantitative Metrics

| Metric                  | Target | Measurement                   |
| ----------------------- | ------ | ----------------------------- |
| Word list entries       | 2000+  | Count of verified entries     |
| Digraph false positives | <5%    | Manual review of 100 samples  |
| i→e accuracy            | >90%   | Test against annotated corpus |
| TMA detection           | 100%   | All markers identified        |
| Processing time         | <100ms | Full document check           |

### Qualitative Criteria

- [ ] Peace Corps Dictionary successfully processed into structured JSON
- [ ] Word list schema documented and versioned
- [ ] All 3 digraph rules implemented with word validation
- [ ] i → e conjunction rule has clear heuristics documented
- [ ] TMA consistency tracking works across multi-line documents
- [ ] No regression in existing Phase 1 rules
- [ ] All rules have autofix suggestions where applicable

### Definition of Done

1. All P1-P4 features implemented and tested
2. Documentation updated in `quickstart.md`
3. Test fixtures created for all new rules
4. False positive rate measured and documented
5. Code review completed
6. PR merged to main branch

---

## 7. Dependencies & Risks

### Dependencies

| Dependency                 | Required For | Status                       | Mitigation                   |
| -------------------------- | ------------ | ---------------------------- | ---------------------------- |
| Peace Corps Dictionary PDF | Word list    | Needed                       | Research alternative sources |
| PDF extraction tools       | Processing   | Available                    | pdf-parse, Tesseract         |
| ALUPEC validation rules    | Verification | In `phase1-context-prime.md` | Reference existing docs      |

### Risks

| Risk                              | Likelihood | Impact | Mitigation                               |
| --------------------------------- | ---------- | ------ | ---------------------------------------- |
| Dictionary format inconsistent    | Medium     | High   | Manual review of edge cases              |
| Low word coverage for digraphs    | Medium     | Medium | Supplement with academic sources         |
| i→e heuristics too complex        | Low        | Medium | Start with high-confidence patterns only |
| POS tagging unavailable           | High       | Medium | Defer negation rule to Phase 2           |
| Dialect variants create conflicts | Medium     | Low    | Default to Sotavento, document variants  |

### Mitigation Strategies

1. **Dictionary Format Issues**
   - Start with manual extraction of 100 entries to validate approach
   - Build robust error handling in parser
   - Flag uncertain entries for manual review

2. **Low Coverage**
   - Supplement with ALUPEC academic papers
   - Allow community contributions to word list
   - Mark low-confidence entries separately

3. **Context Complexity**
   - Start with simple heuristics
   - Add complexity based on real-world feedback
   - Keep "prototype-first" philosophy

---

## 8. Open Questions

### For Research Phase

1. Where is the Peace Corps Dictionary PDF available?
2. Are there other structured Kriolu word lists available?
3. What is the expected overlap between dictionary entries and common words?

### For Implementation Phase

1. Should word list be bundled in package or loaded dynamically?
2. How to handle updates to word list without breaking existing rules?
3. Should we support user-contributed word list extensions?

### For Testing Phase

1. Is there an annotated Kriolu corpus for accuracy testing?
2. What is acceptable false positive rate for production?
3. How to gather user feedback on rule accuracy?

---

## 9. Timeline

### Week 1: Word List Infrastructure

- Days 1-2: Research and data acquisition
- Days 3-4: Schema design and processing pipeline
- Day 5: Integration and initial word list generation

### Week 2: Digraph Rules

- Days 1-2: Rule framework and j→dj implementation
- Days 3-4: li→lh and nh rules
- Day 5: Testing and false positive measurement

### Week 3: Context-Aware Rules

- Days 1-2: i→e conjunction heuristics
- Days 3-4: TMA consistency tracking
- Day 5: Integration testing and documentation

### Week 4: Polish & Review

- Days 1-2: Address edge cases and bugs
- Days 3-4: Documentation and test fixtures
- Day 5: Code review and merge

---

## 10. References

### Internal Documents

- `specs/001-trust-guards/tasks.md` - Original task list with deferred items
- `docs/skrebe/00-mvp/phase1-context-prime.md` - ALUPEC rules reference
- `docs/skrebe/00-mvp/roadmap.md` - Product roadmap
- **[dictionary-extraction-strategy.md](./dictionary-extraction-strategy.md)** - Detailed extraction plan using Docling (IBM Research)

### External Resources

- Peace Corps Kriolu-English Dictionary
- ALUPEC official orthography documentation
- Cape Verdean Kriolu Wikipedia articles
- Academic papers on Kriolu orthography

---

## Appendix A: Phase 1b Checklist

### Infrastructure

- [x] Obtain Peace Corps Dictionary PDF
- [x] Design word list JSON schema
- [x] Build processing pipeline script (Docling)
- [x] Generate `alupec-wordlist.json` (3,653 entries)
- [x] Create `wordlist.ts` utilities

### Digraph Rules (P2)

- [x] Implement `ALUPEC_DIGRAPH_DJ` (j → dj)
- [x] Implement `ALUPEC_DIGRAPH_LH` (li → lh)
- [x] Implement `ALUPEC_DIGRAPH_NH` (nh patterns)
- [x] Measure false positive rate (<5%)

### Function Word Rules (P3)

- [x] Implement `ALUPEC_FUNC_I_TO_E` (i → e conjunction)

### Phase 1c Rules (P4-P5, PR #6)

- [x] Implement `ALUPEC_TMA_INCONSISTENT` (TMA tracking) → [phase1c-tma-consistency.md](./phase1c-tma-consistency.md)
- [x] Implement `ALUPEC_NEGATION_KA` (ka validation) → [phase1c-ka-negation.md](./phase1c-ka-negation.md)

### Polish

- [x] Update `quickstart.md` with new rules
- [x] Create test fixtures for all new rules
- [x] Run full build: `pnpm build`
- [x] Add Vitest unit tests (44 tests passing)
- [x] Code review and PR (#4)
