# Wave 1 Context — Suggestions Interface

**Spec:** 010-suggestions-interface
**Wave:** 1 of 4
**Generated:** 2026-02-12
**Session:** completed

---

## Feature Summary

Add a suggestions interface to the Skrebe translation editor that shows 2-3 alternative translation candidates per annotation, sourced from ALUPEC rules, glossary entries, and LLM-generated alternatives.

**Spec path:** `arkhe/specs/010-suggestions-interface/`

---

## Architecture Overview

Bridge Pattern: `useSuggestions` hook manages candidate cache and loading state, bridged to CodeMirror's vanilla DOM tooltip via a module-level `suggestionBridge` object. Static candidates extracted synchronously; LLM candidates fetched on-demand via `/api/suggest`.

---

## Completed Wave 1 Summary

### Tasks Completed

| Task | Title                                           | Effort | Status    |
| ---- | ----------------------------------------------- | ------ | --------- |
| T-01 | Add SuggestionCandidate types to text-core      | S      | COMPLETED |
| T-02 | Create /api/suggest route                       | M      | COMPLETED |
| T-03 | Create suggestService client wrapper            | S      | COMPLETED |
| T-04 | Add suggestionBridge and applyCandidateInEditor | S      | COMPLETED |

### Files Changed

```
NEW  packages/skrebe-web/src/app/api/suggest/route.ts
NEW  packages/skrebe-web/src/services/suggestService.ts
MOD  packages/skrebe-web/src/lib/editor/lint-decorations.ts (+52 lines)
MOD  packages/text-core/src/annotations.ts (+19 lines)
MOD  packages/text-core/src/index.ts (+2 lines)
```

### Test Status

- **Tests added:** 0 (tests deferred to Wave 4)
- **Tests passing:** 159/159 (text-core)
- **Coverage:** N/A

### Commits

```
Not yet committed (awaiting wave checkpoint approval)
```

### Key Decisions

- Followed existing translate route pattern for /api/suggest (generateText + google gemini-2.0-flash)
- suggestionBridge uses no-op defaults that the React hook will overwrite via useEffect
- applyCandidateInEditor mirrors applyFixInEditor's validation logic (bounds check + staleness detection)

### Notes

- Type-check passes for both text-core and skrebe-web
- No breaking changes to existing exports or behavior

---

## Next Wave: Wave 2

### Tasks

| Task | Title                                           | Effort | Dependencies Met?      |
| ---- | ----------------------------------------------- | ------ | ---------------------- |
| T-05 | Create useSuggestions hook                      | L      | Yes (T-01, T-03, T-04) |
| T-06 | Extend createTooltipDOM with candidates section | L      | Yes (T-01, T-04)       |
| T-07 | Add candidate list CSS                          | S      | Yes (no deps)          |

### Files to Modify

```
NEW  packages/skrebe-web/src/hooks/useSuggestions.ts
MOD  packages/skrebe-web/src/components/AnnotationTooltip.tsx
MOD  packages/skrebe-web/src/app/globals.css
```

### Prerequisites

- Wave 1 types, service, and bridge must be built and importable

---

## Git State

- **Branch:** `main`
- **Diff stat:** 73 insertions, 1 deletion, 5 files changed (3 modified, 2 new)

---

## Resume Instructions

To continue from Wave 2:

```bash
/develop @arkhe/specs/010-suggestions-interface/
```

The skill will auto-detect this context file and offer to continue from Wave 2.

---

## Session Metadata

- **Waves completed:** 1 of 4
- **Total tasks completed:** 4 of 12
- **Tasks deferred:** 8
- **Elapsed waves:** 1
- **Remaining waves:** 2-4
