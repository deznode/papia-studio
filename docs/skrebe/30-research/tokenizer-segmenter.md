# Kriolu Tokenizer & Sentence Segmenter

Research synthesis: A custom tokenization pipeline for Cape Verdean Kriolu that serves as the foundation layer for linting, dictionary lookup, translation memory, and suggestion quality.

---

## Problem

Nearly every Skrebe feature depends on correctly splitting text:

- ALUPEC linting
- Dictionary lookup
- Translation memory
- Suggestion generation
- Annotation spans (highlighting)
- Review logs

If tokenization is wrong, everything downstream becomes unreliable. Currently, linter rules operate on raw text with regex — no structured tokenization step exists.

### Why Standard Tokenizers Fail for Kriolu

Most tokenizers assume English grammar rules. Cape Verdean Kriolu has patterns they handle poorly:

| Pattern                | Example             | Challenge                                      |
| ---------------------- | ------------------- | ---------------------------------------------- |
| Clitic-like structures | `pa bu`, `di nos`   | Look like separate words but function as units |
| Frequent particles     | `ta`, `sta`, `ba`   | Short, ambiguous without context               |
| Multi-word expressions | `pa modi`, `dja ki` | Semantic units split by whitespace             |
| Contractions           | `N ta`, `N sta`     | Single-letter pronoun + marker                 |
| TMA markers            | `sta ta`, `sa ta`   | Multi-word forms must match before single-word |

**Example**: Naive vs. linguistic tokenization:

```
Input: "N ta bai kasa pa modi N ten trabadju."

Naive:       ["N", "ta", "bai", "kasa", "pa", "modi", "N", "ten", "trabadju"]
Linguistic:  ["N", "ta", "bai", "kasa", "pa modi", "N", "ten", "trabadju"]
```

`pa modi` ("because") is a semantic unit. Splitting it loses meaning and breaks phrase-level features like TM matching.

## Pipeline Design

```
Raw text
 │
 ▼
┌─────────────────────────┐
│  1. Normalize            │  smart quotes, whitespace, line endings
├─────────────────────────┤
│  2. Sentence segmenter   │  split on sentence boundaries (.!?)
├─────────────────────────┤
│  3. Word tokenizer       │  split on whitespace within sentences
├─────────────────────────┤
│  4. Phrase detector       │  merge known multi-word expressions
├─────────────────────────┤
│  5. Token metadata        │  attach start/end offsets + type
└─────────────────────────┘
 │
 ▼
Token[] with precise character positions
```

### Step 1 — Text normalization

Normalize formatting differences before any splitting: smart quotes → straight quotes, multiple spaces → single space, consistent line endings.

### Step 2 — Sentence segmentation

Split text into sentences using punctuation boundaries (`.`, `!`, `?`). Sentences are the natural unit for translation memory matching.

**Relationship to existing segments**: Skrebe currently segments at paragraph boundaries (`\n\n`) via `deriveSegments()` in `bundle/segments.ts`. The tokenizer's sentence segmenter would operate _within_ paragraphs — a finer granularity. Both levels are useful: paragraphs for document structure, sentences for TM matching and linguistic analysis.

### Step 3 — Word tokenization

Split sentences on whitespace. This is the naive starting point, refined by the next step.

### Step 4 — Phrase detection

Merge adjacent tokens that form known multi-word expressions. This is the most Kriolu-specific step.

Known multi-word expressions:

```
pa modi     ("because")
dja ki      ("since")
pa ki       ("so that")
txeu bes    ("many times")
sta ta      (progressive marker, Barlavento)
sa ta       (progressive marker, informal)
```

This list should grow from the wordlist, glossary, and TM as the system matures.

### Step 5 — Token metadata

Each token carries its character offsets for precise annotation positioning:

```
Token {
  text:  string              — the token text
  start: number              — start character offset in original text
  end:   number              — end character offset (exclusive)
  type:  "word" | "punctuation" | "phrase"
}
```

These offsets enable CodeMirror to highlight exactly the right characters — no more regex-approximate spans.

## How Each System Benefits

```
                    ┌─────────────────────────┐
                    │      Tokenizer           │
                    │  (foundation layer)      │
                    └───────────┬─────────────┘
                                │
          ┌─────────────────────┼─────────────────────┐
          ▼                     ▼                     ▼
┌─────────────────┐  ┌─────────────────┐  ┌─────────────────┐
│  ALUPEC Linter   │  │  Translation    │  │  Knowledge      │
│  precise spans,  │  │  Memory         │  │  Graph          │
│  phrase-aware    │  │  sentence-level │  │  word & phrase   │
│  rules           │  │  matching       │  │  node creation   │
└─────────────────┘  └─────────────────┘  └─────────────────┘
```

| System             | Without tokenizer                    | With tokenizer                              |
| ------------------ | ------------------------------------ | ------------------------------------------- |
| ALUPEC linter      | Regex on raw text, imprecise spans   | Token-level rules, exact highlights         |
| Dictionary lookup  | Splits on whitespace, misses phrases | Recognizes multi-word entries               |
| Translation memory | Paragraph-level matching only        | Sentence-level matching, higher TM hit rate |
| Suggestions        | Misaligned with text                 | Precisely positioned                        |
| Knowledge graph    | Manual word extraction               | Automatic node candidate detection          |

## Token Frequency Tracking

A valuable side effect: track how often each token appears across documents.

```
txeu   → 142 uses
muintu → 31 uses
```

This enables:

- Recommending more common variants to users
- Identifying emerging vocabulary
- Informing dialect preference statistics
- Feeding usage data into the knowledge graph

## Shared Linguistic Engine

The tokenizer naturally lives in `text-core`, making it available to both Skrebe and Papia ASR. ASR post-processing (cleaning up transcribed audio) needs the same tokenization and phrase detection. A shared engine means transcription cleanup, linting, and suggestions all use the same language intelligence.

## Open Questions

1. **MWE list management**: Where does the multi-word expression list live? Hardcoded initially, but should it be user-extensible?
2. **Sentence boundary edge cases**: How to handle abbreviations, numbers, and Kriolu-specific punctuation patterns?
3. **Performance**: Should tokenization be incremental (only re-tokenize changed regions) for large documents?
4. **Paragraph vs. sentence segments**: Should TM operate at sentence level, paragraph level, or both? Current `reconcileSegments()` uses paragraphs — do we add a sentence layer inside?
5. **Integration order**: Should the tokenizer be built before or in parallel with TM? It's a prerequisite for high-quality TM matching.

## Related

- [ALUPEC Linting Architecture](alupec-linting-architecture.md) — the tokenizer feeds all linting layers
- [Translation Memory](translation-memory.md) — sentence segmentation enables segment-based TM
- [Knowledge Graph](knowledge-graph.md) — tokenizer produces word/phrase candidates for graph nodes
- [Quality Checks Architecture](../20-architecture/quality-checks.md) — current pipeline without tokenization
- [Kriolu Orthography Sources](kriolu-orthography-sources.md) — multi-word TMA markers that need phrase detection
