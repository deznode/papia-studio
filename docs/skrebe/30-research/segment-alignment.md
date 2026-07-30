# Source-Target Segment Alignment — Research

Research synthesis on how production CAT tools handle source-target segment alignment, informing Skrebe's TM ingestion architecture.

**Date:** 2026-03-16
**Context:** Deciding alignment strategy for TM ingestion in Theme 1 (Translation Memory + Eval Harness).

---

## The Problem

In a bilingual translation editor:

- Source text (English) is split into segments (paragraphs/sentences)
- Target text (Kriolu) is the translation of those segments
- The user edits the target freely

How do you maintain alignment between source segment N and target segment N when the translator splits, merges, or reorders paragraphs?

---

## How XLIFF Represents Alignment

XLIFF (the industry standard bilingual format) uses **strictly 1:1, ID-based** alignment.

```xml
<trans-unit id="para-001">
  <source>The sun rises in the east.</source>
  <target>Sol ta nase na lesti.</target>
</trans-unit>
```

One `id` attribute, one source element, one target element. The `id` is the alignment key — position in file is irrelevant. **XLIFF has no native many-to-many construct.**

When merging: two trans-units are joined into one with a longer source+target text.
When splitting: one trans-unit becomes two, with target text in the first segment only.

---

## How CAT Tools Handle Alignment Internally

### The Universal Model

All major tools (Trados, memoQ, OmegaT, MateCat, Phrase, Smartcat) use the same fundamental model:

1. **At import time:** source document is segmented and each segment gets a stable ID
2. **During translation:** each source segment is displayed in a locked left column; translator types in the right column
3. **The mapping is 1:1 by construction.** The translator cannot create a "free" target paragraph without a corresponding source.

This is called the **"bilingual table" or "translation grid"** model.

### Tool-Specific Details

**OmegaT:** No split/merge in normal editor. Segmentation rules modified via Groovy scripts (destructive re-segmentation). TM stored in `project_save.tmx` with text + context lookup.

**memoQ:** Split (Ctrl+T) creates two source segments; target stays in first. Merge (Ctrl+J) joins both source and target text into one segment. Has TM-driven segmentation that can auto-split/join before translation.

**Trados:** Uses `.sdlxliff` files with `mid` attributes. Merge across paragraph boundaries since 2017 (opt-in). Source segments are locked by default.

**MateCat:** Can only re-join previously split segments (tracks split history). Cannot arbitrarily merge independent segments.

---

## What Happens When Counts Differ

### During Active Translation (in a CAT tool)

This **structurally cannot happen** because the source is locked and the UI has discrete rows.

### During Legacy Alignment (retrofitting old translations)

All alignment tools (MateCat Aligner, XTM Aligner, OmegaT Aligner) handle this the same way:

1. Auto-align using heuristics (Gale-Church algorithm or similar)
2. Expose mismatches as a UI problem — show side-by-side with gaps
3. Human manually corrects until every source has exactly one target
4. **Segments without a counterpart are dropped from TMX export**

XTM documentation: "Any source cells without corresponding target text will be ignored."

**Key takeaway:** Many-to-many alignment is a precursor problem solved before TM ingestion, not a state the TM can represent.

---

## What This Means for Skrebe

### Current Model

Skrebe stores source and target as plain text. Segments are derived from target text by paragraph boundaries. Alignment is purely positional: source paragraph N = target paragraph N.

### Why This Is Architecturally Correct

All enterprise CAT tools also use positional alignment when segment counts match. The ID-based model only adds value when you need to reorder or handle gaps. Skrebe's workflow (paste English → translate → edit Kriolu) naturally preserves paragraph structure.

### The Divergence from CAT Tools

Enterprise tools prevent mismatches by locking the source. Skrebe's free-text editor allows users to freely add/remove paragraphs in the target. This means:

- Mismatches are possible (user adds a blank line → extra paragraph)
- They need to be detected and handled gracefully

### Recommended Strategy

**For TM ingestion:**

1. **Only ingest 1:1 aligned pairs** — when user approves target segment N, pair with source paragraph N
2. **When counts match:** ingest normally
3. **When counts differ:** skip TM ingestion + show warning. Do not attempt alignment heuristics.
4. This matches XTM's approach: "cells without a counterpart are ignored"

**For the user experience:**

Show a count-mismatch warning when `sourceParagraphs.length !== targetParagraphs.length`. This makes the implicit alignment contract visible to the user.

**For future improvement:**

Add `sourceSegmentId` to the `Segment` type for explicit alignment. Derive source segments at import time and link them when translation is triggered. This deferred enhancement would make alignment survive reordering without needing positional indexing.

---

## Honest Assessment: Skrebe vs. Enterprise CAT Tools

| Capability               | Enterprise CAT               | Skrebe (recommended)                     |
| ------------------------ | ---------------------------- | ---------------------------------------- |
| Source segment locking   | Yes, architectural           | No — soft warning only                   |
| Alignment model          | ID-based, 1:1                | Positional, explicit via paragraph index |
| Split/merge handling     | UI-enforced, pre-translation | Count mismatch warning                   |
| TM ingestion on mismatch | Structurally impossible      | Skip + warn                              |
| TM format                | TMX (industry standard)      | IndexedDB + TMX export                   |

The enterprise tools solve alignment by constraining the UX. Skrebe's free-text editor requires detecting mismatches explicitly rather than preventing them. The guard (skip + warn) is the minimum correct solution.

---

## Sources

- XLIFF 1.2 Specification, OASIS (2007): `trans-unit` with required `id` attribute
- XLIFF 2.1 OASIS Standard (2018): `unit` + `segment` elements
- TMX 1.4b Specification, LISA OSCAR
- memoQ Documentation — Joining and Splitting Segments, TM-Driven Segmentation
- Trados Community — Splitting and Merging Segments in Aligner
- XTM Advanced Text Aligner — "cells without a counterpart are ignored"
- MateCat GitHub Issue #30 (2018) — merge restriction (rejoin-only policy)
- Kevin Lossner, Translation Tribulations — Paragraph Segmentation (2024)

## Related

- [Translation Memory](translation-memory.md) — Core TM concept
- [TM Storage Best Practices](translation-memory-storage.md) — Storage architecture and fuzzy matching
- [Tokenizer & Segmenter](tokenizer-segmenter.md) — Sentence segmentation prerequisite
