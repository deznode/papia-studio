# Wave 3 Context — Suggestions Interface

**Spec:** 010-suggestions-interface
**Wave:** 3 of 4
**Generated:** 2026-02-12
**Session:** completed

---

## Feature Summary

Add a suggestions interface to the Skrebe translation editor that shows 2-3 alternative translation candidates per annotation, sourced from ALUPEC rules, glossary entries, and LLM-generated alternatives.

**Spec path:** `arkhe/specs/010-suggestions-interface/`

---

## Architecture Overview

Bridge Pattern: `useSuggestions` hook manages candidate cache and loading state, bridged to CodeMirror's vanilla DOM tooltip via a module-level `suggestionBridge` object. IssuesPanel threads suggestion props to expandable IssueRow components. EditorPage orchestrates everything with `handleApplyCandidate` handler that applies replacements and logs ReviewEvents.

---

## Completed Wave 3 Summary

### Tasks Completed

| Task | Title                                       | Effort | Status    |
| ---- | ------------------------------------------- | ------ | --------- |
| T-08 | Make IssueRow expandable with candidates    | M      | COMPLETED |
| T-09 | Update IssuesPanel to pass suggestion props | S      | COMPLETED |
| T-10 | Wire everything in EditorPage               | M      | COMPLETED |

### Files Changed

```
MOD  packages/skrebe-web/src/components/IssueRow.tsx (+175/-62 lines, rewritten)
MOD  packages/skrebe-web/src/components/IssuesPanel.tsx (+22 lines)
MOD  packages/skrebe-web/src/app/editor/[id]/page.tsx (+51 lines)
```

### Test Status

- **Tests added:** 0 (tests deferred to Wave 4)
- **Tests passing:** 159/159 (text-core)
- **Type-check:** clean (skrebe-web + text-core)

### Commits

```
Not yet committed (awaiting wave checkpoint approval)
```

### Key Decisions

- IssueRow uses `useState` for local expansion state — no global expanded tracking needed
- Chevron click uses `e.stopPropagation()` to avoid triggering navigation
- Candidate count badge (circular pill) shown on collapsed rows when candidates > 0
- Source badge colors: alupec=destructive/15, glossary=warning/15, ai=primary/15 (Tailwind classes, matching tooltip CSS)
- `handleApplyCandidate` in EditorPage logs ReviewEvent with `type: 'accepted'` and source metadata
- `suggestionBridge.applyCandidate` wired via useEffect in EditorPage to call handleApplyCandidate
- All new IssuesPanel props are optional — backward compatible

---

## Next Wave: Wave 4

### Tasks

| Task | Title                                                | Effort | Dependencies Met? |
| ---- | ---------------------------------------------------- | ------ | ----------------- |
| T-11 | Unit tests for suggestion utilities and hook         | M      | Yes (T-05)        |
| T-12 | Unit tests for /api/suggest route and suggestService | M      | Yes (T-02, T-03)  |

### Files to Create/Modify

```
NEW  packages/skrebe-web/src/hooks/__tests__/useSuggestions.test.ts
NEW  packages/skrebe-web/src/services/__tests__/suggestService.test.ts
```

### Prerequisites

- Wave 3 panel + integration must be complete

---

## Git State

- **Branch:** `main`
- **Diff stat:** 549 insertions, 44 deletions (across Wave 1 + Wave 2 + Wave 3 combined, uncommitted)

---

## Resume Instructions

To continue from Wave 4:

```bash
/develop @arkhe/specs/010-suggestions-interface/
```

The skill will auto-detect this context file and offer to continue from Wave 4.

---

## Session Metadata

- **Waves completed:** 3 of 4
- **Total tasks completed:** 10 of 12
- **Tasks deferred:** 2
- **Elapsed waves:** 3
- **Remaining waves:** 4
