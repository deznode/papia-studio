# Phase 1c: TMA Consistency + ka Negation Rules — Specification

**ID:** 01-phase1c-tma-negation
**Created:** 2026-01-29
**Status:** Complete ✅

---

## Overview

Add document-level ALUPEC linting rules for TMA marker consistency and ka negation validation to `packages/text-core`.

---

## Requirements

### FR-001: TMA Marker Consistency Check

**Description:** Detect when a document mixes dialectal progressive markers (ta/sta/sa), indicating inconsistent dialect usage.
**Acceptance Criteria:**

- [x] Collects all word-boundary `\bta\b`, `\bsta\b`, `\bsa\b` occurrences
- [x] Determines dominant marker (highest count)
- [x] Flags non-dominant markers when total >= 3 and confidence >= 0.7
- [x] No flag for fewer than 3 markers
- [x] No flag for equal distribution (no clear dominant)
- [x] Does not match `ta` inside words like `batata`
- [x] Matches `sta` before `ta` to avoid `sta` positions counting as `ta`
- [x] Severity: warning
- [x] Autofix: replace minority marker with dominant (via `expected` field)

### FR-002: NPI Negative Concord Check

**Description:** Flag Kriolu NPIs (ningen, nada, nunka, ninhun) when the negation marker `ka` is absent from the same sentence. Cape Verdean is a strict Negative Concord language.
**Acceptance Criteria:**

- [x] Splits text into sentences (period/exclamation/question mark boundaries)
- [x] For each sentence containing an NPI, checks for `\bka\b`
- [x] Flags the NPI if `ka` is absent in that sentence
- [x] Does not flag if `ka` exists in the same sentence
- [x] Checks sentence-level concord, not document-level
- [x] Severity: error
- [x] No autofix (requires structural `ka` insertion)

### FR-003: ka Position Validation

**Description:** Flag `ka` when followed by a known non-verb (noun/adjective), since `ka` should precede a verb or TMA marker.
**Acceptance Criteria:**

- [x] `ka` + known TMA marker (ta/sta/sa/ba/al/a/dja) → valid, skip
- [x] `ka` + known verb (via word list POS) → valid, skip
- [x] `ka` + known non-verb (noun/adj) → flag
- [x] `ka` + unknown word → skip (conservative, avoid false positives)
- [x] Severity: warning
- [x] No autofix

### FR-004: Document-Level Rule Support

**Description:** Extend `ALUPECRule` interface to support custom `validate` function for rules that need document-level analysis beyond simple RegExp pattern matching.
**Acceptance Criteria:**

- [x] `pattern` becomes optional on `ALUPECRule`
- [x] New optional `validate?: (text: string) => RuleMatch[]` field added
- [x] `runRule()` calls `validate` first, falls back to `pattern`
- [x] All 15 existing rules continue to work unchanged
- [x] New rules register via `registerAll()` like existing rules

---

## Constraints

### Performance

- < 50ms for a 1000-word document (all rules combined)

### Compatibility

- No breaking changes to existing 15 rules
- No UI changes needed (annotations flow through existing pipeline)
- Existing `NAO_RULE` in calques.ts is NOT duplicated

### Quality

- False positive rate < 10% (conservative flagging)
- All new rules have comprehensive unit tests

### Dependencies

- Word list POS data (1,060 verbs, 1,900 nouns in existing word list)
- Vitest test infrastructure (already in place)
