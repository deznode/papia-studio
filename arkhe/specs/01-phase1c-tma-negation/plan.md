# Phase 1c: TMA Consistency + ka Negation Rules — Implementation Plan

**Spec:** 01-phase1c-tma-negation
**Created:** 2026-01-29
**Architecture:** Extend ALUPECRule with validate function

---

## Overview

Extend the existing ALUPECRule interface with an optional `validate` function to support document-level rules. Add 3 new rules (1 TMA + 2 negation) that use this mechanism. All ALUPEC rules stay in a single linter — no pipeline split, no new classes.

---

## Technical Architecture

### Component Structure

```
ALUPECRule (types.ts)
├── pattern?: RegExp          ← existing (now optional)
├── validate?: (text) => []   ← NEW
└── autofix?: { ... }         ← existing

ALUPECLinter.runRule() (linter.ts)
├── if rule.validate → call it
├── else if rule.pattern → existing RegExp logic
└── else → empty result

New Rules:
├── rules/tma-consistency.ts  → TMA_CONSISTENCY_RULE (validate)
└── rules/ka-negation.ts      → NPI_CONCORD_RULE (validate)
                               → KA_POSITION_RULE (validate)
```

### Data Flow

```
useAnnotations hook → linter.lint(target) → runRule() per rule
  ├── existing 15 rules: pattern-based matching (unchanged)
  └── new 3 rules: validate function called
→ Annotation[] → IssuesPanel (no UI changes)
```

### Key Files

| File                                                              | Purpose                                                    |
| ----------------------------------------------------------------- | ---------------------------------------------------------- |
| `packages/text-core/src/alupec/types.ts`                          | ALUPECRule interface — make pattern optional, add validate |
| `packages/text-core/src/alupec/linter.ts`                         | runRule() — add validate branch                            |
| `packages/text-core/src/alupec/wordlist.ts`                       | Add getVerbSet(), getNonVerbSet() helpers                  |
| `packages/text-core/src/alupec/rules/tma-consistency.ts`          | TMA consistency rule (NEW)                                 |
| `packages/text-core/src/alupec/rules/ka-negation.ts`              | ka negation rules (NEW)                                    |
| `packages/text-core/src/alupec/index.ts`                          | Export new rules, update ALL_ALUPEC_RULES                  |
| `packages/text-core/src/alupec/__tests__/tma-consistency.test.ts` | TMA tests (NEW)                                            |
| `packages/text-core/src/alupec/__tests__/ka-negation.test.ts`     | Negation tests (NEW)                                       |

---

## Implementation Phases

### Phase A: Foundation

- Make `pattern` optional on ALUPECRule, add `validate` field
- Add validate branch to `runRule()` in linter
- Add `getVerbSet()` and `getNonVerbSet()` to wordlist

### Phase B: TMA Consistency Rule

- Implement `tma-consistency.ts` with marker collection and dominance analysis
- Write tests: consistent usage, inconsistent usage, edge cases (< 3 markers, 50/50 split, word boundaries)

### Phase C: ka Negation Rules

- Implement `ka-negation.ts` with NPI concord and ka position validation
- Write tests: NPI without ka, NPI with ka, ka + verb, ka + non-verb, ka + unknown

### Phase D: Integration

- Update `index.ts` exports and ALL_ALUPEC_RULES
- Build (`pnpm build:core`), run all tests (`pnpm test`)
- Verify no regressions in existing 15 rules

---

## Dependencies & Risks

### Dependencies

- Word list with POS data (exists: 1,060 verbs, 1,900 nouns)
- Vitest test infrastructure (exists)

### Risks

| Risk                                       | Mitigation                                |
| ------------------------------------------ | ----------------------------------------- |
| TMA: `sta` contains `ta`                   | Match `sta` first, deduplicate positions  |
| TMA: false positives on `ta` inside words  | Use `\b` word boundaries                  |
| ka position: insufficient verb coverage    | Skip unknown words (conservative)         |
| NPI concord: sentence splitting edge cases | Simple regex splitting good enough for v1 |

---

## Decision Rationale

**Selected Approach:** Extend ALUPECRule with validate function

**Alternatives Considered:**

1. Pipeline Check — Put document rules in CheckPipeline. Rejected: splits ALUPEC rules across two systems, confusing.
2. Separate DocumentLinter class — New class for document rules. Rejected: unnecessary fragmentation for 3 rules.

**Key Factors:**

- All ALUPEC orthography rules belong in one place
- Minimal change to existing code (backward compatible)
- `validate` function provides clean escape hatch for complex logic
- No UI changes needed — annotations flow through existing path
