# Kriolu Linguistic Knowledge Graph

Research synthesis: A structured knowledge graph that connects Skrebe's language resources into a unified, queryable system for Cape Verdean Kriolu.

---

## Problem

Skrebe's language resources are currently siloed:

| Resource                       | Location                       | Used By        |
| ------------------------------ | ------------------------------ | -------------- |
| ALUPEC wordlist (3653 entries) | `text-core/alupec/wordlist.ts` | Linter rules   |
| Glossary entries               | Per-document in `.papia.json`  | Glossary check |
| Translation memory             | Not yet built                  | —              |
| Review log                     | Not yet built                  | —              |

Each resource is accessed through its own API with its own data model. There's no way to ask cross-cutting questions like: "What's the canonical ALUPEC spelling of this word, what dialect is it from, and how has it been translated before?"

For a low-resource language, every curated data point is precious. Connecting them multiplies their value.

## Core Idea

A Linguistic Knowledge Graph (LKG) stores language information as **nodes and relationships** rather than flat lists. Instead of separate lookups, the system queries a connected network.

```
┌─────────┐    expresses    ┌─────────┐
│  Word    │───────────────►│ Concept  │
│ benvindu │                │ welcome  │
└────┬─────┘                └─────────┘
     │
     │ appears_in
     ▼
┌──────────────────────────┐
│  Phrase                   │
│ "Benvindu na Papia Studio"│
└────┬─────────────────────┘
     │
     │ translation_of
     ▼
┌──────────────────────────┐
│  Phrase                   │
│ "Welcome to Papia Studio" │
└──────────────────────────┘
```

## Node Types

### Word

The atomic unit. Represents a single Kriolu word with its linguistic metadata.

- Text (ALUPEC canonical form)
- Part of speech
- Dialect (sotavento / barlavento / neutral)
- Known variants (non-ALUPEC spellings)

### Concept

A meaning that one or more words express. Bridges Kriolu and English.

- English meaning
- Semantic category (greeting, kinship, food, etc.)

### Phrase

A multi-word expression or sentence, in either language.

- Text
- Usage context
- Dialect affinity

### Example

A paired sentence showing a word or phrase in context.

- Kriolu sentence
- English sentence
- Source attribution

## Relationships

```
Word ──expresses──► Concept
Word ──appears_in──► Phrase
Word ──variant_of──► Word        (e.g., txeu ↔ muintu for "many")
Phrase ──translation_of──► Phrase
Example ──illustrates──► Word
```

These relationships enable queries that no single resource can answer alone.

## How Skrebe Would Use the Graph

### Smarter linting

```
User types: "Ben vindo"
 │
 ▼
Graph lookup: "ben vindo" → variant_of → "benvindu" (canonical)
 │
 ▼
Suggestion: "Benvindu"
```

The linter gains access to variant mappings, dialect information, and usage patterns — all from the same query.

### Translation suggestions with context

```
User translates: "Thank you very much"
 │
 ▼
Graph: "thank you" → expresses → obrigadu
       "very much" → expresses → muintu
 │
 ▼
Constructed suggestion: "Muintu obrigadu"
```

Sub-phrase matching within longer sentences, informed by known relationships.

### Dialect-aware recommendations

```
Graph knows:
  txeu   → dialect: sotavento, means: many/much
  muintu → dialect: neutral,   means: many/much

User preference: neutral
 │
 ▼
Recommend: muintu (more neutral variant)
```

## Unifying Existing Resources

The graph doesn't replace existing data — it connects it.

```
┌──────────────────┐     ┌──────────────────┐
│  ALUPEC Wordlist │────►│  Word nodes       │
│  (3653 entries)  │     │  + POS, dialect   │
└──────────────────┘     └──────────────────┘

┌──────────────────┐     ┌──────────────────┐
│  Glossary        │────►│  Concept nodes    │
│  (per-document)  │     │  + policy links   │
└──────────────────┘     └──────────────────┘

┌──────────────────┐     ┌──────────────────┐
│  Translation     │────►│  Phrase nodes     │
│  Memory          │     │  + translation    │
└──────────────────┘     │    relationships  │
                         └──────────────────┘

┌──────────────────┐     ┌──────────────────┐
│  Review Log      │────►│  Usage frequency  │
│                  │     │  + confidence     │
└──────────────────┘     └──────────────────┘
```

## Storage Approach

At Skrebe's current scale, a full graph database (Neo4j, etc.) is unnecessary. A **JSON graph** stored locally fits the local-first philosophy.

- Nodes and relationships as JSON arrays
- In-memory index for fast lookup
- Persisted in IndexedDB alongside other Skrebe data
- Exportable as part of `.papia.json` bundles for portability

The data structure can evolve. Starting simple (flat JSON) allows iteration without infrastructure overhead.

## Long-Term Value

### Self-improving system

```
User text → Tokenizer → Knowledge Graph → Linter → TM → LLM
     ▲                                                    │
     └────────── User edits ◄── Review Log ◄──────────────┘
                                    │
                                    ▼
                            Graph expansion
```

Every user interaction potentially adds knowledge: new word confirmations, translation approvals, dialect preferences. The graph grows organically.

### Dataset creation

Over time the graph becomes a **structured Kriolu linguistic dataset** useful for:

- Training translation and language models
- ASR post-processing (matching transcribed audio to known words)
- Linguistic research on Cape Verdean Kriolu
- Educational tools and dictionaries

### Low-resource language advantage

For major languages, massive datasets already exist. For Kriolu, data must be curated. A knowledge graph lets Papia Studio **grow its own linguistic infrastructure** — each user contributing to a shared resource.

## Phasing

| Phase | Scope                                                | Depends On                |
| ----- | ---------------------------------------------------- | ------------------------- |
| 1     | Word nodes from existing wordlist + variant mappings | Nothing (data exists)     |
| 2     | Concept nodes bridging Kriolu ↔ English              | Glossary maturity         |
| 3     | Phrase nodes from Translation Memory                 | TM implementation         |
| 4     | Usage frequency from Review Log                      | Review log implementation |
| 5     | Dialect relationship enrichment                      | Community feedback        |

Phase 1 could start immediately — the 3653-entry wordlist already contains word, POS, dialect, and variant data.

## Open Questions

1. **Granularity**: How fine-grained should relationships be? Every word-to-concept link, or only curated high-value connections?
2. **Conflict handling**: When wordlist and TM disagree (e.g., different preferred translations), which source wins?
3. **Community contribution**: Should users be able to propose graph additions? What's the review process?
4. **Scale trajectory**: At what point does JSON-in-IndexedDB become a bottleneck? What's the migration path?

## Related

- [ALUPEC Linting Architecture](alupec-linting-architecture.md)
- [Translation Memory](translation-memory.md)
- [Tokenizer & Segmenter](tokenizer-segmenter.md) — produces word/phrase candidates for graph nodes
- [Quality Checks Architecture](../20-architecture/quality-checks.md)
- [ADR-0006: Word List Validation](../../adr/0006-word-list-validation.md)
- [Kriolu ALUPEC Orthography & Dialects](kriolu-alupec-orthography-dialects.md)
