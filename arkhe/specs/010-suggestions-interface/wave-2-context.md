# Wave 2 Context — Suggestions Interface

**Spec:** 010-suggestions-interface
**Wave:** 2 of 4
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

## Completed Wave 2 Summary

### Tasks Completed

| Task | Title                                           | Effort | Status    |
| ---- | ----------------------------------------------- | ------ | --------- |
| T-05 | Create useSuggestions hook                      | L      | COMPLETED |
| T-06 | Extend createTooltipDOM with candidates section | L      | COMPLETED |
| T-07 | Add candidate list CSS                          | S      | COMPLETED |

### Files Changed

```
NEW  packages/skrebe-web/src/hooks/useSuggestions.ts
MOD  packages/skrebe-web/src/components/AnnotationTooltip.tsx (+126 lines)
MOD  packages/skrebe-web/src/app/globals.css (+116 lines)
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

- `extractStaticCandidates` and `deduplicateCandidates` exported as named functions for Wave 4 testability
- AI cache uses `useRef<Map>` to avoid re-renders on cache writes; loading uses `useState<Set>` for reactivity
- Cache clears on annotations reference identity change (checks re-ran after edit)
- Tooltip `appendCandidatesSection` is self-replacing: removes old section and re-appends after AI fetch completes
- Source badge colors follow spec: alupec=destructive, glossary=warning, ai=primary with oklch alpha backgrounds

### Notes

- React `AnnotationTooltip` component left as-is (no candidates section) since it's not used by CodeMirror tooltips — only `createTooltipDOM` renders in the editor
- The hook updates `suggestionBridge` via useEffect, connecting React state to vanilla DOM

---

## Next Wave: Wave 3

### Tasks

| Task | Title                                       | Effort | Dependencies Met? |
| ---- | ------------------------------------------- | ------ | ----------------- |
| T-08 | Make IssueRow expandable with candidates    | M      | Yes (T-05, T-07)  |
| T-09 | Update IssuesPanel to pass suggestion props | S      | Yes (T-08)        |
| T-10 | Wire everything in EditorPage               | M      | Yes (T-05, T-09)  |

### Files to Modify

```
MOD  packages/skrebe-web/src/components/IssueRow.tsx
MOD  packages/skrebe-web/src/components/IssuesPanel.tsx
MOD  packages/skrebe-web/src/app/editor/[id]/page.tsx
```

### Prerequisites

- Wave 2 hook, tooltip, and CSS must be built and importable

---

## Git State

- **Branch:** `main`
- **Diff stat:** 312 insertions, 3 deletions (across Wave 1 + Wave 2 combined, uncommitted)

---

## Resume Instructions

To continue from Wave 3:

```bash
/develop @arkhe/specs/010-suggestions-interface/
```

The skill will auto-detect this context file and offer to continue from Wave 3.

---

## Session Metadata

- **Waves completed:** 2 of 4
- **Total tasks completed:** 7 of 12
- **Tasks deferred:** 5
- **Elapsed waves:** 2
- **Remaining waves:** 3-4
