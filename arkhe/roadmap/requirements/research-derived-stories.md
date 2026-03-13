# User Stories: Research-Derived Features
_Author: product-manager agent | Date: 2026-03-09_

---

## Context

Four research synthesis documents identified capabilities that extend existing backlog themes and introduce new ones. These stories derive from:

- [`alupec-linting-architecture.md`](../../../docs/skrebe/30-research/alupec-linting-architecture.md) — 4-layer validation engine
- [`translation-memory.md`](../../../docs/skrebe/30-research/translation-memory.md) — segment-based TM
- [`tokenizer-segmenter.md`](../../../docs/skrebe/30-research/tokenizer-segmenter.md) — Kriolu tokenizer foundation
- [`knowledge-graph.md`](../../../docs/skrebe/30-research/knowledge-graph.md) — unified linguistic knowledge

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

- **Storage:** IndexedDB via Dexie as primary store (aligns with ADR-0004: Local-First IndexedDB).
- **No cloud sync required for MVP** — TM is browser-local.
- **Review log integration:** TM entries should be derived from `review_log` events with `event: "approve_segment"` — the bundle already captures these.

#### Notes

The existing `segments[]` in the bundle format and `reconcileSegments()` in `bundle/segments.ts` provide the segment model. TM entries should align with this existing segmentation. [NEEDS VALIDATION: confirm that paragraph-level segments are sufficient for TM matching, or whether sentence-level splitting (via tokenizer) is required for adequate hit rates.]

---

### TM-002: Fuzzy Matching for Near-Identical Segments

**Priority:** Must
**Complexity:** M
**Depends on:** TM-001

**As a** Kriolu translator,
**I want** the system to suggest approved translations even when the source text has minor differences (punctuation, capitalization, small word changes),
**So that** I get useful suggestions for variations of text I've translated before, not just exact matches.

#### Acceptance Criteria

- [ ] Given a TM entry for "Welcome to Papia Studio.", when I encounter "Welcome to Papia Studio!" (punctuation difference), the system shows the stored translation as a suggestion with a similarity score ≥ 0.85.
- [ ] Given a TM entry for "Thank you for your help.", when I encounter "Thank you for your assistance." (word substitution), the system either shows a fuzzy match (if similarity ≥ threshold) or falls through to LLM generation (if below threshold).
- [ ] Given the fuzzy matching threshold is configurable, when I adjust it in settings, subsequent lookups respect the new threshold. Default: 0.85.
- [ ] Given a fuzzy match is shown, the suggestion displays the similarity score so I can gauge how closely it matches.

#### Constraints

- **Algorithm:** String-based fuzzy matching (Levenshtein distance or n-gram similarity) is sufficient for Skrebe's scale. Vector embeddings are overkill for MVP.
- **Performance:** Fuzzy lookup must complete within 100ms for a TM of up to 10,000 entries. [NEEDS VALIDATION: benchmark with realistic TM sizes.]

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

### TM-004: Export TM Entries with Document Bundle

**Priority:** Could
**Complexity:** S
**Depends on:** TM-001

**As a** Kriolu translator,
**I want** relevant TM entries included when I export a `.papia.json` bundle,
**So that** my translation knowledge travels with the document and can be imported on another machine.

#### Acceptance Criteria

- [ ] Given a document has approved segments, when I export the `.papia.json` bundle, a `translationMemory` field is included containing TM entries relevant to that document's segments.
- [ ] Given I import a `.papia.json` bundle that contains TM entries, those entries are merged into my local TM store (new entries added, existing entries not duplicated).

#### Constraints

- Bundle size: TM entries should be compact. Include only source, target, confidence, and timestamp — not full metadata.

---

## Theme 4 (Enrichment): ALUPEC Linting Expansion

Enriches [Backlog Theme 4: Dialect-Aware Linting](../../../docs/skrebe/10-product/backlog.md#theme-4-dialect-aware-linting) with Layer 3 expansion and missing forbidden characters.

---

### LINT-001: Flag Additional Forbidden Characters (ê, ô, ñ)

**Priority:** Must
**Complexity:** S
**Depends on:** Nothing (independent)

**As a** Kriolu translator,
**I want** the ALUPEC linter to flag ê, ô, and ñ as non-ALUPEC characters,
**So that** I catch all Portuguese diacritics that shouldn't appear in ALUPEC text, not just ç, õ, and ã.

#### Acceptance Criteria

- [ ] Given I type a word containing `ê` in the target editor, when the linter runs, an annotation appears with severity "warning" indicating that ê is not valid in ALUPEC. [NEEDS VALIDATION: confirm the correct ALUPEC replacement for ê — likely `e` but context-dependent.]
- [ ] Given I type a word containing `ô` in the target editor, when the linter runs, an annotation appears with severity "warning" indicating that ô is not valid in ALUPEC. [NEEDS VALIDATION: confirm the correct ALUPEC replacement for ô — likely `o` but context-dependent.]
- [ ] Given I type a word containing `ñ` in the target editor, when the linter runs, an annotation appears with severity "warning" indicating that ñ is not valid in ALUPEC. [NEEDS VALIDATION: confirm the correct ALUPEC replacement for ñ — likely `nh` based on ALUPEC digraph patterns.]
- [ ] Given the new rules are implemented, existing tests continue to pass and new tests cover each character.

#### Constraints

- **Severity:** Start as "warning" (not "error") since the correct replacement may need human review. Match the pattern of the existing `TILDE_A_RULE` which uses "warning" for the same reason.
- **Location:** Add to `packages/text-core/src/alupec/rules/forbidden-chars.ts` following the existing pattern.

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
- [ ] Given normalization is applied, the original character offsets in the editor are not affected (normalization occurs at the analysis layer, not by modifying user text). [NEEDS VALIDATION: determine whether normalization should modify text in-place or only normalize for analysis purposes.]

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
- [ ] Given the existing `deriveSegments()` in `bundle/segments.ts` splits on paragraph boundaries (`\n\n`), the sentence segmenter operates *within* paragraphs at finer granularity — both levels coexist.
- [ ] Given text with no sentence-ending punctuation (e.g., a title), the entire paragraph is treated as one sentence segment.

#### Constraints

- **Edge cases:** Abbreviations, numbers with decimals, and Kriolu-specific punctuation patterns may cause incorrect splits. [NEEDS VALIDATION: identify common Kriolu abbreviations that contain periods.]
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

| ID | Theme | Story | Priority | Complexity | Depends On |
|----|-------|-------|----------|------------|------------|
| TM-001 | 1 | Auto-suggest from approved translations | Must | L | TOK-001 |
| TM-002 | 1 | Fuzzy matching for near-identical segments | Must | M | TM-001 |
| TM-003 | 1 | Suggestion ranking — TM first, LLM second | Should | S | TM-001 |
| TM-004 | 1 | Export TM entries with document bundle | Could | S | TM-001 |
| LINT-001 | 4 | Flag additional forbidden characters (ê, ô, ñ) | Must | S | — |
| LINT-002 | 4 | Multi-word expression awareness in linting | Should | M | TOK-003 |
| TOK-001 | 10 | Text normalization | Must | S | — |
| TOK-002 | 10 | Sentence segmentation | Must | M | TOK-001 |
| TOK-003 | 10 | Multi-word expression detection | Must | M | TOK-001 |
| TOK-004 | 10 | Token frequency tracking | Could | S | TOK-003 |
| KG-001 | 11 | Word nodes from ALUPEC wordlist | Should | M | — |
| KG-002 | 11 | Dialect-aware word suggestions | Should | M | KG-001 |
| KG-003 | 11 | Concept nodes from glossary | Could | M | KG-001, Theme 3 |

### MoSCoW Breakdown

| Priority | Stories | Notes |
|----------|---------|-------|
| **Must** | TM-001, TM-002, LINT-001, TOK-001, TOK-002, TOK-003 | Core TM + tokenizer foundation + missing linter rules |
| **Should** | TM-003, LINT-002, KG-001, KG-002 | Suggestion ranking + MWE linting + knowledge graph Phase 1 |
| **Could** | TM-004, TOK-004, KG-003 | Bundle export + frequency tracking + glossary integration |

### Recommended Build Sequence

```
Sprint 1: LINT-001 + TOK-001          (quick wins, independent)
Sprint 2: TOK-002 + TOK-003           (sentence + phrase detection)
Sprint 3: TM-001 + TM-002             (core TM with fuzzy matching)
Sprint 4: TM-003 + LINT-002           (ranking + MWE linting)
Sprint 5: KG-001 + KG-002             (knowledge graph Phase 1)
Backlog:  TM-004, TOK-004, KG-003     (Could — pick up when relevant)
```
