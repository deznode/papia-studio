# MVP Enhancement Sprint Implementation Plan

**Spec:** 04-mvp-enhancement-sprint
**Created:** 2026-02-02
**Architecture:** Sequential Phases (Option A)

---

## Overview

Sequential execution of 5 phases (A-E) with 18 tasks. Bug fixes first to establish a stable foundation, then UI polish, linter refinements (tests first), glossary UI, and accessibility. Informed by deep research on ALUPEC linguistics, CAT tool glossary UX, and safe autofix patterns.

### Key Research Findings

1. **ALUPEC is an alphabet, not a spelling standard** — linter enforces consistency, not a single form
2. **TMA markers differ by dialect**: Sotavento=`sta`/`sa`, Barlavento=`sata`/`tita`, `ta` shared
3. **`ka` negation is universal** — no dialect variation needed
4. **CAT tool pattern**: inline recognition + simple panel + CSV import/export (not TBX)
5. **Autofix already safe**: `applyFix()` uses position-based `text.slice()` — anchoring is defensive

---

## Key Files

| File                                                         | Purpose                                    |
| ------------------------------------------------------------ | ------------------------------------------ |
| `packages/text-core/src/alupec/rules/function-words.ts`      | A1: Anchor autofix regexes, C2: Edge cases |
| `packages/text-core/src/qc/preservation.ts`                  | A2: Position bug                           |
| `packages/text-core/src/qc/glossary.ts`                      | A3: Position bug                           |
| `packages/text-core/src/alupec/linter.ts`                    | C1: Dialect filtering                      |
| `packages/text-core/src/alupec/types.ts`                     | C1: Dialect type                           |
| `packages/text-core/src/alupec/wordlist.ts`                  | C1: Dialect filter, C3: Confidence filter  |
| `packages/text-core/src/alupec/rules/tma-consistency.ts`     | C1: Dialect markers, C4: Threshold         |
| `packages/text-core/src/bundle/types.ts`                     | C1: dialect_preference field               |
| `packages/skrebe-web/src/components/VersionHistoryPanel.tsx` | B1: Delete confirmation                    |
| `packages/skrebe-web/src/components/Sidebar.tsx`             | B2: Search wiring                          |
| `packages/skrebe-web/src/app/page.tsx`                       | B3: Import errors                          |
| `packages/skrebe-web/src/app/editor/[id]/page.tsx`           | B4, C1, D3: Editor integration             |
| `packages/skrebe-web/src/hooks/useAnnotations.ts`            | C1: Dialect pass-through                   |
| `packages/skrebe-web/src/lib/storage/bundles.ts`             | D4: Remove sample glossary                 |

---

## Implementation Phases

### Phase A: Bug Fixes (text-core)

- A1: Anchor all function-word autofix regexes (`^...$`)
- A2: Preservation check position → `start: 0, end: 0` + IssuesPanel "Doc" display
- A3: Glossary check positions → locate `should` terms, sentinel for `must`

### Phase B: UI Fixes (skrebe-web)

- B1: Version delete confirmation dialog (follow RestoreDialog pattern)
- B2: Sidebar search (controlled input, filter by title)
- B3: Import error details (show actual error message)
- B4: Unsaved changes indicator (dirty dot + beforeunload)

### Phase C: Linter Refinements (text-core + skrebe-web)

- C5: Add QC tests FIRST (glossary, preservation, pipeline)
- C2: Function word edge cases (line start, post-punctuation)
- C3: Digraph false positive reduction (confidence filter, exceptions)
- C4: TMA threshold tuning (MIN_OCCURRENCES=2)
- C1: Dialect-aware validation (cross-cutting, 7 files)

### Phase D: Glossary Management UI (skrebe-web)

- D1: GlossaryPanel component
- D2: GlossaryEntryForm dialog
- D3: Wire into editor (RightPanel, shortcuts, Header button)
- D4: Remove SAMPLE_GLOSSARY
- D5: CSV import/export

### Phase E: Accessibility (cross-cutting)

- E1: aria-labels on all icon buttons
- E2: Severity shapes (circle/triangle/square)
- E3: Live region for save status

---

## Execution Order

```
A1 → A2 → A3 → B1 → B2 → B3 → B4 → C5 → C2 → C3 → C4 → C1 → D1 → D2 → D3 → D4 → D5 → E1 → E2 → E3
```

---

## Dependencies & Risks

### Dependencies

- Phase C depends on Phase A (bugs fixed)
- Phase D depends on A3 (glossary position fix)
- C1 (dialect) is the largest single task, touching 7 files

### Risks

| Risk                                          | Mitigation                                |
| --------------------------------------------- | ----------------------------------------- |
| Dialect-aware changes break existing behavior | Write C5 tests first to lock baseline     |
| GlossaryPanel complexity creep                | Follow existing panel patterns exactly    |
| TMA threshold change causes false positives   | Test with real Kriolu text samples        |
| CSV import edge cases                         | Validate strictly, reject malformed input |

---

## Decision Rationale

**Selected Approach:** Sequential Phases (Option A)

**Alternatives Considered:**

1. Parallel A+B — Marginal speed gain, no file overlap risk, but harder to verify incrementally
2. Risk-First — Tackles uncertainty early but builds on unfixed bugs

**Key Factors:**

- Enhancement sprint, not time-pressured feature delivery
- Bug fixes provide correct foundation for all subsequent work
- Tests-first (C5 before C2-C4) prevents regressions
- Each phase is independently shippable and verifiable
