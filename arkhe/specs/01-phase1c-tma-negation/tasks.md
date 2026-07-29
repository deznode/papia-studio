# Phase 1c: TMA Consistency + ka Negation — Tasks

**Spec:** 01-phase1c-tma-negation
**Created:** 2026-01-29
**Total Tasks:** 7 | **Waves:** 3

---

## Dependency Graph

```mermaid
graph TD
    subgraph Wave1["Wave 1 — Foundation"]
        T-01["T-01: Extend ALUPECRule type"]
        T-02["T-02: Update linter runRule"]
        T-03["T-03: Add wordlist helpers"]
    end

    subgraph Wave2["Wave 2 — Rules"]
        T-04["T-04: TMA consistency rule + tests"]
        T-05["T-05: ka negation rules + tests"]
    end

    subgraph Wave3["Wave 3 — Integration"]
        T-06["T-06: Update exports"]
        T-07["T-07: Build + verify"]
    end

    T-01 --> T-04
    T-01 --> T-05
    T-02 --> T-04
    T-02 --> T-05
    T-03 --> T-05
    T-04 --> T-06
    T-05 --> T-06
    T-06 --> T-07
```

---

## Summary

| Task | Title                        | Type     | Priority | Effort | Wave | Dependencies     |
| ---- | ---------------------------- | -------- | -------- | ------ | ---- | ---------------- |
| T-01 | Extend ALUPECRule type       | refactor | P1       | S      | 1    | none             |
| T-02 | Update linter runRule        | refactor | P1       | S      | 1    | none             |
| T-03 | Add wordlist helpers         | feature  | P1       | S      | 1    | none             |
| T-04 | TMA consistency rule + tests | feature  | P1       | M      | 2    | T-01, T-02       |
| T-05 | ka negation rules + tests    | feature  | P1       | M      | 2    | T-01, T-02, T-03 |
| T-06 | Update exports               | task     | P1       | S      | 3    | T-04, T-05       |
| T-07 | Build + verify               | test     | P1       | S      | 3    | T-06             |

---

## T-01: Extend ALUPECRule type

**Type**: refactor
**Priority**: P1
**Effort**: S
**Dependencies**: none
**Wave**: 1
**Files**: `packages/text-core/src/alupec/types.ts`

### Description

Make `pattern` optional on ALUPECRule and add `validate` function field for document-level rules.

### Acceptance Criteria

- [x] `pattern` is `pattern?: RegExp` (optional)
- [x] New field: `validate?: (text: string) => RuleMatch[]`
- [x] All 15 existing rules still type-check (they all have pattern)

### Technical Notes

Backward compatible — existing rules all provide `pattern`, so making it optional doesn't break them.

---

## T-02: Update linter runRule

**Type**: refactor
**Priority**: P1
**Effort**: S
**Dependencies**: none
**Wave**: 1
**Files**: `packages/text-core/src/alupec/linter.ts`

### Description

Add a `validate` branch to `runRule()` that calls the custom validate function before falling back to pattern matching.

### Acceptance Criteria

- [x] `runRule()` checks `rule.validate` first
- [x] If `validate` exists, calls it and returns result
- [x] If no `validate` and no `pattern`, returns empty matches
- [x] Existing pattern-based logic unchanged
- [x] All existing linter tests pass

### Technical Notes

Add at the top of `runRule()`:

```typescript
if (rule.validate) {
  return { rule, matches: rule.validate(text) };
}
if (!rule.pattern) {
  return { rule, matches: [] };
}
```

---

## T-03: Add wordlist helpers

**Type**: feature
**Priority**: P1
**Effort**: S
**Dependencies**: none
**Wave**: 1
**Files**: `packages/text-core/src/alupec/wordlist.ts`

### Description

Add `getVerbSet()` and `getNonVerbSet()` functions with lazy-initialized cached Sets for O(1) POS lookup.

### Acceptance Criteria

- [x] `getVerbSet()` returns `Set<string>` of all words with pos='verb'
- [x] `getNonVerbSet()` returns `Set<string>` of all words with known POS that is not 'verb'
- [x] Both use lazy initialization (computed once, cached)
- [x] Words are lowercase in the sets

### Technical Notes

Use module-level `let` variables initialized to `null`, computed on first call.

---

## T-04: TMA consistency rule + tests

**Type**: feature
**Priority**: P1
**Effort**: M
**Dependencies**: T-01, T-02
**Wave**: 2
**Files**: `packages/text-core/src/alupec/rules/tma-consistency.ts`, `packages/text-core/src/alupec/__tests__/tma-consistency.test.ts`

### Description

Implement TMA_CONSISTENCY_RULE that detects mixed progressive markers (ta/sta/sa) in a document.

### Acceptance Criteria

- [x] Scans for `\bsta\b`, `\bsa\b`, `\bta\b` with position deduplication
- [x] Determines dominant marker by count
- [x] Flags non-dominant markers when total >= 3 and confidence >= 0.7
- [x] No flag for < 3 markers or equal distribution
- [x] Does not match `ta` inside words (`batata`)
- [x] `sta` positions excluded from `ta` matches
- [x] Severity: warning
- [x] RuleMatch includes `expected` = dominant marker
- [x] Tests: consistent (no flag), inconsistent (flag), < 3 markers, 50/50, word boundaries

### Technical Notes

Match `sta` first, track matched positions, then match `ta` excluding those positions. Use `validate` function (not `pattern`).

---

## T-05: ka negation rules + tests

**Type**: feature
**Priority**: P1
**Effort**: M
**Dependencies**: T-01, T-02, T-03
**Wave**: 2
**Files**: `packages/text-core/src/alupec/rules/ka-negation.ts`, `packages/text-core/src/alupec/__tests__/ka-negation.test.ts`

### Description

Implement two ka negation rules: NPI_CONCORD_RULE (NPIs require ka in same sentence) and KA_POSITION_RULE (ka should precede verb/TMA).

### Acceptance Criteria

- [x] NPI concord: flags ningen/nada/nunka/ninhun without ka in same sentence
- [x] NPI concord: does NOT flag when ka present in sentence
- [x] NPI concord: checks per-sentence, not per-document
- [x] NPI concord: severity error
- [x] ka position: flags ka + known non-verb (noun/adj)
- [x] ka position: skips ka + TMA marker, ka + verb, ka + unknown
- [x] ka position: severity warning
- [x] Tests cover all positive/negative cases + integration

### Technical Notes

- Sentence splitting: regex on `.!?` boundaries
- NPIs: `['ningen', 'nada', 'nunka', 'ninhun']`
- TMA markers after ka: `ta, sta, sa, ba, al, a, dja`
- Use `getVerbSet()` and `getNonVerbSet()` from wordlist

---

## T-06: Update exports

**Type**: task
**Priority**: P1
**Effort**: S
**Dependencies**: T-04, T-05
**Wave**: 3
**Files**: `packages/text-core/src/alupec/index.ts`

### Description

Export new rules and wordlist helpers, update ALL_ALUPEC_RULES.

### Acceptance Criteria

- [x] Export TMA_RULES, TMA_CONSISTENCY_RULE
- [x] Export NEGATION_RULES, NPI_CONCORD_RULE, KA_POSITION_RULE
- [x] Export getVerbSet, getNonVerbSet from wordlist
- [x] ALL_ALUPEC_RULES includes ...TMA_RULES, ...NEGATION_RULES
- [x] Total rules count = 18 (15 existing + 3 new)

---

## T-07: Build + verify

**Type**: test
**Priority**: P1
**Effort**: S
**Dependencies**: T-06
**Wave**: 3
**Files**: (none — verification only)

### Description

Build text-core and run all tests to verify no regressions.

### Acceptance Criteria

- [x] `pnpm build:core` succeeds with no type errors
- [x] `pnpm test` passes all existing + new tests
- [x] No regressions in existing 15 rules
