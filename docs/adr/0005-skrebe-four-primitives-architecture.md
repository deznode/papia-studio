# ADR-0005: Skrebe Four Primitives Architecture

## Status

Accepted

## Context

Skrebe aims to be a comprehensive translation editor for English → Kriolu (ALUPEC), but the full vision includes many features:

- Highlighting risky translations + inline suggestions
- ALUPEC orthography enforcement
- Glossary enforcement for consistent terminology
- Review/approval workflows
- Translation memory
- Evaluation harness for quality metrics
- Future: RAG retrieval, fine-tuning, community contributions

Building all of this at once would delay shipping indefinitely. However, we didn't want to build a throwaway MVP that requires re-architecture to add these features later.

Initial explorations considered:

1. **Desktop-first** (Electron with SQLite) — more complex, longer to ship
2. **Web-first** (Next.js with IndexedDB) — simpler, ships faster, Electron can wrap later

The decision was **web-first** (see ADR-0004 for storage specifics).

This ADR documents the architectural primitives that enable incremental feature growth.

## Decision

Adopt the **"build the spine now, add muscles later"** principle via four permanent primitives that preserve the full vision while enabling a minimal MVP.

### The 4 Primitives

#### 1. Document Bundle (canonical artifact)

A single JSON structure (`.papia.json`) that represents a translation project:

```
- source: English text (Markdown)
- target: Kriolu text (ALUPEC Markdown)
- segments[]: stable IDs + ranges + alignment
- annotations[]: highlights, issues, suggestions, severities
- versions[]: snapshots + diffs + timestamps
- glossary: embedded or referenced
- meta: dialect preference, style choices, model info
```

This enables future additions (accounts, sync, collaboration, ASR import, training pipelines) without changing how the editor works.

#### 2. Checks Pipeline (lint as first-class citizen)

A "check runner" that outputs structured findings:

- ALUPEC lint issues
- Glossary mismatches
- Numbers/links/entity preservation
- Format safety warnings
- "Risky span" heuristics

Output always becomes `annotations[]` in the Document Bundle.

**MVP**: Heuristic rules.
**Later**: Model-based confidence, dialect detection, RAG-backed citations.

#### 3. Suggestions Interface (pluggable engines)

A single contract for generating alternatives:

```typescript
suggest(span, context, constraints) → candidates[]
```

Where candidates include:

- Replacement text
- Reason label
- Confidence/severity
- Proof/trace (optional: "from glossary entry", "from reference snippet")

**MVP engine**: Prompt-only (LLM).
**Later engines**: Translation memory, RAG retrieval, fine-tuned model.

No UI rewrite needed to swap engines.

#### 4. Review Log (the flywheel)

Every meaningful user action is logged:

- Edits
- Accepted suggestions
- Rejected suggestions
- Approvals
- Error tags

**MVP**: Powers undo/history.
**Later**: Translation memory, evaluation datasets, fine-tuning supervision, community signals.

### Idea → Primitive Mapping

| Feature                  | Maps To                         |
| ------------------------ | ------------------------------- |
| Highlight risky words    | `checks pipeline → annotations` |
| Inline alternatives      | `suggest() candidates`          |
| ALUPEC enforcement       | `alupec lint + autofix`         |
| Approvals + diff history | `versions[] + review log`       |
| Translation memory       | derived from `approved edits`   |
| RAG references           | `suggest() proof/trace`         |
| Fine-tuning              | `approved pairs + tags`         |

## Consequences

### Positive

- **Ship fast**: MVP can launch with heuristic checks and prompt-based suggestions
- **Preserve vision**: Architecture supports every planned feature without re-design
- **Pluggable engines**: Swap translation engines without UI changes
- **Data flywheel**: User actions automatically become training/evaluation data
- **Platform flexibility**: Same primitives work in web, Electron, or mobile

### Negative

- **Upfront design cost**: Requires defining bundle schema and interfaces early
- **Unused structure**: MVP carries schema fields that won't be populated initially
- **Coordination overhead**: Changes to primitives affect multiple features

### Neutral

- Document bundle format may evolve, but migrations are manageable
- Review log starts as local-only; sync requires future work (see ADR-0004)

## References

- Integration strategy: `docs/skrebe/20-architecture/integration-strategy.md`
- Storage decision: [ADR-0004](./0004-local-first-indexeddb.md)
