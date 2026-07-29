# Suggestions Interface Component Reuse Matrix

**Spec:** 010-suggestions-interface
**Analysis Date:** 2026-02-12

---

## Summary

| Decision | Count | Components                                                                                      |
| -------- | ----- | ----------------------------------------------------------------------------------------------- |
| REUSE    | 4     | AnnotationData.candidates, GlossaryCheck candidates, Translation service pattern, Vercel AI SDK |
| ENHANCE  | 4     | AnnotationTooltip, applyFixInEditor, IssueRow/IssuesPanel, useAnnotations                       |
| CREATE   | 3     | /api/suggest route, useSuggestions hook, suggestService                                         |

---

## REUSE - Use Existing As-Is

### AnnotationData.candidates field

**Location:** `packages/text-core/src/annotations.ts:44-45`
**Current Purpose:** Stores alternative suggestions beyond the primary autofix
**Why Reuse:** Field already exists with the right semantics; just needs to be populated consistently and consumed by UI

### GlossaryCheck candidate population

**Location:** `packages/text-core/src/qc/glossary.ts:169,197`
**Current Purpose:** Populates `candidates: entry.targets.slice(1)` for glossary violations
**Why Reuse:** Already generates the right data; UI just needs to display it

### Translation service pattern

**Location:** `packages/skrebe-web/src/services/translationService.ts`
**Current Purpose:** Client-side wrapper for the /api/translate route
**Why Reuse:** Follow the same fetch + JSON pattern for the new /api/suggest route

### Vercel AI SDK + Gemini integration

**Location:** `packages/skrebe-web/src/app/api/translate/route.ts`
**Current Purpose:** Server-side translation via generateText() with google("gemini-2.0-flash")
**Why Reuse:** Same SDK, model, and pattern for suggestion generation

---

## ENHANCE - Extend Existing

### AnnotationTooltip + createTooltipDOM

**Location:** `packages/skrebe-web/src/components/AnnotationTooltip.tsx`
**Current Purpose:** Shows single suggestion + "Apply fix" button in hover tooltip
**Enhancement Needed:** Display multiple candidates with source labels and individual apply buttons
**Why Enhance:** Tooltip structure and styling already exist; adding candidates section is additive

### applyFixInEditor

**Location:** `packages/skrebe-web/src/lib/editor/lint-decorations.ts:109-142`
**Current Purpose:** Applies the primary suggestion (data.expected) to the editor
**Enhancement Needed:** Generalize to accept arbitrary candidate text, not just data.expected
**Why Enhance:** Same validation and dispatch logic; only the replacement text source changes

### IssueRow / IssuesPanel

**Location:** `packages/skrebe-web/src/components/IssuesPanel.tsx`, `IssueRow.tsx`
**Current Purpose:** Lists quality issues with severity filters and click-to-navigate
**Enhancement Needed:** Make rows expandable to show candidate list with apply buttons
**Why Enhance:** Panel layout, filtering, and navigation all stay the same

### useAnnotations hook

**Location:** `packages/skrebe-web/src/hooks/useAnnotations.ts`
**Current Purpose:** Runs quality checks pipeline and returns annotations
**Enhancement Needed:** Suggestion state layered on top via separate useSuggestions hook
**Why Enhance:** Keep checks fast and synchronous; suggestions are a separate concern

---

## CREATE - Build New

### /api/suggest route

**Why New:** No existing endpoint for context-aware alternative generation
**Similar Components Considered:**

- `/api/translate` - Generates full translations, not per-span alternatives
  **Proposed Design:** POST route accepting span + context, returns 2-3 ALUPEC-compliant candidates via Gemini

### useSuggestions hook

**Why New:** Need to manage AI suggestion cache, loading states, and bridge between React and CodeMirror vanilla DOM
**Similar Components Considered:**

- `useAnnotations` - Manages check results, but suggestions have different lifecycle (on-demand vs eager)
  **Proposed Design:** Hook with cache Map, loading Set, and module-level bridge object for tooltip access

### suggestService

**Why New:** Client-side wrapper for the new /api/suggest route
**Similar Components Considered:**

- `translationService.ts` - Similar pattern, but different payload and response shape
  **Proposed Design:** Single async function following translationService pattern

---

## Integration Points

| Existing Component    | Integration Type | Notes                                         |
| --------------------- | ---------------- | --------------------------------------------- |
| `AnnotationTooltip`   | Extended by      | useSuggestions provides candidates via bridge |
| `applyFixInEditor`    | Extended by      | New applyCandidateInEditor wraps same logic   |
| `IssuesPanel`         | Calls            | useSuggestions for candidate data             |
| `EditorPage`          | Orchestrates     | Wires hook, handler, and passes props         |
| `lint-decorations.ts` | Hosts            | suggestionBridge module-level object          |
| `ReviewEvent`         | Called by        | handleApplyCandidate logs accept events       |
