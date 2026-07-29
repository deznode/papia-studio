# Skrebe — Post-MVP Backlog

All deferred ideas, open questions, and future features from the MVP ideation phase, organized into actionable themes. Each theme includes cross-references to the source documents where the idea originated.

**Purpose:** Capture everything so nothing is lost. Themes are not prioritized — revisit this document when deciding what to build next.

**Last reviewed:** 2026-03-15

---

## Theme 1: Translation Memory + Eval Harness

The next step on [Track A](./priority-framework.md) (Ship fast, then get smarter): Alt 1 (done) → **Alt 2 (TM)** → Alt 3 (RAG) → Alt 4 (Fine-tune).

### What

- Derive TM candidates from approved segments (every approval becomes a reusable pair)
- Fuzzy-match suggestions: before calling the LLM, check if a similar segment was already approved
- Basic eval harness: store a small test set of (English, expected Kriolu) pairs + run regressions when prompts/models change
- RAG-backed suggestions using Kriolu reference corpus (Alt 3, follows TM)

### Key Ideas

- TM entries come from `review_log` events with `event: "approve_segment"` — the bundle already captures these
- Eval harness needs: golden pairs, a scoring function (BLEU/chrF or custom ALUPEC compliance), and a CI-runnable test
- RAG references feed into `suggest().proof` field with citation snippets

### Research-Derived Design Decisions

Research synthesis ([`translation-memory.md`](../30-research/translation-memory.md)) resolved several open questions:

- **Storage:** Dual — IndexedDB (shared, primary) + bundle export (portable). TM entries travel with `.papia.json` on export.
- **Matching:** Fuzzy matching with configurable threshold (0.85 default). String-based (Levenshtein/n-gram) for MVP; vector embeddings later.
- **Confidence model:** 1.0 (approved) → 0.8–0.99 (fuzzy match) → 0.5–0.79 (LLM draft) → <0.5 (flag for review)
- **Suggestion ranking:** TM match > glossary-derived > LLM alternatives
- **Dependency:** Tokenizer (Theme 10) improves TM hit rates via sentence-level segmentation

### Open Questions

- Eval metric: automated (BLEU/chrF) vs. human review vs. ALUPEC compliance score?
- Conflict resolution: when two users approve different translations for the same source?
- Partial matching: can TM reuse sub-sentence matches within longer sentences?

### Source Documents

- [`90-archive/mvp-roadmap.md`](../90-archive/mvp-roadmap.md) — Phase 4 scope, `suggest()` contract, review log as learning loop
- [`10-product/priority-framework.md`](./priority-framework.md) — Track A pivot path, Alt 2 (TM First) rationale
- [`20-architecture/integration-strategy.md`](../20-architecture/integration-strategy.md) — Four Primitives design, suggestion interface contract
- [`10-product/editor-features.md`](./editor-features.md) — TM + fuzzy match, auto-create training pairs
- [`30-research/translation-memory.md`](../30-research/translation-memory.md) — Research synthesis: architecture, data flow, storage strategy

### User Stories

- TM-001 to TM-004 in [`research-derived-stories.md`](../../arkhe/roadmap/requirements/research-derived-stories.md)

---

## Theme 2: Python Agent Orchestrator

A `skrebe-agents` Python package for automated batch translation: English → Kriolu (ALUPEC) via a multi-step pipeline.

### What

- Pipeline: `ingest → segment → translate → checks → repair → QA → export`
- CLI-first MVP: `skrebe-agents translate --input <path> --out <dir>`
- Human-in-the-loop gates when quality is too low (too many errors, glossary misses, preservation failures)
- Bundle interop: agents produce/consume the same `.papia.json` bundles as Skrebe-web
- Framework: Google ADK (Agent Development Kit) — `SequentialAgent` for pipeline orchestration

### Key Ideas

- Each pipeline step is a tool with a clear contract (input bundle → output bundle/annotations)
- Step artifacts saved to `out/runs/<run_id>/step-{N}-{name}.json` for observability
- Phase 1 is CLI, Phase 2 adds a job system (queue-based, retries, batches)
- Integration with Skrebe-web: file-based handoff first, HTTP API later

### Open Questions

- When to build this vs. improving the web editor? (agent is for batch/automation use case)
- LLM cost management for batch processing (caching, segment dedup)
- Schema sync protocol between TypeScript types and Python JSON Schema

### Source Documents

- [`20-architecture/agents.md`](../20-architecture/agents.md) — Full pipeline spec, tool contracts, execution modes
- [`20-architecture/agent-framework-choice.md`](../20-architecture/agent-framework-choice.md) — Google ADK selection rationale
- [`90-archive/agents-context-prime.md`](../90-archive/agents-context-prime.md) — Original design prompt
- [`90-archive/agents-implementation-prime.md`](../90-archive/agents-implementation-prime.md) — Scaffolding prompt with file list

---

## Theme 3: Glossary Management UI — Complete

Full glossary management system shipped across specs 022–025 (PRs #32, #33).

### What's Built

- **CRUD:** Global + per-bundle glossary entries with `GlossaryEntryForm` (scope toggle, validation)
- **Import/export:** CSV (`glossary-io.ts`, RFC 4180 parsing) and JSON for both glossary entries and user words
- **Inline highlighting:** Source editor decorations — blue (present), yellow (gap), red (avoid) — via `glossary-decorations.ts`
- **Autocomplete:** Target editor suggestions with Unicode-aware prefix matching via `glossary-completion.ts`
- **Gap detection:** `glossary-gaps.ts` drives yellow underlines for missing translations
- **Enforcement levels:** Three-policy system (must/should/avoid) with distinct `GlossaryCheck` validation
- **Global + per-bundle:** `useEffectiveGlossary` hook merges device-wide and document-specific entries
- **Dictionary browser:** Standalone `/dictionary` page with pluggable providers, search, filters, inline editing, patch export
- **User word list:** Full CRUD with ALUPEC validation, My Words + Browse tabs in `WordListPanel`
- **LLM context:** Glossary injected into translation prompts via `glossary-formatter.ts`

### Remaining (Deferred)

| Feature                       | Priority | Notes                                                                          |
| ----------------------------- | -------- | ------------------------------------------------------------------------------ |
| TBX Import (GLO-005)          | P5       | Professional CAT tool interop — not needed until professional translator users |
| Fuzzy Term Matching (GLO-006) | P6       | Plural/conjugation variations — benefits from Tokenizer (Theme 10)             |

### Source Documents

- [`30-research/cat-tool-glossary-management.md`](../30-research/cat-tool-glossary-management.md) — CAT tool research (OmegaT, memoQ, Trados, Smartcat, MateCat)
- [`20-architecture/quality-checks.md`](../20-architecture/quality-checks.md) — Glossary system architecture
- Specs: [022](../../arkhe/specs/022-glossary-management/spec.md), [023](../../arkhe/specs/023-glossary-ux-polish/spec.md), [024](../../arkhe/specs/024-glossary-gap-detection/spec.md), [025](../../arkhe/specs/025-dictionary-browser/spec.md)

---

## Theme 4: Dialect-Aware Linting

Extend the ALUPEC linter to understand dialect variation (Santiago, Santo Antao, Brava, etc.) instead of treating all variants as errors.

### What

- Unify the three current type layers: UI `Variant`, Linter `DialectPreference`, Wordlist `Dialect`
- Add dialect-specific rules (not just word-level — grammar patterns differ too)
- Soft warnings for cross-dialect usage ("this is more Santiago-ish") instead of hard errors
- TMA marker patterns vary by dialect (e.g., anterior marker: Santiago `ba`, Brava `tava`)

### Key Ideas

- Current word list has a `dialect` field but it's underutilized
- ALUPEC is the standard orthography but pronunciation/grammar varies by island
- The linter should be permissive by default, stricter when user selects a dialect preference
- Research identified two open spelling questions (DUVIDA-1: `sempri/senpri`, DUVIDA-2: `nel/n-el`)

### Research-Derived Additions

Research synthesis ([`alupec-linting-architecture.md`](../30-research/alupec-linting-architecture.md)) identified:

- **Missing forbidden chars:** ê, ô, ñ need rules (currently only ç, õ, ã are built)
- **Layer 3 expansion:** Verb structure patterns (e.g., `N faze` → `N ta faze`), article usage, digraph validation in context
- **MWE recognition:** `pa modi`, `dja ki`, `txeu bes` should be validated as phrases, not individual words (depends on Tokenizer Theme 10)
- **Layer 4 concept (long-term):** AI linguistic validator for ambiguous cases — define threshold for "unsure," constrain LLM scope, cache decisions

### Open Questions

- How many dialect variants to support initially? (Brava + Santiago covers most use cases)
- Should dialect preference be per-bundle or a global setting?
- How to source dialect-specific rules? (currently limited reference material)
- Integration with glossary: can glossary entries be dialect-tagged?

### Source Documents

- [`20-architecture/quality-checks.md`](../20-architecture/quality-checks.md) — Three type layers, open questions about unification
- [`30-research/kriolu-orthography-sources.md`](../30-research/kriolu-orthography-sources.md) — Authoritative sources, TMA by dialect, DUVIDA items
- [`30-research/kriolu-alupec-orthography-dialects.md`](../30-research/kriolu-alupec-orthography-dialects.md) — Detailed dialect analysis
- [`30-research/alupec-linting-architecture.md`](../30-research/alupec-linting-architecture.md) — Research synthesis: 4-layer architecture, what's built vs. remaining

### User Stories

- LINT-001 to LINT-002 in [`research-derived-stories.md`](../../arkhe/roadmap/requirements/research-derived-stories.md)

---

## Theme 5: Word List Quality

Clean up the 3,653-entry ALUPEC word list extracted from the Peace Corps dictionary, and establish a pipeline for future dictionary extraction.

### What

- Fix 122 suspicious definitions (OCR artifacts from PDF extraction)
- Review 722 low-confidence entries (< 0.9 score)
- Remove non-ALUPEC characters that slipped through
- Flag and review Portuguese calques
- Validate suspicious variant mappings
- Establish Docling-based extraction pipeline for future dictionary sources

### Key Ideas

- Current word list powers the digraph rules and ka-negation checks — quality directly impacts linter accuracy
- Extraction quality audit identified specific categories of issues with severity ratings
- Docling pipeline would enable extracting from other Kriolu dictionaries and grammars
- Word list could eventually feed into TM and RAG systems

### Open Questions

- Manual review vs. automated cleanup? (some issues need human judgment)
- Priority: fix high-impact errors first (words that cause false positive lint warnings)?
- How to maintain the word list going forward? (contribution workflow, versioning)

### Source Documents

- [`30-research/extraction-quality-audit.md`](../30-research/extraction-quality-audit.md) — Full audit: 122 suspicious, 722 low-confidence, categorized issues
- [`30-research/dictionary-extraction-strategy.md`](../30-research/dictionary-extraction-strategy.md) — Docling pipeline, TypeScript integration, RAG considerations

---

## Theme 6: Editor Feature Ideas

Feature ideation from the design phase — ideas for making the editor more powerful and delightful.

### What

**Quality overlays:**

- Heatmap highlighting: color intensity for "review needed" spans (risk signals: rare words, reorderings, named entities)
- Dialect variance warnings (soft): "this looks more Santiago-ish" with alternatives

**Suggestions & alternatives:**

- Multi-candidate generation: generate 3 drafts (literal / idiomatic / formal) per segment
- "Rewrite with constraints" command: select text → "make more Brava-leaning," "simplify," "keep meaning exactly"

**Review workflow:**

- Error tagging taxonomy: calque, orthography, terminology, register, ambiguity, punctuation, consistency
- Comments + assignments: "@reviewer please check this phrase"
- QA checklist pane: numbers preserved, links preserved, glossary compliance %, unresolved highlights

**Smart UX:**

- Terminology sidebar: key terms detected in doc + their chosen translations
- Named entity guardrails: lock names/IDs, warn if changed
- Readability toggle: highlight long sentences, heavy Portuguese calques
- Export modes: clean Markdown, HTML, PDF, "translation package" with audit trail

**Big swings:**

- Explain mode: click "Why this?" to see linguistic/orthography references
- LLM-as-pair-programmer for writing: not just translate — help authors _write_ Kriolu with autocomplete

### What's Already Built

- Split view with segment-aligned scrolling
- ALUPEC linter + autofix
- Glossary enforcement (basic)
- Segment-level approvals (draft/edited/approved)
- Version history with inline diffs
- Suggestion popover with accept/reject logging

### Source Documents

- [`10-product/editor-features.md`](./editor-features.md) — Full feature ideation list
- [`90-archive/mvp-roadmap.md`](../90-archive/mvp-roadmap.md) — Checks v1+ ideas (named entity drift, length ratio, confidence scoring)

---

## Theme 7: ASR-Skrebe Integration

Connect Papia ASR (speech recognition) with Skrebe (writing/editing) for a speak-then-edit workflow.

### What

- "Open in Editor" handoff: ASR produces a transcript → user clicks to open it in Skrebe for editing/polishing
- Shared bundle format: ASR transcript becomes the `source` or `target` in a `.papia.json` bundle
- Cloud inference via Modal: deploy serverless ASR endpoint so users don't need local Python
- Connection status indicator in the UI

### Key Ideas

- Original vision: "separate products, shared platform" — ASR and Skrebe share the bundle format and glossary
- The `/papia` route already exists with all components scaffolded but the full flow is untested (P1-001)
- ASR can feed directly into Skrebe's review workflow: transcript → quality checks → segment approvals
- Two runtimes: local FastAPI (for dev/power users) + cloud Modal (for casual users)

### Current State

- ASR components built: RecordButton, TranscriptPanel, BackendToggle, AudioVisualizer
- Hooks built: `useAudioRecorder`, `useTranscribe`, `useAudioAnalysis`
- **Critical gap**: Full recording-to-transcript flow has never been tested end-to-end

### Open Questions

- Should ASR → Skrebe be an explicit user action or automatic?
- What happens to the transcript when it enters Skrebe? (becomes source? target? new bundle?)
- Is the Modal cloud endpoint still the right choice for serverless ASR?

### Source Documents

- [`90-archive/merger-v0.md`](../90-archive/merger-v0.md) — Original vision for Skrebe + ASR as complementary products
- [`90-archive/merger-v0.1.md`](../90-archive/merger-v0.1.md) — "Open in Editor" handoff concept, shared artifacts
- [`asr-integration.md`](../../stories/asr-integration.md) — P1-001 to P1-004 user stories
- [`asr-cloud.md`](../../stories/asr-cloud.md) — P3-001 to P3-003 Modal deployment stories

---

## Theme 8: Community-Friendly UI Copy

Rewrite the UI language to feel warm, accessible, and community-oriented rather than technical.

### What

- Replace technical button labels: "Translate" → "Make a draft", "Run checks" → "Check my Kriolu"
- Navigation rewrites: "Documents" → "My drafts", "Glossary" → "Word list"
- Tone guide: short verbs (Talk, Write, Fix, Share), avoid enterprise words, use "we" language sparingly
- Community-forward taglines: "Skrebe — Write Kriolu." / "Kriolu e nos. Nu skrebe."
- Empty states, tooltips, and error messages in the friendly tone

### Key Ideas

- "Skrebe" means "to write" in Kriolu — the name itself is community-friendly
- Local-first messaging: "Your text stays yours" builds trust
- Low-pressure calls to action: "help improve," "suggest a better phrasing"
- Three possible vibes explored: Playful / Warm and respectful / Youth-modern

### Open Questions

- Which tone to adopt? (warm + respectful seems safest for an MVP audience)
- Should any UI text be in Kriolu? (taglines yes, functional UI probably English per ADR-0008)
- When to do this: quick pass vs. full i18n preparation?

### Source Documents

- [`10-product/branding.md`](./branding.md) — Full naming system, taglines, button labels, tone guide, navigation names

---

## Theme 9: Housekeeping

Technical cleanup and documentation tasks that improve contributor experience.

### What

- README quick-start for Skrebe (how to run locally in 3 steps)
- README monorepo structure overview (what each package does)
- README architecture section linking to ADRs
- Add `DEPRECATED.md` to `packages/desktop/` (per ADR-0007)
- Remove desktop from active pnpm workspace
- Update PROJECT-STATUS.md commit count (currently says 68, actual is 104+)

### Current State

- All items have user stories written (P4-001 to P4-005)
- None started — low priority but high contributor onboarding impact
- Can be done as a single PR

### Source Documents

- [`housekeeping.md`](../../stories/housekeeping.md) — P4-001 to P4-005 user stories with acceptance criteria

---

## Theme 10: Kriolu Tokenizer

Foundation layer that enables precise linting, sentence-level TM matching, and knowledge graph node detection. Cross-cutting prerequisite for Themes 1, 4, and 11.

### What

- 5-step pipeline: normalize → sentence segment → word tokenize → phrase detect → token metadata
- Kriolu-specific challenges: clitics (`pa bu`, `di nos`), particles (`ta`, `sta`, `ba`), multi-word expressions (`pa modi`, `dja ki`), contractions (`N ta`, `N sta`)
- Token type with `start`/`end` character offsets for precise CodeMirror highlights
- Token frequency tracking for variant recommendations
- Shared engine in `text-core` (benefits both Skrebe and Papia ASR)

### Key Ideas

- Currently linter rules operate on raw text with regex — no structured tokenization step exists
- Sentence segmentation enables finer-grained TM matching (existing `deriveSegments()` splits on paragraphs only)
- Phrase detection is the most Kriolu-specific step — MWE list should grow from wordlist, glossary, and TM
- Token frequency tracking informs dialect preference statistics and feeds usage data into the knowledge graph

### Open Questions

- MWE list management: hardcoded initially, but should it be user-extensible?
- Sentence boundary edge cases: abbreviations, numbers, Kriolu-specific punctuation
- Performance: should tokenization be incremental for large documents?
- Should normalization modify user text in-place or only normalize for analysis?

### Source Documents

- [`30-research/tokenizer-segmenter.md`](../30-research/tokenizer-segmenter.md) — Research synthesis: pipeline design, MWE list, system benefits
- [`30-research/kriolu-orthography-sources.md`](../30-research/kriolu-orthography-sources.md) — Multi-word TMA markers

### User Stories

- TOK-001 to TOK-004 in [`research-derived-stories.md`](../../arkhe/roadmap/requirements/research-derived-stories.md)

---

## Theme 11: Linguistic Knowledge Graph

Connects Skrebe's siloed language resources (wordlist, glossary, TM, review log) into a unified, queryable system. Long-term investment for low-resource language preservation.

### What

- Word nodes from existing 3,653-entry ALUPEC wordlist (Phase 1 — can start immediately)
- Concept nodes bridging Kriolu ↔ English from glossary (Phase 2)
- Phrase nodes from Translation Memory (Phase 3)
- Usage frequency from review log (Phase 4)
- Dialect relationship enrichment from community feedback (Phase 5)

### Key Ideas

- The graph doesn't replace existing data — it connects it (dictionary → word nodes, glossary → concept nodes, TM → phrase nodes, review log → usage frequency)
- Enables cross-cutting queries: "What's the canonical ALUPEC spelling of this word, what dialect is it from, and how has it been translated before?"
- JSON graph in IndexedDB — no external graph database needed at Skrebe's scale
- Every user interaction potentially adds knowledge: new word confirmations, translation approvals, dialect preferences
- Over time the graph becomes a structured Kriolu linguistic dataset useful for training models, ASR post-processing, and linguistic research

### Open Questions

- Granularity: every word-to-concept link, or only curated high-value connections?
- Conflict handling: when wordlist and TM disagree on preferred translations, which source wins?
- Community contribution: should users propose graph additions? What's the review process?
- Scale trajectory: at what point does JSON-in-IndexedDB become a bottleneck?

### Source Documents

- [`30-research/knowledge-graph.md`](../30-research/knowledge-graph.md) — Research synthesis: node types, relationships, phasing, storage approach

### User Stories

- KG-001 to KG-003 in [`research-derived-stories.md`](../../arkhe/roadmap/requirements/research-derived-stories.md)

---

## Cross-Reference: Priority Framework

The [priority framework](./priority-framework.md) established during ideation still applies:

| Priority | Focus                                                    | Status          |
| -------- | -------------------------------------------------------- | --------------- |
| **0**    | Unblock the workflow (paste → translate → edit → export) | Done            |
| **1**    | Prevent costly errors (markdown safety, preservation)    | Done            |
| **2**    | Consistency (ALUPEC + terminology)                       | Done            |
| **3**    | Make review faster (segments, diffs, alternatives)       | Done            |
| **4**    | Measurement + learning loop                              | **Themes 1, 2** |

### Pivot Tracks (from priority-framework.md)

- **Track A** (Ship fast, then get smarter): Alt 1 (done) → Alt 2 (Theme 1) → Alt 3 (Theme 1) → Alt 4 (later)
- **Track B** (Quality-first): Alt 1 + eval harness (Theme 1) → safe iteration
- **Track C** (Community moat): Themes 6, 8 → community contribution flows (later)

---

## Cross-Reference: Existing User Stories

Stories already written in detail — can be picked up as-is:

| Story Group      | Theme                                              | Document                                                                                      |
| ---------------- | -------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| P1-001 to P1-004 | ASR Integration (Theme 7)                          | [`asr-integration.md`](../../stories/asr-integration.md)                                      |
| P2-001 to P2-007 | Test Coverage (cross-cutting)                      | [`skrebe-test-coverage.md`](../../stories/skrebe-test-coverage.md)                            |
| P3-001 to P3-003 | ASR Cloud (Theme 7)                                | [`asr-cloud.md`](../../stories/asr-cloud.md)                                                  |
| P4-001 to P4-005 | Housekeeping (Theme 9)                             | [`housekeeping.md`](../../stories/housekeeping.md)                                            |
| TM-001 to TM-004 | TM (Theme 1), Tokenizer (10), Linting (4), KG (11) | [`research-derived-stories.md`](../../arkhe/roadmap/requirements/research-derived-stories.md) |

---

## Cross-Reference: Research Documents

Active research that supports multiple themes:

| Document                                                                                        | Supports Themes |
| ----------------------------------------------------------------------------------------------- | --------------- |
| [`kriolu-resources.md`](../30-research/kriolu-resources.md)                                     | 1, 4, 5         |
| [`kriolu-orthography-sources.md`](../30-research/kriolu-orthography-sources.md)                 | 4, 5            |
| [`kriolu-alupec-orthography-dialects.md`](../30-research/kriolu-alupec-orthography-dialects.md) | 4               |
| [`safe-autofix-patterns.md`](../30-research/safe-autofix-patterns.md)                           | 4, 6            |
| [`cat-tool-glossary-management.md`](../30-research/cat-tool-glossary-management.md)             | 3               |
| [`extraction-quality-audit.md`](../30-research/extraction-quality-audit.md)                     | 5               |
| [`dictionary-extraction-strategy.md`](../30-research/dictionary-extraction-strategy.md)         | 5               |
| [`alternative-strategies.md`](../30-research/alternative-strategies.md)                         | 1, 2            |
| [`alupec-linting-architecture.md`](../30-research/alupec-linting-architecture.md)               | 4, 5, 10        |
| [`translation-memory.md`](../30-research/translation-memory.md)                                 | 1               |
| [`tokenizer-segmenter.md`](../30-research/tokenizer-segmenter.md)                               | 1, 4, 10, 11    |
| [`knowledge-graph.md`](../30-research/knowledge-graph.md)                                       | 1, 3, 4, 11     |
| [`translation-memory-storage.md`](../30-research/translation-memory-storage.md)                 | 1               |
| [`segment-alignment.md`](../30-research/segment-alignment.md)                                   | 1               |

---

## Cross-Reference: Architecture Documents

Active architecture docs that inform implementation:

| Document                                                                    | Supports Themes           |
| --------------------------------------------------------------------------- | ------------------------- |
| [`integration-strategy.md`](../20-architecture/integration-strategy.md)     | 1, 2, 3 (Four Primitives) |
| [`quality-checks.md`](../20-architecture/quality-checks.md)                 | 3, 4, 5                   |
| [`agents.md`](../20-architecture/agents.md)                                 | 2                         |
| [`agent-framework-choice.md`](../20-architecture/agent-framework-choice.md) | 2                         |
| [`flyio-deployment.md`](../20-architecture/flyio-deployment.md)             | 7, 9                      |
| [`project-structure.md`](../20-architecture/project-structure.md)           | All                       |
| [`tech-stack.md`](../20-architecture/tech-stack.md)                         | All                       |
