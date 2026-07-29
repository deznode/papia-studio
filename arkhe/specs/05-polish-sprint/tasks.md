# Skrebe Polish Sprint - Task Breakdown

## Dependency Graph

```mermaid
graph TD
    subgraph Wave1["Wave 1 - No Dependencies"]
        T01[T-01: Remove autofix type]
        T05[T-05: Dialect mapping utility]
        T06[T-06: Update TMA markers]
        T07[T-07: IndexedDB v2 migration]
        T14[T-14: Update documentation]
    end

    subgraph Wave2["Wave 2"]
        T02[T-02: Add computeExpected]
        T03[T-03: Remove autofix from rules]
        T08[T-08: UserWordService CRUD]
        T09[T-09: MergedWordList class]
        T11[T-11: UserWordForm dialog]
        T13[T-13: Replace variantToDialect]
    end

    subgraph Wave3["Wave 3"]
        T04[T-04: Safe autofix tests]
        T10[T-10: WordListPanel UI]
    end

    subgraph Wave4["Wave 4"]
        T12[T-12: Integrate WordListPanel]
    end

    subgraph Wave5["Wave 5"]
        T15[T-15: Manual testing session]
    end

    T01 --> T02
    T02 --> T03
    T01 --> T03
    T02 --> T04
    T03 --> T04
    T05 --> T09
    T05 --> T13
    T07 --> T08
    T07 --> T11
    T08 --> T10
    T09 --> T12
    T10 --> T12
    T11 --> T12
    T04 --> T15
    T12 --> T15
```

## Summary

| Wave      | Tasks                              | Effort               | Status             |
| --------- | ---------------------------------- | -------------------- | ------------------ |
| 1         | T-01, T-05, T-06, T-07, T-14       | S+S+S+M+S = 7-10h    | ✅ Complete        |
| 2         | T-02, T-03, T-08, T-09, T-11, T-13 | M+M+M+M+M+S = 11-17h | ✅ Complete        |
| 3         | T-04, T-10                         | M+L = 6-12h          | ✅ Complete        |
| 4         | T-12                               | M = 2-4h             | ✅ Complete        |
| 5         | T-15                               | L = 4-8h             | ⏳ Pending         |
| **Total** | **15 tasks**                       | **30-51h**           | **14/15 Complete** |

> **Verified**: 2026-02-03 — All code verified via unit tests (157 passing) and Playwright UI inspection.

---

## T-01: Remove autofix field from ALUPECRule type

**Type**: refactor | **Priority**: P0 (critical) | **Effort**: S (1-2h)
**Dependencies**: none | **Wave**: 1
**Files**: `packages/text-core/src/alupec/types.ts`

### Description

Remove the `autofix` field from the ALUPECRule interface (lines 31-34).

### Acceptance Criteria

- [x] Remove `autofix?: { search: RegExp; replace: string; }` from ALUPECRule interface
- [x] TypeScript compiles (will fail until T-02 and T-03 complete)

---

## T-02: Add computeExpected() helper to linter.ts

**Type**: feature | **Priority**: P0 (critical) | **Effort**: M (2-4h)
**Dependencies**: [T-01] | **Wave**: 2
**Files**: `packages/text-core/src/alupec/linter.ts`

### Description

Add `computeExpected()` function that computes the expected correction based on rule ID.

### Acceptance Criteria

- [x] Add `computeExpected(ruleId: string, matchedWord: string): string | undefined`
- [x] Add `preserveCase(source: string, target: string): string`
- [x] Replace `rule.autofix` usage in `runRule()` with `computeExpected()`
- [x] Handle all 11 rules: CEDILLA, TILDE_O, DIGRAPH_TX, MAS, PORQUE, NAO, PRA, N_APOSTROPHE, K_APOSTROPHE, D_APOSTROPHE, I_TO_E
- [x] Use anchored regex for DIGRAPH_TX: `/^ch/i`

---

## T-03: Remove autofix from rule definitions

**Type**: refactor | **Priority**: P0 (critical) | **Effort**: M (2-4h)
**Dependencies**: [T-01, T-02] | **Wave**: 2
**Files**: `packages/text-core/src/alupec/rules/*.ts`

### Description

Remove the `autofix` property from all 11 rule definitions.

### Acceptance Criteria

- [x] Remove autofix from forbidden-chars.ts (2 rules)
- [x] Remove autofix from digraphs.ts (1 rule)
- [x] Remove autofix from calques.ts (3 rules)
- [x] Remove autofix from function-words.ts (5 rules)
- [x] All tests pass, TypeScript compiles

---

## T-04: Add safe autofix unit tests

**Type**: test | **Priority**: P1 (high) | **Effort**: M (2-4h)
**Dependencies**: [T-02, T-03] | **Wave**: 3
**Files**: `packages/text-core/src/alupec/__tests__/linter.safe-autofix.test.ts` (NEW)

### Description

Add comprehensive unit tests for safe autofix implementation.

### Acceptance Criteria

- [x] Test DIGRAPH_TX only replaces word-initial ch
- [x] Test case preservation for calques
- [x] Test all function word rules

---

## T-05: Create dialect mapping utility

**Type**: feature | **Priority**: P1 (high) | **Effort**: S (1-2h)
**Dependencies**: none | **Wave**: 1
**Files**: `packages/text-core/src/dialect/mapping.ts` (NEW)

### Description

Create shared utility for mapping between dialect type systems.

### Acceptance Criteria

- [x] Create `packages/text-core/src/dialect/mapping.ts`
- [x] Export mapping functions
- [x] Export from text-core index

---

## T-06: Update TMA markers with research-corrected values

**Type**: feature | **Priority**: P1 (high) | **Effort**: S (1-2h)
**Dependencies**: none | **Wave**: 1
**Files**: `packages/text-core/src/alupec/rules/tma-consistency.ts`

### Description

Update TMA marker sets with research-documented values.

### Acceptance Criteria

- [x] Update TMAMarker type
- [x] Update DIALECT_MARKERS.sotavento with multi-word markers
- [x] Verify multi-word markers work

---

## T-07: Add IndexedDB v2 migration with userWords table

**Type**: feature | **Priority**: P1 (high) | **Effort**: M (2-4h)
**Dependencies**: none | **Wave**: 1
**Files**: `packages/skrebe-web/src/lib/storage/db.ts`

### Description

Add version 2 schema with userWords table.

### Acceptance Criteria

- [x] Define UserWord interface
- [x] Add userWords table
- [x] Add version(2).stores()
- [x] Test migration

---

## T-08: Create UserWordService CRUD operations

**Type**: feature | **Priority**: P1 (high) | **Effort**: M (2-4h)
**Dependencies**: [T-07] | **Wave**: 2
**Files**: `packages/skrebe-web/src/lib/storage/user-words.ts` (NEW)

### Description

Create service class for user word CRUD operations.

### Acceptance Criteria

- [x] Implement create, update, delete, getAll, get
- [x] Implement searchByPrefix
- [x] Implement import/export

---

## T-09: Create MergedWordList class

**Type**: feature | **Priority**: P1 (high) | **Effort**: M (2-4h)
**Dependencies**: [T-05] | **Wave**: 2
**Files**: `packages/text-core/src/alupec/wordlist-merged.ts` (NEW)

### Description

Create MergedWordList class with O(1) lookups.

### Acceptance Criteria

- [x] Create class with constructor accepting userWords
- [x] Implement hasWord, getEntry with O(1) lookup
- [x] Implement filterByDialect
- [x] Export from text-core

---

## T-10: Create WordListPanel UI component

**Type**: feature | **Priority**: P2 (medium) | **Effort**: L (4-8h)
**Dependencies**: [T-08] | **Wave**: 3
**Files**: `packages/skrebe-web/src/components/WordListPanel.tsx` (NEW)

### Description

Create sidebar panel following GlossaryPanel pattern.

### Acceptance Criteria

- [x] Header with search and buttons
- [x] Scrollable word list
- [x] Edit/delete actions
- [x] Import/export in footer

---

## T-11: Create UserWordForm dialog

**Type**: feature | **Priority**: P2 (medium) | **Effort**: M (2-4h)
**Dependencies**: [T-07] | **Wave**: 2
**Files**: `packages/skrebe-web/src/components/UserWordForm.tsx` (NEW)

### Description

Create form dialog for adding/editing user words.

### Acceptance Criteria

- [x] Fields: word, english, dialect, pos, notes
- [x] Validation
- [x] Create and edit modes

---

## T-12: Integrate WordListPanel into editor page

**Type**: feature | **Priority**: P2 (medium) | **Effort**: M (2-4h)
**Dependencies**: [T-09, T-10, T-11] | **Wave**: 4
**Files**: `packages/skrebe-web/src/app/editor/[id]/page.tsx`

### Description

Integrate WordListPanel and connect to linter.

### Acceptance Criteria

- [x] Add wordlist to RightPanel type
- [x] Add state and load on mount
- [x] Pass userWords to useAnnotations
- [x] Add panel toggle

---

## T-13: Replace local variantToDialect with shared utility

**Type**: refactor | **Priority**: P2 (medium) | **Effort**: S (1-2h)
**Dependencies**: [T-05] | **Wave**: 2
**Files**: `packages/skrebe-web/src/app/editor/[id]/page.tsx`

### Description

Replace local function with shared utility.

### Acceptance Criteria

- [x] Import from @papia/text-core
- [x] Remove local function
- [x] Update type imports

---

## T-14: Update orthography documentation with TMA markers

**Type**: task | **Priority**: P3 (low) | **Effort**: S (1-2h)
**Dependencies**: none | **Wave**: 1
**Files**: `docs/skrebe/30-research/kriolu-orthography-sources.md`

### Description

Update documentation with research findings.

### Acceptance Criteria

- [x] Add TMA Markers section
- [x] Add phonological differences
- [x] Add sources

---

## T-15: Manual testing session

**Type**: test | **Priority**: P2 (medium) | **Effort**: L (4-8h)
**Dependencies**: [T-04, T-12] | **Wave**: 5
**Files**: `docs/skrebe/90-archive/polish-sprint-bugs.md` (NEW)

### Description

Execute manual testing checklist.

### Acceptance Criteria

- [ ] Complete all checklist items
- [ ] Test safe autofix: "chachado" → "txachado"
- [ ] Test user words
- [ ] Document bugs found
