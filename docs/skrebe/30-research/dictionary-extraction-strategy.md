# Dictionary Extraction Strategy

**Status**: Planning (Not Yet Implemented)
**Prerequisite For**: [Phase 1b Plan](./phase1b-plan.md)
**Date**: 2026-01-11

---

## Executive Summary

This document outlines the strategy for extracting structured data from the Peace Corps English-to-Kriolu Dictionary PDF. The extracted word list will enable advanced ALUPEC rules that require word validation to avoid false positives.

**Key Decision**: Use **Docling** (IBM Research) for extraction due to its computer vision-based layout understanding and RAG-optimized output.

---

## 1. Tool Analysis & Selection

### Recommended: Docling

[Docling](https://github.com/docling-project/docling) is an open-source document processing toolkit from IBM Research with 49.5k+ GitHub stars.

#### Why Docling

| Capability                | Docling             | pdf-parse        | PyMuPDF      | Claude Vision |
| ------------------------- | ------------------- | ---------------- | ------------ | ------------- |
| **2-Column Layout**       | CV-based detection  | Manual splitting | Manual       | Good          |
| **Bold/Italic Detection** | Preserved           | Lost             | Partial      | Good          |
| **Schema Extraction**     | Pydantic models     | Manual regex     | Manual regex | Prompt-based  |
| **Processing Speed**      | 30x faster than OCR | Fast             | Fast         | API latency   |
| **Cost**                  | Free (local)        | Free             | Free         | API costs     |
| **RAG Optimization**      | Built-in            | None             | None         | None          |

#### Alternative Tools Considered

1. **pdf-parse (Node.js)** - Fast but loses formatting, requires extensive regex
2. **PyMuPDF (fitz)** - Good text extraction but no layout understanding
3. **Claude Vision** - High accuracy but expensive for bulk processing
4. **Adobe PDF Extract API** - Excellent but costly for large documents
5. **Tesseract OCR** - For scanned PDFs, but this dictionary is text-based

### Docling Key Features

```python
# Pydantic schema extraction - define output structure
from docling.document_extractor import DocumentExtractor

extractor = DocumentExtractor(allowed_formats=[InputFormat.PDF])
result = extractor.extract(source="dictionary.pdf", schema=MySchema)
```

- **Computer Vision Models**: Understands document layout, not just text
- **Structure Preservation**: Maintains tables, headers, formatting hints
- **Pydantic Integration**: Define exact output schema
- **RAG-Ready**: Designed for "getting documents ready for gen AI"
- **Local Processing**: No API costs, runs on your machine

---

## 2. PDF Format Analysis

### Source Document

**Title**: Peace Corps English to Kriolu Dictionary
**Host**: livelingua.com
**Format**: Two-column layout, alphabetically sorted

### Entry Structure

Each dictionary entry follows this pattern:

```
ENGLISH [Sanpajudu] Badiu
```

#### Components

| Component                 | Format              | Example            |
| ------------------------- | ------------------- | ------------------ |
| **English Headword**      | Bold                | **Abandon**        |
| **Sanpajudu**             | Italic, in brackets | _[Seitá]_          |
| **Badiu/Kriolu**          | Regular text        | Bandona            |
| **Part of Speech**        | Abbreviation        | `n.` `v.` `adj.`   |
| **Multiple Translations** | Semicolon-separated | `Un; Na`           |
| **Context Notes**         | Parentheses         | `(time)`, `(math)` |

#### POS Abbreviations

| Abbr   | Part of Speech     |
| ------ | ------------------ |
| `n.`   | Noun               |
| `v.`   | Verb               |
| `adj.` | Adjective          |
| `adv.` | Adverb             |
| `pr.`  | Preposition        |
| `con.` | Conjunction        |
| `Int.` | Interjection       |
| `ia.`  | Indefinite article |

### Sample Entries

```
A [Na] ia. Un; Na
Abandon v. Bandona
Ability n. Djetu; Jeitu
About pr. Sobri; Serka (time); Riba de Hora (~ to go)
Accept [Seitá] v. Seta; Dimiti
Accomplish [Konsigi] v. Konsigi; Alkansa; Kunpri; Da kabamentu
```

### Challenges

1. **Two-column layout** - Must merge correctly
2. **Multi-line entries** - Some entries span multiple lines
3. **Variant spellings** - Both Sanpajudu and Badiu forms
4. **Context notes** - Parenthetical usage hints
5. **Multiple translations** - Semicolon-separated alternatives

---

## 3. Extraction Pipeline

### Overview

```
┌─────────────────────────────────────────────────────────────┐
│                    Peace Corps Dictionary                    │
│                         (PDF)                                │
└─────────────────────────────────────────────────────────────┘
                            │
                            ▼
┌─────────────────────────────────────────────────────────────┐
│             Step 1: Docling Document Extraction              │
│  - Load PDF with DocumentConverter                           │
│  - Process with layout analysis                              │
│  - Export as DoclingDocument                                 │
└─────────────────────────────────────────────────────────────┘
                            │
                            ▼
┌─────────────────────────────────────────────────────────────┐
│             Step 2: Schema-Based Extraction                  │
│  - Apply DictionaryEntry Pydantic schema                     │
│  - Extract structured entries per page                       │
│  - Handle multi-line entries                                 │
└─────────────────────────────────────────────────────────────┘
                            │
                            ▼
┌─────────────────────────────────────────────────────────────┐
│             Step 3: Post-Processing                          │
│  - Normalize to ALUPEC orthography                           │
│  - Deduplicate entries                                       │
│  - Validate POS tags                                         │
│  - Flag uncertain entries                                    │
└─────────────────────────────────────────────────────────────┘
                            │
                            ▼
┌─────────────────────────────────────────────────────────────┐
│             Step 4: Output Generation                        │
│  - Generate alupec-wordlist.json                             │
│  - Generate statistics report                                │
│  - Create TypeScript wrapper                                 │
└─────────────────────────────────────────────────────────────┘
```

### Step 1: Document Extraction

```python
from docling.document_converter import DocumentConverter
from docling.datamodel.base_models import InputFormat

# Initialize converter with PDF support
converter = DocumentConverter(allowed_formats=[InputFormat.PDF])

# Convert PDF to DoclingDocument
result = converter.convert("peace-corps-dictionary.pdf")
doc = result.document
```

### Step 2: Schema-Based Extraction

```python
from docling.document_extractor import DocumentExtractor

# Initialize extractor
extractor = DocumentExtractor(allowed_formats=[InputFormat.PDF])

# Define extraction with schema
entries = extractor.extract(
    source="peace-corps-dictionary.pdf",
    schema=DictionaryEntry
)
```

### Step 3: Post-Processing

```python
def post_process(entries: list[DictionaryEntry]) -> list[WordEntry]:
    """Transform extracted entries to word list format."""
    word_entries = []

    for entry in entries:
        # Normalize Kriolu word (primary form)
        word = normalize_alupec(entry.badiu.split(';')[0].strip())

        # Extract variants
        variants = []
        if entry.sanpajudu:
            variants.append(entry.sanpajudu)

        # Map POS
        pos = map_pos(entry.pos)

        word_entries.append(WordEntry(
            word=word,
            english=entry.english,
            variants=variants,
            pos=pos,
            dialect='badiu',
            alupec_verified=True
        ))

    return deduplicate(word_entries)
```

### Step 4: Output Generation

```python
def generate_output(entries: list[WordEntry], output_path: str):
    """Generate JSON word list with statistics."""
    wordlist = {
        "version": "1.0",
        "source": "peace-corps-dictionary",
        "generated_at": datetime.now().isoformat(),
        "stats": {
            "total_entries": len(entries),
            "with_variants": sum(1 for e in entries if e.variants),
            "by_pos": count_by_pos(entries)
        },
        "entries": [e.model_dump() for e in entries]
    }

    with open(output_path, 'w', encoding='utf-8') as f:
        json.dump(wordlist, f, indent=2, ensure_ascii=False)
```

---

## 4. Schema Design

### Extraction Schema (Pydantic)

```python
from pydantic import BaseModel, Field
from typing import Optional

class DictionaryEntry(BaseModel):
    """Schema for Peace Corps Dictionary entry extraction."""
    english: str = Field(
        description="English headword (bold text)"
    )
    sanpajudu: Optional[str] = Field(
        default=None,
        description="Sanpajudu variant in brackets"
    )
    badiu: str = Field(
        description="Badiu/Kriolu translation(s)"
    )
    pos: Optional[str] = Field(
        default=None,
        description="Part of speech abbreviation"
    )
    translations: list[str] = Field(
        default_factory=list,
        description="All Kriolu translations (semicolon-separated)"
    )
    context_notes: Optional[list[str]] = Field(
        default=None,
        description="Usage notes in parentheses"
    )
```

### Output Schema (JSON)

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "title": "ALUPEC Word List",
  "type": "object",
  "required": ["version", "source", "entries"],
  "properties": {
    "version": {
      "type": "string",
      "description": "Schema version"
    },
    "source": {
      "type": "string",
      "description": "Data source identifier"
    },
    "generated_at": {
      "type": "string",
      "format": "date-time"
    },
    "stats": {
      "type": "object",
      "properties": {
        "total_entries": { "type": "integer" },
        "with_variants": { "type": "integer" },
        "by_pos": {
          "type": "object",
          "additionalProperties": { "type": "integer" }
        }
      }
    },
    "entries": {
      "type": "array",
      "items": {
        "type": "object",
        "required": ["word"],
        "properties": {
          "word": {
            "type": "string",
            "description": "ALUPEC spelling (canonical form)"
          },
          "english": {
            "type": "string",
            "description": "English equivalent"
          },
          "variants": {
            "type": "array",
            "items": { "type": "string" },
            "description": "Alternative/incorrect spellings to flag"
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
              "intj",
              "art",
              "other"
            ]
          },
          "dialect": {
            "type": "string",
            "enum": ["badiu", "sanpajudu", "common"]
          },
          "alupec_verified": {
            "type": "boolean",
            "description": "Whether spelling is verified ALUPEC"
          },
          "confidence": {
            "type": "number",
            "minimum": 0,
            "maximum": 1
          }
        }
      }
    }
  }
}
```

### Sample Output Entry

```json
{
  "word": "djanta",
  "english": "dinner",
  "variants": ["janta"],
  "pos": "noun",
  "dialect": "badiu",
  "alupec_verified": true,
  "confidence": 0.95
}
```

---

## 5. TypeScript Integration

### Module Location

```
packages/text-core/src/
├── alupec/
│   ├── wordlist.ts          # Word list utilities
│   ├── rules/
│   │   └── digraphs-wordlist.ts  # Word-based rules
│   └── index.ts
└── data/
    └── alupec-wordlist.json  # Generated word list
```

### TypeScript Interfaces

```typescript
// packages/text-core/src/alupec/wordlist.ts

export type PartOfSpeech =
  | "noun"
  | "verb"
  | "adj"
  | "adv"
  | "prep"
  | "conj"
  | "pron"
  | "intj"
  | "art"
  | "other";

export type Dialect = "badiu" | "sanpajudu" | "common";

export interface WordEntry {
  word: string;
  english: string;
  variants: string[];
  pos?: PartOfSpeech;
  dialect: Dialect;
  alupec_verified: boolean;
  confidence?: number;
}

export interface WordListStats {
  total_entries: number;
  with_variants: number;
  by_pos: Record<PartOfSpeech, number>;
}

export interface WordList {
  version: string;
  source: string;
  generated_at: string;
  stats: WordListStats;
  entries: WordEntry[];
}
```

### Lookup API

```typescript
// Primary lookup functions
export function hasWord(word: string): boolean;
export function getEntry(word: string): WordEntry | undefined;
export function getVariants(word: string): string[];

// Variant checking (for rules)
export function isVariantOf(variant: string, correct: string): boolean;
export function getCorrectSpelling(variant: string): string | undefined;

// POS-based queries
export function isVerb(word: string): boolean;
export function isNoun(word: string): boolean;
export function getWordsByPos(pos: PartOfSpeech): WordEntry[];

// Search
export function searchWords(query: string): WordEntry[];
```

### Usage in Rules

```typescript
// packages/text-core/src/alupec/rules/digraphs-wordlist.ts
import { getCorrectSpelling, hasWord } from "../wordlist";
import type { ALUPECRule } from "../types";

export const DIGRAPH_DJ_RULE: ALUPECRule = {
  id: "ALUPEC_DIGRAPH_DJ",
  name: "j → dj in ALUPEC words",
  category: "digraph",
  severity: "error",
  message: (match) => {
    const correct = getCorrectSpelling(match);
    return `Use '${correct}' instead of '${match}' in ALUPEC`;
  },
  // Custom matcher using word list
  match: (text: string) => {
    // Find words with 'j' that should be 'dj'
    const words = text.split(/\s+/);
    return words
      .filter((w) => w.includes("j") && !w.includes("dj"))
      .filter((w) => {
        const djVersion = w.replace(/j/g, "dj");
        return hasWord(djVersion);
      });
  },
};
```

---

## 6. RAG Considerations

### Why RAG-Ready Format Matters

The word list will be used in multiple contexts:

1. **Direct Lookup** - Real-time spell checking in text-core
2. **RAG Retrieval** - Semantic search for translation suggestions
3. **Fine-tuning** - Training data for Kriolu language models

### Vector Store Integration

```python
# Example: Loading into ChromaDB
import chromadb
from chromadb.utils import embedding_functions

client = chromadb.Client()
ef = embedding_functions.SentenceTransformerEmbeddingFunction()

collection = client.create_collection(
    name="alupec_wordlist",
    embedding_function=ef
)

# Add entries
for entry in wordlist['entries']:
    collection.add(
        documents=[f"{entry['english']}: {entry['word']}"],
        metadatas=[{
            "pos": entry.get('pos'),
            "dialect": entry['dialect'],
            "variants": ','.join(entry.get('variants', []))
        }],
        ids=[entry['word']]
    )
```

### Chunking Strategy

For RAG, the word list can be chunked by:

1. **Letter groups** - A-Z sections
2. **POS categories** - All verbs, all nouns
3. **Individual entries** - One embedding per word

### Embedding Recommendations

| Use Case           | Embedding Model        | Chunk Size   |
| ------------------ | ---------------------- | ------------ |
| Translation lookup | multilingual-e5-large  | Single entry |
| Spell checking     | all-MiniLM-L6-v2       | By letter    |
| Context search     | text-embedding-3-small | POS groups   |

---

## 7. Implementation Checklist

### Prerequisites

- [ ] Obtain Peace Corps Dictionary PDF
- [ ] Install Docling: `pip install docling[vlm]`
- [ ] Set up scripts directory structure

### Extraction

- [ ] Create `scripts/extract_dictionary.py`
- [ ] Define Pydantic extraction schema
- [ ] Run initial extraction on sample pages
- [ ] Validate extraction accuracy (target: 90%+)
- [ ] Process full dictionary

### Post-Processing

- [ ] Normalize ALUPEC spellings
- [ ] Map POS abbreviations
- [ ] Deduplicate entries
- [ ] Flag low-confidence entries
- [ ] Generate statistics

### Integration

- [ ] Create `data/alupec-wordlist.json`
- [ ] Create `packages/text-core/src/alupec/wordlist.ts`
- [ ] Add TypeScript interfaces
- [ ] Implement lookup functions
- [ ] Build text-core: `pnpm build:core`

### Validation

- [ ] Test `hasWord("djanta")` returns true
- [ ] Test `isVariantOf("janta", "djanta")` returns true
- [ ] Verify entry count (expect 3000-5000)
- [ ] Spot check 50 random entries
- [ ] Measure false positive rate on test corpus

### Documentation

- [ ] Update phase1b-plan.md with results
- [ ] Document any manual corrections needed
- [ ] Create usage examples

---

## 8. Estimated Timeline

| Phase                  | Duration   | Dependencies         |
| ---------------------- | ---------- | -------------------- |
| Setup & Testing        | 1 day      | PDF file access      |
| Full Extraction        | 1 day      | Docling installed    |
| Post-Processing        | 1 day      | Extraction complete  |
| TypeScript Integration | 1 day      | JSON generated       |
| Validation & Fixes     | 1 day      | Integration complete |
| **Total**              | **5 days** |                      |

---

## Related Documents

- [Phase 1b Plan](./phase1b-plan.md) - Parent planning document
- [Phase 1 Context Prime](./phase1-context-prime.md) - ALUPEC rules reference
- [Trust Guards Tasks](../../specs/001-trust-guards/tasks.md) - Original task list

---

## References

### Docling Resources

- [GitHub Repository](https://github.com/docling-project/docling)
- [Documentation](https://docling-project.github.io/docling/)
- [Information Extraction Guide](https://docling-project.github.io/docling/examples/extraction/)
- [DataCamp Tutorial](https://www.datacamp.com/tutorial/docling)

### Dictionary Source

- Peace Corps English to Kriolu Dictionary
- Hosted on livelingua.com
