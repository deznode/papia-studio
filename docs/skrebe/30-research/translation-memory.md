# Translation Memory for Skrebe

Research synthesis: A segment-based Translation Memory (TM) system to improve consistency and reduce LLM dependency in Kriolu translation.

---

## Problem

Skrebe currently generates a fresh LLM draft for every translation, even when the same phrase has been translated and approved before. This is:

- **Expensive**: every segment costs an API call
- **Inconsistent**: the LLM may produce different translations for the same source text
- **Wasteful**: approved translations are lost after export

For a low-resource language like Kriolu, every human-approved translation is valuable and should be reused.

## Core Idea

Before calling the LLM, check a local Translation Memory for existing approved translations. Reuse high-confidence matches. Only generate new drafts for unmatched segments.

```
English segment
 │
 ▼
┌─────────────────────────┐
│  Translation Memory      │
│  lookup                  │
├─────────────────────────┤
│  Match found?            │
│  ├─ YES (≥ threshold) ──┼──► Reuse approved translation
│  └─ NO ─────────────────┼──► LLM generates draft
└─────────────────────────┘
 │
 ▼
User edits & approves
 │
 ▼
TM stores approved pair ◄── Memory grows over time
```

## How It Works

### Segment-based matching

Documents are split into segments (typically sentences). Each segment is matched independently against the TM.

```
Document: "Welcome to Papia Studio. You can write in Kriolu."

Segment 1: "Welcome to Papia Studio."  → TM hit  → "Benvindu na Papia Studio."
Segment 2: "You can write in Kriolu."  → TM miss → LLM draft
```

### Fuzzy matching

Real text rarely matches exactly. A similarity score (0.0–1.0) handles near-matches:

| Stored                     | New text                   | Similarity | Action    |
| -------------------------- | -------------------------- | ---------- | --------- |
| "Welcome to Papia Studio." | "Welcome to Papia Studio!" | 0.97       | Reuse     |
| "Welcome to Papia Studio." | "Welcome to our platform." | 0.45       | LLM draft |

A configurable threshold (e.g., 0.85) determines when to reuse vs. regenerate.

### Memory growth

The review log is the natural training ground. When a user approves a translation:

```
User approves segment
 │
 ▼
┌─────────────────────────┐
│  Store in TM:            │
│  source → target         │
│  confidence: 1.0         │
│  approved: true          │
└─────────────────────────┘
```

Over time, the TM builds a **community translation corpus** — invaluable for a low-resource language.

## Integration with Skrebe

### Current workflow

```
English text → LLM draft → User edits → Export
```

### Improved workflow

```
English text → Segmenter → TM lookup → LLM (misses only) → User edits → Review log → TM expansion
```

### Suggestion ranking

When presenting alternatives, TM matches should rank highest:

```
1. Translation Memory match   (highest confidence)
2. Glossary-derived suggestion
3. LLM alternative 1
4. LLM alternative 2
```

Memory-backed suggestions carry the authority of prior human approval.

## Storage Strategy

Skrebe is local-first, which shapes storage options.

### Option A: IndexedDB (recommended for MVP)

- Offline, fast, persistent
- Shared across all documents in the browser
- Natural fit with existing Dexie-based storage
- Can sync to cloud later if needed

### Option B: Inside `.papia.json` bundles

- TM entries travel with the document on export
- Makes bundles **portable knowledge containers**
- Trade-off: TM is per-document, not shared

### Recommended: Both

- **IndexedDB** as the primary, shared TM store
- **Bundle export** includes relevant TM entries so documents carry their translation context

## Key Design Decisions

### What is a "segment"?

Sentence-level splitting works for most translation. Skrebe already has a segment concept in the bundle format (`segments[]`). The TM should align with this existing segmentation.

### Fuzzy matching approach

For Skrebe's scale, string-based fuzzy matching (e.g., Levenshtein distance, n-gram similarity) is sufficient. Vector embeddings are overkill for an MVP but could be added later for semantic matching.

### Confidence model

- `1.0` — user-approved translation
- `0.8–0.99` — fuzzy match of an approved translation
- `0.5–0.79` — LLM-generated, not yet reviewed
- `< 0.5` — low confidence, flag for review

## Long-Term Value

### For Skrebe

- Faster translations (fewer LLM calls)
- Higher consistency across documents
- Better suggestions over time

### For Kriolu preservation

- The TM becomes a structured parallel corpus (English ↔ Kriolu)
- Can be exported for training translation models
- Feeds into ASR post-processing improvements
- Contributes to the broader Kriolu language infrastructure

### Pipeline vision

```
Review Log → Translation Memory → Training Data → Better Models
```

Each user interaction makes the system smarter.

## Open Questions

1. **Conflict resolution**: What happens when two users approve different translations for the same source? First wins? Most recent? User chooses?
2. **Partial matching**: Can TM reuse sub-sentence matches? (e.g., "thank you very much" → "muintu obrigadu" within a longer sentence)
3. **Glossary interaction**: How does TM relate to the glossary? Should glossary terms override TM matches?
4. **Privacy**: If TM is shared across documents, are there scenarios where translation data shouldn't leak between projects?

## Related

- [ALUPEC Linting Architecture](alupec-linting-architecture.md)
- [Tokenizer & Segmenter](tokenizer-segmenter.md) — sentence segmentation prerequisite for TM matching
- [Knowledge Graph](knowledge-graph.md)
- [ADR-0004: Local-First IndexedDB](../../adr/0004-local-first-indexeddb.md)
- [Quality Checks Architecture](../20-architecture/quality-checks.md)
