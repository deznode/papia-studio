# Suggestions Interface Implementation Plan

**Spec:** 010-suggestions-interface
**Created:** 2026-02-12
**Architecture:** Bridge Pattern (useSuggestions hook + module-level suggestionBridge)

---

## Overview

Add a suggestions interface showing 2-3 alternative translation candidates per annotation. Uses a React hook (`useSuggestions`) that manages candidate cache and loading state, bridged to CodeMirror's vanilla DOM tooltip via a module-level object (`suggestionBridge`). Static candidates (ALUPEC/glossary) are extracted synchronously; LLM candidates are fetched on-demand via `/api/suggest`.

---

## Technical Architecture

### Component Structure

```
EditorPage (React)
 ├── useSuggestions(annotations, sourceText, targetText, variant)
 │     ├── extractStaticCandidates(annotation) → ALUPEC/glossary candidates
 │     ├── aiCache: Map<annotationId, SuggestionCandidate[]>
 │     ├── requestAISuggestions(id) → POST /api/suggest → cache result
 │     ├── getCandidates(id) → deduplicated merge of static + cached AI
 │     └── useEffect → updates suggestionBridge methods
 │
 ├── IssuesPanel → IssueRow (expandable, receives candidates via props)
 │
 └── CodeMirror tooltip → reads from suggestionBridge at render time
       └── createTooltipDOM → candidates section + "Get AI alternatives" button
```

### Data Flow

1. **Check pipeline runs** → produces `Annotation[]` with `data.expected` and `data.candidates`
2. **useSuggestions hook** extracts static candidates from annotation data
3. **User hovers annotation** → tooltip renders static candidates immediately
4. **User clicks "Get AI alternatives"** → fetch `/api/suggest` → cache response → append to tooltip DOM
5. **User clicks "Apply"** → `applyCandidateInEditor()` → dispatch editor change → log ReviewEvent

### Key Files

| File                                                       | Purpose                                      | Action  |
| ---------------------------------------------------------- | -------------------------------------------- | ------- |
| `packages/text-core/src/annotations.ts`                    | SuggestionCandidate + SuggestionSource types | ENHANCE |
| `packages/text-core/src/index.ts`                          | Export new types                             | ENHANCE |
| `packages/skrebe-web/src/app/api/suggest/route.ts`         | LLM suggestion API route                     | CREATE  |
| `packages/skrebe-web/src/services/suggestService.ts`       | Client wrapper for /api/suggest              | CREATE  |
| `packages/skrebe-web/src/hooks/useSuggestions.ts`          | Suggestion cache + bridge hook               | CREATE  |
| `packages/skrebe-web/src/lib/editor/lint-decorations.ts`   | suggestionBridge + applyCandidateInEditor    | ENHANCE |
| `packages/skrebe-web/src/components/AnnotationTooltip.tsx` | Candidates section in tooltip                | ENHANCE |
| `packages/skrebe-web/src/components/IssueRow.tsx`          | Expandable rows with candidates              | ENHANCE |
| `packages/skrebe-web/src/components/IssuesPanel.tsx`       | Pass suggestion props to rows                | ENHANCE |
| `packages/skrebe-web/src/app/editor/[id]/page.tsx`         | Wire hook, handler, pass props               | ENHANCE |
| `packages/skrebe-web/src/app/globals.css`                  | Candidate list CSS                           | ENHANCE |

---

## Implementation Phases

### Wave 1: Foundation (types + API + bridge)

- Add SuggestionCandidate/SuggestionSource types to text-core
- Create /api/suggest route
- Create suggestService client wrapper
- Add suggestionBridge + applyCandidateInEditor to lint-decorations

### Wave 2: Hook + Tooltip (core UI)

- Create useSuggestions hook
- Extend createTooltipDOM with candidates section
- Add candidate list CSS

### Wave 3: Panel + Integration (complete feature)

- Make IssueRow expandable with candidates
- Update IssuesPanel to pass suggestion props
- Wire everything in EditorPage
- Add ReviewEvent logging

---

## Dependencies & Risks

### Dependencies

- `@ai-sdk/google` + `ai` — already installed
- `GOOGLE_GENERATIVE_AI_API_KEY` — already configured

### Risks

| Risk                              | Mitigation                                                  |
| --------------------------------- | ----------------------------------------------------------- |
| LLM returns invalid JSON          | Parse with try/catch, return empty candidates on failure    |
| Tooltip DOM update after close    | Check if tooltip is still connected to DOM before appending |
| Stale annotation ranges           | Reuse existing staleness detection from applyFixInEditor    |
| API cost from excessive LLM calls | On-demand only (user clicks), cache by annotation ID        |

---

## Design Assets

**Source:** None (skip Stitch workflow)
**Status:** Implementing directly using existing design system tokens

---

## Decision Rationale

**Selected Approach:** Bridge Pattern

**Key Factors:**

- Module-level bridge avoids needing external state library (Redux, Zustand)
- On-demand LLM fetch controls API costs while providing immediate value from static candidates
- Additive to existing tooltip/panel — no breaking changes to existing "Apply fix" behavior
- Candidate deduplication (normalize text, priority by source) keeps the UI clean
