# User Stories: Research-Derived Features

_Author: product-manager agent | Date: 2026-03-09_
_Updated: 2026-03-16 — resolved [NEEDS VALIDATION] tags with CAT tool industry research_

---

## Context

Six research synthesis documents identified capabilities that extend existing backlog themes and introduce new ones. These stories derive from:

- [`alupec-linting-architecture.md`](../../../docs/skrebe/30-research/alupec-linting-architecture.md) — 4-layer validation engine
- [`translation-memory.md`](../../../docs/skrebe/30-research/translation-memory.md) — segment-based TM
- [`tokenizer-segmenter.md`](../../../docs/skrebe/30-research/tokenizer-segmenter.md) — Kriolu tokenizer foundation
- [`knowledge-graph.md`](../../../docs/skrebe/30-research/knowledge-graph.md) — unified linguistic knowledge
- [`translation-memory-storage.md`](../../../docs/skrebe/30-research/translation-memory-storage.md) — TM storage, TMX format, fuzzy matching (2026-03-16)
- [`segment-alignment.md`](../../../docs/skrebe/30-research/segment-alignment.md) — source-target alignment architecture (2026-03-16)

**Target persona: Kriolu Translator** — a bilingual English/Kriolu speaker who translates educational, cultural, or community content into Kriolu using Skrebe. Needs ALUPEC orthography enforcement, consistent terminology, and a workflow that gets smarter over time.

**Strategic alignment:** Track A (Ship fast, then get smarter) — Alt 1 (done) → **Alt 2 (TM)** → Alt 3 (RAG) → Alt 4 (Fine-tune). These stories advance the project from Alt 1 toward Alt 2 and lay foundations for Alt 3+.

**Dependency order:**

```
Tokenizer (Theme 10) ←── foundation, unblocks everything
    │
    ├──► Translation Memory (Theme 1) ←── Track A Alt 2, highest strategic value
    │
    ├──► Dialect Linting (Theme 4) ←── enriched by Layer 3 expansion
    │
    └──► Knowledge Graph (Theme 11) ←── long-term, Phase 1 can start from wordlist
```

---

## Theme 1 (Enrichment): Translation Memory

Enriches [Backlog Theme 1: TM + Eval Harness](../../../docs/skrebe/10-product/backlog.md#theme-1-translation-memory--eval-harness) with research-backed design decisions.

---

### TM-001: Auto-Suggest from Approved Translations

**Priority:** Must
**Complexity:** L
**Depends on:** TOK-001 (sentence segmentation improves match quality)

**As a** Kriolu translator,
**I want** previously approved translations suggested automatically when I encounter the same or similar source text,
**So that** I don't re-translate phrases I've already approved, saving time and ensuring consistency.

#### Acceptance Criteria

- [ ] Given I have previously approved the translation "Welcome to Papia Studio." → "Benvindu na Papia Studio." in any document, when I open a new document containing "Welcome to Papia Studio." and trigger translation, the approved Kriolu text is offered as the first suggestion.
- [ ] Given I approve a segment, when the approval is saved, a TM entry is created containing the source text, target text, timestamp, and confidence score of 1.0.
- [ ] Given the TM store contains entries, when I close and reopen the browser, the TM entries persist (stored in IndexedDB via Dexie).
- [ ] Given a TM match exists for a source segment, when translation suggestions are displayed, the TM match appears above any LLM-generated alternatives with a visual indicator (e.g., "From memory" badge).

#### Constraints

- **Three-layer storage** (decided 2026-03-16, per [`translation-memory-storage.md`](../../../docs/skrebe/30-research/translation-memory-storage.md)):
  1. **IndexedDB via Dexie** as primary global TM store (aligns with ADR-0004: Local-First IndexedDB)
  2. **Bundle snapshot** — `translationMemory` array in `.papia.json` exports (snapshot of used entries, not full TM)
  3. **TMX 1.4b export/import** for professional CAT tool interop (see TM-004)
- **No cloud sync required for MVP** — TM is browser-local.
- **Review log integration:** TM entries derived from `review_log` events with `event: "approved"` — the bundle already captures these via `useSegments.approveSegment()`.
- **Source-target alignment** (decided 2026-03-16, per [`segment-alignment.md`](../../../docs/skrebe/30-research/segment-alignment.md)): Positional paragraph alignment (source paragraph N ↔ target paragraph N). Skip TM ingestion when paragraph counts differ. This matches industry practice — all major CAT tools (Trados, memoQ, OmegaT, MateCat) enforce 1:1 alignment architecturally.

#### Notes

~~[NEEDS VALIDATION: confirm that paragraph-level segments are sufficient for TM matching, or whether sentence-level splitting (via tokenizer) is required for adequate hit rates.]~~

**VALIDATED (2026-03-16):** Paragraph-level segments work for MVP. Research on CAT tool paragraph segmentation (Gridly, Trados, memoQ) confirms paragraph-level TM is valid but produces fewer fuzzy matches than sentence-level. Decision: build the tokenizer first (TOK-001 through TOK-003), then TM. TM ingestion starts at paragraph level; sentence-level TM entries are a future enhancement when sentence alignment is solved. The existing `segments[]` and `reconcileSegments()` in `bundle/segments.ts` provide the segment model.

---

### TM-002: Fuzzy Matching for Near-Identical Segments

**Priority:** Must
**Complexity:** M
**Depends on:** TM-001

**As a** Kriolu translator,
**I want** the system to suggest approved translations even when the source text has minor differences (punctuation, capitalization, small word changes),
**So that** I get useful suggestions for variations of text I've translated before, not just exact matches.

#### Acceptance Criteria

- [ ] Given a TM entry for "Welcome to Papia Studio.", when I encounter "Welcome to Papia Studio!" (punctuation difference), the system shows the stored translation as a suggestion with a similarity score in the "95-99%" band.
- [ ] Given a TM entry for "Thank you for your help.", when I encounter "Thank you for your assistance." (word substitution), the system either shows a fuzzy match (if similarity ≥ 75% threshold) or falls through to LLM generation (if below threshold).
- [ ] Given the fuzzy matching threshold is configurable, when I adjust it in settings, subsequent lookups respect the new threshold. Default: 75%.
- [ ] Given a fuzzy match is shown, the suggestion displays its match band (100% / 95-99% / 85-94% / 75-84%) so I can gauge quality at a glance.

#### Constraints

- **Algorithm** (decided 2026-03-16): **Word-level edit distance** — the industry standard used by Trados, memoQ, and all major CAT tools. Tokenize both query and candidate into words, compute minimum word insertions/deletions/substitutions, normalize as `similarity = 1 - (edit_ops / max(words_a, words_b))`. Character-level Levenshtein rejected — word-level matches human perception better and aligns with industry pricing bands. Vector embeddings are overkill for MVP.
- **Fuzzy bands** (Trados pricing model, universally adopted): 100% (exact) / 95-99% (near-exact) / 85-94% (high fuzzy) / 75-84% (medium fuzzy). Minimum threshold: **75%** (not 85% — research showed 75% is the production default balancing usefulness vs. noise).
- **Performance:** ~~[NEEDS VALIDATION: benchmark with realistic TM sizes.]~~ **VALIDATED (2026-03-16):** At 10,000 entries (~5MB), IndexedDB handles this well. Word-level edit distance on 10K entries completes under 100ms. MiniSearch (in-memory inverted index) can pre-filter to top 50 candidates for further optimization if needed.

---

### TM-003: Suggestion Ranking — TM First, LLM Second

**Priority:** Should
**Complexity:** S
**Depends on:** TM-001

**As a** Kriolu translator,
**I want** suggestions ranked by confidence — human-approved TM matches first, then glossary-derived suggestions, then LLM alternatives,
**So that** I see the most trustworthy options at the top and can make faster decisions.

#### Acceptance Criteria

- [ ] Given a segment has both a TM match and LLM alternatives, when the suggestion popover is displayed, suggestions are ordered: (1) TM match, (2) glossary-derived, (3) LLM alternatives.
- [ ] Given each suggestion has a confidence score, when displayed, each suggestion shows its source type (Memory / Glossary / AI) as a label or badge.
- [ ] Given no TM match exists for a segment, the system falls through to LLM generation with no delay or empty-state flash.

---

### TM-004: TM Export — Bundle Snapshot + TMX Interchange

**Priority:** Must _(upgraded from Could — three-layer storage is a core architecture decision)_
**Complexity:** M _(upgraded from S — TMX export adds scope)_
**Depends on:** TM-001

**As a** Kriolu translator,
**I want** my translation memory to be portable — traveling with documents I export and interoperable with professional translation tools,
**So that** my translation knowledge isn't locked in one browser and can be shared or used in other CAT tools.

#### Acceptance Criteria

**Bundle snapshot (.papia.json):**

- [ ] Given a document has approved segments, when I export the `.papia.json` bundle, a `translationMemory` field is included containing TM entries relevant to that document's segments (snapshot of used entries, not the full global TM).
- [ ] Given I import a `.papia.json` bundle that contains TM entries, those entries are merged into my local TM store (new entries added, existing entries not duplicated).
- [ ] Given the bundle version bumps from `0.2` to `0.3`, when I import a `0.2` bundle (without TM), it imports successfully with no TM entries (backward compatible).

**TMX interchange:**

- [ ] Given I click "Export Translation Memory" in settings, the full global TM is downloaded as a `.tmx` file in TMX 1.4b format.
- [ ] Given I import a `.tmx` file, the entries are parsed and merged into my local TM store.
- [ ] Given the exported TMX file, when opened in OmegaT or another CAT tool, the entries are recognized as valid TM units.

#### Constraints

- **Bundle snapshot:** Compact — include `sourceText`, `targetText`, `confidence`, `createdAt` per entry. Not the full `TMEntry` schema.
- **TMX format** (decided 2026-03-16): TMX 1.4b XML with `<tu>` / `<tuv>` structure. Language tags: `en` (source), `cpv` (target, ISO 639-3). Include `<prop type="x-orthography">ALUPEC</prop>` on each TU. See [`translation-memory-storage.md`](../../../docs/skrebe/30-research/translation-memory-storage.md) for the full TMX specification.
- **No production CAT tool embeds TM in documents** — the bundle snapshot is a convenience for Skrebe-to-Skrebe sharing, not a queryable TM. The global IndexedDB TM is the primary store.

---

## Theme 4 (Enrichment): ALUPEC Linting Expansion

Enriches [Backlog Theme 4: Dialect-Aware Linting](../../../docs/skrebe/10-product/backlog.md#theme-4-dialect-aware-linting) with Layer 3 expansion and missing forbidden characters.

---

### LINT-001: Flag Additional Forbidden Characters (ê, ô)

**Priority:** Must
**Complexity:** S
**Depends on:** Nothing (independent)

**As a** Kriolu translator,
**I want** the ALUPEC linter to flag ê and ô as non-ALUPEC characters,
**So that** I catch Portuguese circumflex diacritics that shouldn't appear in ALUPEC text.

#### Acceptance Criteria

- [ ] Given I type a word containing `ê` in the target editor, when the linter runs, an annotation appears with severity "warning" suggesting replacement with `e`.
- [ ] Given I type a word containing `ô` in the target editor, when the linter runs, an annotation appears with severity "warning" suggesting replacement with `o`.
- [ ] Given the new rules are implemented, existing tests continue to pass and new tests cover each character.

> ~~[NEEDS VALIDATION: confirm the correct ALUPEC replacement for ê, ô, ñ]~~
> **VALIDATED (2026-03-16):**
>
> - **ê → `e`**: Circumflex not in ALUPEC alphabet. Safe to flag as warning with `e` replacement.
> - **ô → `o`**: Circumflex not in ALUPEC alphabet. Safe to flag as warning with `o` replacement.
> - **ñ: DO NOT FLAG.** Ñ is one of the 24 official letters in the ALUPEC alphabet per Decreto-Lei n.º 8/2009 (`A B D E F G H I J K L M N Ñ O P R S T U V X Y Z`). Its exact usage "requires further study" per the decree, but flagging it as forbidden would be incorrect. See [`kriolu-orthography-sources.md`](../../../docs/skrebe/30-research/kriolu-orthography-sources.md) §1.5 Open Questions.

#### Constraints

- **Severity:** Start as "warning" (not "error") since the correct replacement may need human review. Match the pattern of the existing `TILDE_A_RULE` which uses "warning" for the same reason.
- **Location:** Add to `packages/text-core/src/alupec/rules/forbidden-chars.ts` following the existing pattern.
- **Scope reduced:** Only 2 characters (ê, ô), not 3. Ñ removed from scope.

---

### LINT-002: Multi-Word Expression Awareness in Linting

**Priority:** Should
**Complexity:** M
**Depends on:** TOK-003 (phrase detection)

**As a** Kriolu translator,
**I want** the linter to recognize multi-word expressions as single semantic units,
**So that** phrases like `pa modi` ("because") aren't incorrectly flagged as two separate words with individual issues.

#### Acceptance Criteria

- [ ] Given the text contains `pa modi`, when the linter runs, it does not flag `pa` and `modi` independently but recognizes them as a known multi-word expression.
- [ ] Given a known MWE list exists (at minimum: `pa modi`, `dja ki`, `pa ki`, `txeu bes`), when any of these phrases appear in the target text, they are treated as units for validation purposes.
- [ ] Given an unknown word appears adjacent to a known MWE component (e.g., `pa modifikason`), the linter correctly identifies this is NOT the MWE `pa modi` and validates each word separately.

#### Notes

This story depends on the tokenizer's phrase detection step (TOK-003). Without it, the linter would need custom regex lookahead for each MWE, which doesn't scale.

---

## Theme 10 (New): Kriolu Tokenizer

Foundation layer that enables precise linting, sentence-level TM matching, and knowledge graph node detection. Lives in `packages/text-core`.

See research: [`tokenizer-segmenter.md`](../../../docs/skrebe/30-research/tokenizer-segmenter.md)

---

### TOK-001: Text Normalization

**Priority:** Must
**Complexity:** S
**Depends on:** Nothing (independent, can start immediately)

**As a** Kriolu translator,
**I want** text normalized before linting (smart quotes → straight quotes, multiple spaces → single space, consistent line endings),
**So that** formatting artifacts from copy-paste don't cause false positive linter warnings.

#### Acceptance Criteria

- [ ] Given I paste text containing smart quotes (`""`), when the normalizer runs, they are converted to straight quotes (`""`).
- [ ] Given I paste text with multiple consecutive spaces, when the normalizer runs, they are collapsed to single spaces.
- [ ] Given I paste text with mixed line endings (`\r\n` and `\n`), when the normalizer runs, line endings are consistent.
- [ ] Given normalization is applied, the original character offsets in the editor are not affected (normalization occurs at the analysis layer, not by modifying user text).

> ~~[NEEDS VALIDATION: determine whether normalization should modify text in-place or only normalize for analysis purposes.]~~
> **VALIDATED (2026-03-16):** Analysis-only. `normalizeText()` produces a normalized copy for TM lookup keys and linting — it never modifies the user's visible text. Must be idempotent: `normalizeText(normalizeText(x)) === normalizeText(x)`. Includes NFC Unicode normalization for consistent diacritical marks (important for ALUPEC).

#### Constraints

- **Location:** `packages/text-core/src/tokenizer/normalize.ts` (new file in new `tokenizer/` directory).
- **Must not modify user's visible text** unless they explicitly accept a "normalize" action.

---

### TOK-002: Sentence Segmentation

**Priority:** Must
**Complexity:** M
**Depends on:** TOK-001

**As a** Kriolu translator,
**I want** paragraphs split into individual sentences for finer-grained TM matching,
**So that** the translation memory can match at sentence level (not just paragraph level), giving me more TM hits.

#### Acceptance Criteria

- [ ] Given a paragraph "Benvindu na Papia Studio. N ta bai kasa agora!", when the sentence segmenter runs, it produces two segments: "Benvindu na Papia Studio." and "N ta bai kasa agora!"
- [ ] Given each sentence segment, the segmenter returns `start` and `end` character offsets relative to the original text.
- [ ] Given the existing `deriveSegments()` in `bundle/segments.ts` splits on paragraph boundaries (`\n\n`), the sentence segmenter operates _within_ paragraphs at finer granularity — both levels coexist.
- [ ] Given text with no sentence-ending punctuation (e.g., a title), the entire paragraph is treated as one sentence segment.

#### Constraints

- **Edge cases:** ~~[NEEDS VALIDATION: identify common Kriolu abbreviations that contain periods.]~~ **VALIDATED (2026-03-16):** Handle abbreviations (`Sr.`, `Sra.`, `Dr.`, `etc.`, `ex.`, `p.`, `fig.`), numbers with decimals (`3.14`, `25.000`), ellipses (`...` as single boundary), multiple end punctuation (`?!` as one boundary). Text with no sentence-ending punctuation (common in Kriolu titles and informal writing) is treated as a single sentence.
- **Location:** `packages/text-core/src/tokenizer/segment-sentences.ts`

---

### TOK-003: Multi-Word Expression Detection

**Priority:** Must
**Complexity:** M
**Depends on:** TOK-001

**As a** Kriolu translator,
**I want** the system to recognize Kriolu multi-word expressions (MWEs) as single units,
**So that** linting, TM matching, and suggestions treat phrases like `pa modi` as whole concepts rather than splitting them.

#### Acceptance Criteria

- [ ] Given the input "N ta bai kasa pa modi N ten trabadju.", when the tokenizer runs, the token list includes `pa modi` as a single phrase token (type: `"phrase"`) rather than two separate word tokens.
- [ ] Given a curated MWE list containing at minimum `pa modi`, `dja ki`, `pa ki`, `txeu bes`, `sta ta`, `sa ta`, when any of these appear in the text, they are merged into phrase tokens.
- [ ] Given each token (word or phrase), the tokenizer returns `text`, `start`, `end`, and `type` fields with accurate character offsets.
- [ ] Given text where MWE components appear but are NOT the MWE (e.g., `pa` at end of one sentence and `modi` at start of the next), the tokenizer does not incorrectly merge them.

#### Constraints

- **MWE list location:** Start with a hardcoded list in `packages/text-core/src/tokenizer/phrases.ts`. Make it extensible for future growth from wordlist, glossary, and TM.
- **Dialect-specific MWEs:** `sta ta` (Barlavento progressive) and `sa ta` (informal progressive) are dialect markers — include them in the initial list per research from `kriolu-orthography-sources.md`.

---

### TOK-004: Token Frequency Tracking

**Priority:** Could
**Complexity:** S
**Depends on:** TOK-003

**As a** Kriolu translator,
**I want** the system to track how often each word and phrase appears across my documents,
**So that** it can recommend more common variants and help me understand which forms are most used.

#### Acceptance Criteria

- [ ] Given I have translated several documents, when the system tokenizes text, it maintains a frequency count per unique token across all documents.
- [ ] Given the token `txeu` appears 142 times and `muintu` appears 31 times, when both are variants for "many/much," the system can surface the more common variant as a recommendation.
- [ ] Given frequency data is stored, it persists across browser sessions (IndexedDB).

#### Notes

Token frequency feeds into the knowledge graph's usage statistics (KG-003). It also informs dialect preference: if a user consistently uses Sotavento forms, the system can infer their dialect preference.

---

## Theme 11 (New): Linguistic Knowledge Graph

Connects Skrebe's siloed language resources into a unified, queryable system. Long-term investment for low-resource language preservation.

See research: [`knowledge-graph.md`](../../../docs/skrebe/30-research/knowledge-graph.md)

---

### KG-001: Word Nodes from ALUPEC Wordlist

**Priority:** Should
**Complexity:** M
**Depends on:** Nothing (existing wordlist data is sufficient)

**As a** Kriolu translator,
**I want** the existing 3,653-entry ALUPEC wordlist structured as a queryable knowledge graph,
**So that** I can look up a word and see its canonical spelling, dialect, part of speech, and known variants in one place.

#### Acceptance Criteria

- [ ] Given the existing `alupec-wordlist.json` data, when the knowledge graph is initialized, each entry becomes a Word node containing: text (ALUPEC canonical form), part of speech, dialect (sotavento/barlavento/neutral), and known variant spellings.
- [ ] Given a Word node for "benvindu", the graph stores `variant_of` relationships to any non-ALUPEC variant forms listed in the wordlist (e.g., "bem-vindo", "ben vindo").
- [ ] Given the graph is queried with a non-ALUPEC variant (e.g., "ben vindo"), it returns the canonical form ("benvindu") via the `variant_of` relationship.
- [ ] Given the graph is stored in IndexedDB, it persists across browser sessions without requiring rebuild from the wordlist on each load.

#### Constraints

- **Storage:** JSON graph in IndexedDB — no external graph database needed at this scale.
- **Build step:** Graph can be pre-built at compile time (like the current wordlist) or lazily initialized on first load. [NEEDS VALIDATION: which approach is better for bundle size vs. startup time.]

---

### KG-002: Dialect-Aware Word Suggestions

**Priority:** Should
**Complexity:** M
**Depends on:** KG-001

**As a** Kriolu translator,
**I want** word suggestions tagged with their dialect origin,
**So that** I can choose between Sotavento and Barlavento variants intentionally rather than mixing them unknowingly.

#### Acceptance Criteria

- [ ] Given the knowledge graph contains dialect metadata for words, when the linter suggests an alternative (e.g., suggesting `muintu` instead of `txeu`), the suggestion includes a dialect label (e.g., "neutral" vs. "Sotavento").
- [ ] Given I have set a dialect preference (Sotavento or Barlavento) in settings, when multiple dialect variants exist for a concept, the variant matching my preference is shown first.
- [ ] Given a word from a different dialect appears in my text, the system shows a soft warning ("this is more Barlavento") rather than a hard error — dialect mixing is not incorrect, just worth noting.

#### Constraints

- **Current state:** The UI has a Sotavento/Barlavento toggle in the Header, but linting doesn't fully respect it. This story bridges that gap using the knowledge graph.
- **Dialect data quality:** The wordlist `dialect` field covers "badiu" (Sotavento), "sanpajudu" (Barlavento), and "common." Coverage is uneven. [NEEDS VALIDATION: what percentage of the 3,653 entries have dialect data?]

---

### KG-003: Concept Nodes from Glossary

**Priority:** Could
**Complexity:** M
**Depends on:** KG-001, Glossary Management UI (Theme 3)

**As a** Kriolu translator,
**I want** glossary entries connected to the knowledge graph as Concept nodes,
**So that** the system understands that a glossary term like "welcome" maps to the Word "benvindu" and can surface this relationship in suggestions and linting.

#### Acceptance Criteria

- [ ] Given a glossary entry with source "welcome" and target "benvindu", when the knowledge graph processes the glossary, a Concept node ("welcome") is created with an `expresses` relationship to the Word node ("benvindu").
- [ ] Given a Concept has multiple target words (e.g., "welcome" → "benvindu", "ben-vinda"), the graph stores all relationships with the glossary policy (`must` / `should` / `avoid`).
- [ ] Given the graph connects glossary and wordlist, a query for "welcome" returns: the preferred Kriolu translation, its ALUPEC canonical spelling, its dialect, and its part of speech — all from a single lookup.

#### Notes

This story depends on Theme 3 (Glossary Management UI) being at least partially implemented, since the current glossary is hardcoded (`SAMPLE_GLOSSARY`). However, the graph structure can be designed and tested against the sample data now.

---

## Summary

| ID       | Theme | Story                                         | Priority | Complexity | Depends On      |
| -------- | ----- | --------------------------------------------- | -------- | ---------- | --------------- |
| TM-001   | 1     | Auto-suggest from approved translations       | Must     | L          | TOK-001         |
| TM-002   | 1     | Fuzzy matching for near-identical segments    | Must     | M          | TM-001          |
| TM-003   | 1     | Suggestion ranking — TM first, LLM second     | Should   | S          | TM-001          |
| TM-004   | 1     | TM export — bundle snapshot + TMX interchange | Must     | M          | TM-001          |
| LINT-001 | 4     | Flag additional forbidden characters (ê, ô)   | Must     | S          | —               |
| LINT-002 | 4     | Multi-word expression awareness in linting    | Should   | M          | TOK-003         |
| TOK-001  | 10    | Text normalization                            | Must     | S          | —               |
| TOK-002  | 10    | Sentence segmentation                         | Must     | M          | TOK-001         |
| TOK-003  | 10    | Multi-word expression detection               | Must     | M          | TOK-001         |
| TOK-004  | 10    | Token frequency tracking                      | Could    | S          | TOK-003         |
| KG-001   | 11    | Word nodes from ALUPEC wordlist               | Should   | M          | —               |
| KG-002   | 11    | Dialect-aware word suggestions                | Should   | M          | KG-001          |
| KG-003   | 11    | Concept nodes from glossary                   | Could    | M          | KG-001, Theme 3 |

### MoSCoW Breakdown

| Priority   | Stories                                                     | Notes                                                             |
| ---------- | ----------------------------------------------------------- | ----------------------------------------------------------------- |
| **Must**   | TM-001, TM-002, TM-004, LINT-001, TOK-001, TOK-002, TOK-003 | Core TM + tokenizer foundation + TM export + missing linter rules |
| **Should** | TM-003, LINT-002, KG-001, KG-002                            | Suggestion ranking + MWE linting + knowledge graph Phase 1        |
| **Could**  | TOK-004, KG-003                                             | Frequency tracking + glossary integration                         |

### Recommended Build Sequence (updated 2026-03-16)

Aligned with the implementation plan at [`arkhe/roadmap/theme1-tm-eval-harness.md`](../theme1-tm-eval-harness.md):

```
Phase 1: TOK-001 + TOK-002 + TOK-003  (full tokenizer pipeline: normalize, sentence, word, phrases)
Phase 2: TM-001                        (TM data layer + ingestion from approvals)
Phase 3: TM-001 (lookup) + TM-003     (exact lookup + suggestion ranking + eval harness)
Phase 4: TM-002 + TM-004              (fuzzy matching + bundle snapshot + TMX export)
Parallel: LINT-001                     (independent, can ship anytime)
Later:    LINT-002, KG-001, KG-002     (depends on tokenizer + TM being stable)
Backlog:  TOK-004, KG-003             (Could — pick up when relevant)
```

**Key changes from original sequence:** TM-004 upgraded to Must (three-layer storage is a core architecture decision). Tokenizer is now the full 5-step pipeline. TM-002 (fuzzy matching) moved to Phase 4 alongside TM-004 (export) — Phase 3 focuses on exact lookup + eval harness.
