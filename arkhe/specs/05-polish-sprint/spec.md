# Skrebe Polish Sprint - Specification

## Overview

After completing MVP Phase 0-1 (18-task enhancement sprint in PR #8), this sprint focuses on:

1. **Bug discovery** via systematic testing session
2. **Safe autofix** - Fix critical bug in regex-based autofix
3. **Dialect integration** (Sotavento↔Badiu, Barlavento↔Sanpajudu mapping)
4. **User-editable word list** (global, not per-bundle)
5. **Documentation** - Update orthography research docs

## Functional Requirements

### FR-001: Manual Testing Session

**Description:** Systematically test Skrebe to identify bugs and UX issues.
**Priority:** P2

### FR-002: Extraction Quality Audit

**Description:** Review Peace Corps Dictionary extraction for artifacts and completeness.
**Priority:** P3

### FR-003: Global User Word List

**Description:** Allow users to add custom words at runtime without rebuilding.
**Priority:** P1

**User Word Schema:**

```typescript
interface UserWordEntry {
  id: string;
  word: string; // ALUPEC spelling
  english: string; // English translation
  dialect: "sotavento" | "barlavento" | "both" | "unknown";
  pos?:
    | "noun"
    | "verb"
    | "adjective"
    | "adverb"
    | "tma_marker"
    | "pronoun"
    | "conjunction"
    | "other";
  variants?: string[];
  notes?: string;
  source: "user_added";
  confidence: "high" | "medium" | "low";
  createdAt: string;
  updatedAt: string;
}
```

### FR-004: Dialect Integration

**Description:** Wire dialect preference through the entire linting pipeline.
**Priority:** P1

**Key Requirements:**

- Dialect mapping utility: UI (Sotavento/Barlavento) ↔ Internal (badiu/sanpajudu)
- TMA consistency uses dialect-specific markers
- Word list suggestions filtered by dialect

### FR-005: Update Orthography Research Documentation

**Description:** Update `docs/skrebe/30-research/kriolu-orthography-sources.md` with new research findings.
**Priority:** P3

### FR-006: Safe Autofix Implementation

**Description:** Fix critical bug where autofix uses regex replacement that can corrupt text.
**Priority:** P0 (Critical)

**Problem:** Current autofix in `linter.ts:127-132` uses:

```typescript
ruleMatch.expected = matchedWord.replace(
  rule.autofix.search,
  rule.autofix.replace
);
```

**Bug Example:**

- Pattern: `/\bch(?=[aeiouáéíóú])/gi` (word-boundary aware)
- Autofix: `/ch/gi` (global - replaces ALL "ch")
- Input: "chachado" → Produces "txatxado" instead of "txachado"

**Solution:** Remove `autofix` field, compute `expected` with rule-specific logic using anchored patterns.

## Constraints

| Constraint          | Requirement                                               |
| ------------------- | --------------------------------------------------------- |
| **Performance**     | Word list lookups remain O(1) after user word merge       |
| **Backward Compat** | Existing bundles load without migration                   |
| **Local-first**     | All user data stored in IndexedDB, no server              |
| **Safe Autofix**    | Position-based replacement only, no regex on matched text |
| **TMA Validity**    | Don't flag `ta` as wrong (valid in both dialects)         |

## Research Sources

- `/Users/jcosta/.claude/plugins/research/entries/kriolu-alupec-orthography-dialects/content.md`
- `/Users/jcosta/.claude/plugins/research/entries/cat-tool-glossary-management/content.md`
- `/Users/jcosta/.claude/plugins/research/entries/safe-autofix-patterns/content.md`
