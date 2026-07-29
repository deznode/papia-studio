# ALUPEC Linting Architecture

Research synthesis: A 4-layer validation engine for Cape Verdean Kriolu orthography in Skrebe.

---

## Problem

Skrebe needs fast, deterministic ALUPEC validation that runs on every keystroke. Relying on an LLM for orthography checking is slow, expensive, and inconsistent. The goal: **95% of errors caught without AI**.

## Layered Architecture

```
Text
 │
 ▼
┌──────────────────────────────────┐
│  Layer 1: Orthography Rules      │  ← regex, O(n), every keystroke
│  forbidden chars, digraphs,      │
│  calques, function words,        │
│  phonology                       │
├──────────────────────────────────┤
│  Layer 2: Dictionary Validation  │  ← wordlist lookup, O(1) per token
│  3653-entry ALUPEC wordlist      │
│  + user dictionary               │
├──────────────────────────────────┤
│  Layer 3: Morphology & Patterns  │  ← structural checks
│  TMA markers, verb patterns,     │
│  ka-negation, article usage      │
├──────────────────────────────────┤
│  Layer 4: AI Linguistic Review   │  ← LLM, rare cases only
│  new words, dialect phrases,     │
│  idioms, complex grammar         │
└──────────────────────────────────┘
 │
 ▼
Annotations → Highlights → Suggestions
```

Each layer is progressively more expensive. Most text never reaches Layer 4.

## Current Implementation Status

| Layer | Component                            | Status        | Location                          |
| ----- | ------------------------------------ | ------------- | --------------------------------- |
| 1     | Forbidden characters (ç, õ, ã)       | Built         | `alupec/rules/forbidden-chars.ts` |
| 1     | Forbidden characters (ê, ô, ñ)       | Review needed | —                                 |
| 1     | Digraph consistency (dj, tx, nh, lh) | Built         | `alupec/rules/digraphs.ts`        |
| 1     | Portuguese/English calques           | Built         | `alupec/rules/calques.ts`         |
| 1     | Function word variants (pa/pra, e/i) | Built         | `alupec/rules/function-words.ts`  |
| 1     | Impossible phoneme combinations      | Built         | `alupec/rules/phonology.ts`       |
| 2     | ALUPEC wordlist (3653 entries)       | Built         | `alupec/wordlist.ts`              |
| 2     | User dictionary suppression          | Built         | `alupec/linter.ts`                |
| 3     | TMA marker consistency (ta/sta/sa)   | Built         | `alupec/rules/tma-consistency.ts` |
| 3     | ka-negation (verb vs noun check)     | Built         | `alupec/rules/ka-negation.ts`     |
| 3     | Verb structure patterns              | Not started   | —                                 |
| 3     | Article usage patterns               | Not started   | —                                 |
| 4     | LLM linguistic validator             | Not started   | —                                 |

**Summary**: Layers 1–2 are largely complete. Layer 3 has initial rules (TMA, ka-negation) but lacks broader morphological checks. Layer 4 is not started.

## Architecture Principles

### Deterministic first, AI last

Rules produce the same result every time. AI is only invoked when the rule engine cannot decide — new words, dialect-specific idioms, or ambiguous grammar.

### Common annotation format

All layers produce the same `Annotation` type, regardless of source. The editor renders highlights uniformly.

```
Layer 1 ─┐
Layer 2 ─┼──► Annotation[] ──► CodeMirror decorations + Issues Panel
Layer 3 ─┤
Layer 4 ─┘
```

### Wordlist-aware rules

Digraph and negation rules query the wordlist to avoid false positives (e.g., not flagging "ch" in a known ALUPEC word). This pattern — regex match filtered by dictionary lookup — should extend to future rules.

### Dialect-aware filtering

Rules can declare a dialect (`sotavento` | `barlavento` | `general`). The linter skips rules that don't match the user's preference. Currently underutilized — see open questions below.

## What Remains

### Layer 3 expansion

- **Verb structure patterns**: Detect missing TMA markers (e.g., `N faze` → `N ta faze`)
- **Article usage**: Flag Portuguese-style articles that don't apply in Kriolu
- **Digraph validation in context**: Beyond character-level — validate digraph usage matches morphological expectations
- **Multi-word expression recognition**: `pa modi`, `dja ki`, `txeu bes` should be validated as phrases, not individual words

### Layer 4 design

- Define the threshold: when does the system decide it's "unsure" and escalate to AI?
- Constrain LLM scope: only linguistic judgment, not general translation
- Cache AI decisions to avoid repeated calls for the same pattern
- Consider batch mode: queue uncertain cases and validate asynchronously

### Tokenizer

A proper Kriolu tokenizer would improve all layers. Currently rules operate on raw text with regex. A tokenizer would:

- Split text into words and punctuation
- Recognize multi-word expressions
- Provide token boundaries for more precise annotations

See [Tokenizer & Segmenter](tokenizer-segmenter.md) for detailed research.

## Open Questions

1. **Unified pipeline**: Should `ALUPECLinter` and `CheckPipeline` merge into a single orchestrator? Currently they're separate systems with different interfaces (see [quality-checks.md](../20-architecture/quality-checks.md)).
2. **Dialect integration**: The UI has a Sotavento/Barlavento toggle, but linting doesn't fully respect it. How deep should dialect-awareness go?
3. **Fuzzy suggestions**: Layer 2 currently does exact lookup. Adding fuzzy matching (e.g., `bivindu` → `benvindu`) would dramatically improve suggestions.
4. **Performance at scale**: Is 300ms debounce sufficient for large documents? Should linting be incremental (only re-lint changed paragraphs)?

## Related

- [Quality Checks Architecture](../20-architecture/quality-checks.md) — current implementation details
- [ADR-0006: Word List Validation](../../adr/0006-word-list-validation.md)
- [Tokenizer & Segmenter](tokenizer-segmenter.md)
- [Translation Memory](translation-memory.md)
- [Knowledge Graph](knowledge-graph.md)
