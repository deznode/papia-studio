# Translation Memory Storage & Export — Research

Research synthesis on TM storage, export formats, and fuzzy matching best practices from production CAT tools.

**Date:** 2026-03-16
**Context:** Informing Theme 1 (Translation Memory + Eval Harness) architecture decisions for Skrebe.

---

## TMX: The Universal TM Format

**TMX 1.4b** (released 2005, CC BY 3.0) is the universal TM interchange format. Every major tool supports it: Trados, memoQ, OmegaT, MateCat, Smartcat, Phrase, XTM. No credible alternative exists for portability.

Structure is XML: `<tmx>` > `<header>` > `<body>` > `<tu>` (translation unit) > `<tuv xml:lang="...">` > `<seg>`.

Minimum viable example for Skrebe:

```xml
<?xml version="1.0" encoding="UTF-8"?>
<tmx version="1.4">
  <header
    creationtool="Skrebe"
    creationtoolversion="0.6.1"
    datatype="plaintext"
    segtype="sentence"
    srclang="en"
    adminlang="en-US"/>
  <body>
    <tu creationdate="20260315T120000Z">
      <tuv xml:lang="en"><seg>Welcome to Skrebe.</seg></tuv>
      <tuv xml:lang="kea"><seg>Benvindu na Skrebe.</seg></tuv>
    </tu>
  </body>
</tmx>
```

Note: The correct ISO 639-3 tag for Kabuverdianu (Cape Verdean Kriolu) is `kea`. (`cpv` is the ISO 3166-1 alpha-3 country code for Cabo Verde, not a language code.) ALUPEC orthography can be noted in a `<prop type="x-orthography">ALUPEC</prop>` element on each TU.

---

## How Production Tools Store TM

| Tool          | Internal storage                                        | Export                          |
| ------------- | ------------------------------------------------------- | ------------------------------- |
| OmegaT        | `project_save.tmx` — plain TMX file on disk, auto-saved | Same TMX file                   |
| memoQ         | Proprietary internal DB                                 | TMX export via Resource Console |
| MateCat       | Hosted server-side MySQL (even self-hosted)             | TMX download                    |
| Smartcat      | Cloud-hosted                                            | TMX import/export               |
| Trados/Phrase | Cloud or local SDL server                               | TMX import/export               |

**Key insight:** Web-based tools do not store TM in the browser. They store it server-side and use TMX as the portability bridge. OmegaT (the closest local-first analogue) keeps TM as a separate TMX file, not embedded in documents.

---

## TM in Document Bundles vs. Separate Resource

**Standard practice across all tools**: TM is always a separate resource. Documents do not embed a queryable TM.

The closest thing to embedded TM is the **XLIFF bilingual file** (used by memoQ and Trados) — this embeds the source + approved translation per segment. But it is a _snapshot of results_, not a queryable TM database.

### Recommendation for `.papia.json`

Use a hybrid approach:

- **Global TM**: IndexedDB `translationMemory` table — queryable across all documents
- **Document snapshot**: embed a `translationMemory` array in `.papia.json` containing only the TM entries _used or confirmed_ in that specific document. On export: serialize used TM entries. On import: offer merge into global IndexedDB TM.
- **TMX export**: expose "Export Translation Memory" action that downloads `skrebe-tm-en-kea.tmx` — the full global TM as standard TMX

This gives portability (documents carry context), cross-document reuse (global IndexedDB TM), and interoperability with professional tools (TMX export).

---

## Fuzzy Matching Algorithms

### What production CAT tools use

**Word-level edit distance**, not raw character Levenshtein.

Algorithm:

1. Tokenize both query segment and TM candidate into words
2. Compute word-level edit distance (minimum word insertions/deletions/substitutions)
3. Normalize: `similarity = 1 - (edit_ops / max(word_count_a, word_count_b))`

Word-level matches human perception better than character-level and is what pricing grids are based on.

### Industry-standard fuzzy bands (Trados pricing model, adopted universally)

| Band   | Meaning                                      |
| ------ | -------------------------------------------- |
| 100%   | Exact match                                  |
| 95-99% | Near-exact (one word change)                 |
| 85-94% | High fuzzy                                   |
| 75-84% | Medium fuzzy                                 |
| 50-74% | Low fuzzy (many tools don't show by default) |
| < 50%  | Not shown                                    |

**Standard minimum threshold: 75%.** Some tools go to 50%, but 75% is the production default balancing usefulness vs. noise.

---

## TM at Scale: Browser-Local, ~10,000 Entries

At 10,000 entries (~100 chars per pair + metadata ~ 5MB), IndexedDB handles this well.

### Search Architecture

IndexedDB has no native fuzzy text search. Recommended two-stage pipeline:

1. **Pre-filter** — MiniSearch (in-memory inverted index, ~37KB, serializable to IndexedDB for fast startup) narrows to top 20-50 candidates in sub-millisecond time
2. **Score** — Word-edit-distance each candidate (pure JS, < 1ms for 50 entries)
3. **Filter** — ≥ 75%, sort descending, return top 5 with band badges

Alternative for smaller scale: skip MiniSearch, iterate all entries with word-edit-distance directly. At 10K entries this is still under 100ms.

---

## Decisions for Skrebe

| Decision              | Choice                                     | Rationale                                                |
| --------------------- | ------------------------------------------ | -------------------------------------------------------- |
| Primary TM storage    | IndexedDB via Dexie                        | Local-first (ADR-0004), consistent with existing storage |
| Cross-document reuse  | Global TM in IndexedDB                     | Queried on every segment                                 |
| Document portability  | `translationMemory` array in `.papia.json` | Snapshot of used entries, not full TM                    |
| TM interchange format | TMX 1.4b export/import                     | Universal CAT tool compatibility                         |
| Fuzzy algorithm       | Word-level edit distance                   | Industry standard, matches human perception              |
| Fuzzy threshold       | 75% minimum                                | Standard production default                              |
| Display bands         | 100% / 95-99% / 85-94% / 75-84%            | Trados convention, universally adopted                   |

---

## Sources

- XLIFF 1.2 Specification, OASIS (2007)
- XLIFF 2.1 OASIS Standard (2018)
- TMX 1.4b Specification, LISA OSCAR
- memoQ Documentation — Joining and Splitting Segments, TM-Driven Segmentation
- MateCat GitHub — Alignment and merge restrictions
- XTM Advanced Text Aligner — "cells without counterpart are ignored"
- Trados Community — Paragraph segmentation and pricing bands

## Related

- [Translation Memory](translation-memory.md) — Core TM concept and integration design
- [Tokenizer & Segmenter](tokenizer-segmenter.md) — Sentence segmentation prerequisite
- [Segment Alignment](segment-alignment.md) — Source-target alignment architecture
