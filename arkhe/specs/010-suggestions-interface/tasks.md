# Suggestions Interface Tasks

**Spec:** 010-suggestions-interface
**Total Tasks:** 12
**Estimated Effort:** ~22-30 hours

---

## Wave 1 (Foundation - No Dependencies)

### T-01: Add SuggestionCandidate types to text-core

**Type**: feature
**Priority**: P0 (critical)
**Effort**: S (1-2h)
**Status**: COMPLETED
**Dependencies**: none
**Wave**: 1
**Files**: `packages/text-core/src/annotations.ts`, `packages/text-core/src/index.ts`

#### Description

Add `SuggestionSource` type and `SuggestionCandidate` interface to the annotations module. Export from package index.

#### Acceptance Criteria

- [x] `SuggestionSource` type: `'alupec' | 'glossary' | 'ai'`
- [x] `SuggestionCandidate` interface with `text`, `source`, optional `confidence`
- [x] Types exported from `@papia/text-core`
- [x] `pnpm build:core` succeeds
- [x] Existing tests pass (`pnpm test:core`)

#### Technical Notes

Add types at the end of `annotations.ts` after the `Annotation` interface. Keep them simple — no runtime logic.

---

### T-02: Create /api/suggest route

**Type**: feature
**Priority**: P0 (critical)
**Effort**: M (2-4h)
**Status**: COMPLETED
**Dependencies**: none
**Wave**: 1
**Files**: `packages/skrebe-web/src/app/api/suggest/route.ts`

#### Description

Create a new Next.js API route that generates 2-3 alternative translation suggestions using Google Gemini. Follow the same pattern as the existing `/api/translate/route.ts`.

#### Acceptance Criteria

- [x] POST handler accepts `{ text, context, sourceText, message, ruleId, variant }`
- [x] Returns `{ candidates: [{ text, confidence }] }` with 2-3 alternatives
- [x] Uses `generateText` from `ai` SDK with `google("gemini-2.0-flash")`
- [x] API key is server-side only (process.env.GOOGLE_GENERATIVE_AI_API_KEY)
- [x] Returns `{ error }` with appropriate status on failure
- [x] Returns empty candidates array if LLM response cannot be parsed as JSON

#### Technical Notes

System prompt should include: dialect variant, rule violation context, flagged text, surrounding context, and source text. Ask for JSON output. Use temperature 0.5 for diversity. Parse with try/catch — if JSON parsing fails, return empty array.

---

### T-03: Create suggestService client wrapper

**Type**: feature
**Priority**: P1 (high)
**Effort**: S (1-2h)
**Status**: COMPLETED
**Dependencies**: none
**Wave**: 1
**Files**: `packages/skrebe-web/src/services/suggestService.ts`

#### Description

Create a client-side service function that calls `/api/suggest` and maps the response to `SuggestionCandidate[]`.

#### Acceptance Criteria

- [x] `fetchAISuggestions(request)` function exported
- [x] Maps response candidates to `SuggestionCandidate` with `source: 'ai'`
- [x] Returns empty array on network/parse errors (no throws)
- [x] TypeScript types for request/response

#### Technical Notes

Follow the pattern of `translationService.ts`. Simple fetch + JSON parse + error handling.

---

### T-04: Add suggestionBridge and applyCandidateInEditor

**Type**: feature
**Priority**: P0 (critical)
**Effort**: S (1-2h)
**Status**: COMPLETED
**Dependencies**: none
**Wave**: 1
**Files**: `packages/skrebe-web/src/lib/editor/lint-decorations.ts`

#### Description

Add a module-level `suggestionBridge` object that allows vanilla DOM tooltips to call into React-managed suggestion state. Also add `applyCandidateInEditor()` function that applies arbitrary replacement text (not just `data.expected`).

#### Acceptance Criteria

- [x] `suggestionBridge` exported with methods: `getCandidates`, `requestAISuggestions`, `isLoading`, `hasFetchedAI`, `applyCandidate`
- [x] `applyCandidateInEditor(view, annotation, replacementText)` works like `applyFixInEditor` but accepts any text
- [x] Range validation and staleness detection (same as existing `applyFixInEditor`)
- [x] Existing `applyFixInEditor`, `lintKeymap`, and Mod+. behavior unchanged

#### Technical Notes

The bridge methods are no-ops by default. The `useSuggestions` hook will overwrite them via `useEffect` on every state change. This is the key pattern that connects React to CodeMirror vanilla DOM.

---

## Wave 2 (Hook + Tooltip - Depends on Wave 1)

### T-05: Create useSuggestions hook

**Type**: feature
**Priority**: P0 (critical)
**Effort**: L (4-8h)
**Status**: COMPLETED
**Dependencies**: [T-01, T-03, T-04]
**Wave**: 2
**Files**: `packages/skrebe-web/src/hooks/useSuggestions.ts`

#### Description

Create the central hook that manages suggestion state: extracts static candidates from annotation data, manages AI suggestion cache, handles loading states, and updates the `suggestionBridge` module-level object.

#### Acceptance Criteria

- [x] `extractStaticCandidates(annotation)` produces candidates from `data.expected` (source: alupec/glossary) and `data.candidates`
- [x] AI cache (`Map<string, SuggestionCandidate[]>`) keyed by annotation ID
- [x] `getCandidates(annotationId)` returns deduplicated merge of static + cached AI
- [x] `requestAISuggestions(annotationId)` fetches from API, caches result, handles loading
- [x] `isLoading(annotationId)` and `hasFetchedAI(annotationId)` state queries
- [x] Cache clears when annotations array reference changes (text was edited)
- [x] `suggestionBridge` methods updated in `useEffect` on every state change
- [x] Deduplication: normalize by `text.toLowerCase().trim()`, priority alupec(3) > glossary(2) > ai(1)

#### Technical Notes

The hook takes `{ annotations, sourceText, targetText, variant }`. Context extraction for LLM: slice ~100 chars before/after the annotation range from targetText. Use `useRef` for the AI cache to avoid triggering re-renders on cache updates — expose getCandidates as a stable callback. Clear cache when annotations identity changes (meaning checks re-ran after text edit).

---

### T-06: Extend createTooltipDOM with candidates section

**Type**: feature
**Priority**: P0 (critical)
**Effort**: L (4-8h)
**Status**: COMPLETED
**Dependencies**: [T-01, T-04]
**Wave**: 2
**Files**: `packages/skrebe-web/src/components/AnnotationTooltip.tsx`

#### Description

Extend the CodeMirror tooltip to show all available candidates below the existing suggestion, with source badges and individual "Apply" buttons. Add a "Get AI alternatives" button for on-demand LLM fetch.

#### Acceptance Criteria

- [x] "Alternatives" section appears below existing suggestion when candidates exist
- [x] Each candidate row: source badge (ALUPEC/Glossary/AI) + text in monospace + "Apply" button
- [x] "Get AI alternatives" button visible when `!suggestionBridge.hasFetchedAI(id)`
- [x] Loading state (button disabled + spinner text) while AI is fetching
- [x] On AI fetch completion, candidate rows appended to DOM (if tooltip still connected)
- [x] On "Apply" click: calls `suggestionBridge.applyCandidate(annotation, candidate.text)`
- [x] Existing "Apply fix" button and primary suggestion display unchanged
- [x] Both `createTooltipDOM` (vanilla DOM) and `AnnotationTooltip` (React) updated

#### Technical Notes

The tooltip reads from `suggestionBridge` at creation time. For "Get AI alternatives": call `suggestionBridge.requestAISuggestions(id)` which returns a Promise. When resolved, check if the tooltip container is still in the DOM (`container.isConnected`), then append AI candidate rows. Source badge colors: alupec=destructive, glossary=warning, ai=primary.

---

### T-07: Add candidate list CSS

**Type**: task
**Priority**: P1 (high)
**Effort**: S (1-2h)
**Status**: COMPLETED
**Dependencies**: none
**Wave**: 2
**Files**: `packages/skrebe-web/src/app/globals.css`

#### Description

Add CSS styles for the tooltip candidates section, source badges, apply buttons, and the "Get AI alternatives" button.

#### Acceptance Criteria

- [x] `.cm-lint-tooltip-candidates` section with top border separator
- [x] `.cm-lint-tooltip-candidate-row` flex layout
- [x] `.cm-lint-tooltip-candidate-badge-{alupec,glossary,ai}` with semantic colors
- [x] `.cm-lint-tooltip-candidate-apply` button with hover state
- [x] `.cm-lint-tooltip-ai-btn` full-width centered button
- [x] Styles follow existing design system tokens (oklch colors, --border, --radius)
- [x] Works in both light and dark mode

#### Technical Notes

Follow the existing tooltip CSS patterns (lines 202-342 in globals.css). Use oklch colors from design tokens. Badge colors: alupec = `var(--destructive)`, glossary = `var(--warning)`, ai = `var(--primary)`.

---

## Wave 3 (Panel + Integration - Depends on Wave 2)

### T-08: Make IssueRow expandable with candidates

**Type**: feature
**Priority**: P1 (high)
**Effort**: M (2-4h)
**Status**: COMPLETED
**Dependencies**: [T-05, T-07]
**Wave**: 3
**Files**: `packages/skrebe-web/src/components/IssueRow.tsx`

#### Description

Make each IssueRow expandable to show suggestion candidates inline. Add candidate count badge and expand/collapse chevron.

#### Acceptance Criteria

- [x] New props: `candidates`, `isLoadingAI`, `hasFetchedAI`, `onRequestAI`, `onApplyCandidate`
- [x] Chevron icon toggles expansion (only shown when candidates exist or AI available)
- [x] Expanded section shows candidate list: source badge + text + "Apply" button
- [x] "Get AI suggestions" button when AI not yet fetched
- [x] Loading spinner when fetching
- [x] Suggestion count badge on collapsed row (when candidates > 0)
- [x] Click message area to navigate (unchanged); click chevron to expand/collapse

#### Technical Notes

Use `useState` for expansion. Variable row height when expanded (remove fixed h-10). Source badge follows same color scheme as tooltip. "Apply" button triggers `onApplyCandidate(candidate)` callback.

---

### T-09: Update IssuesPanel to pass suggestion props

**Type**: task
**Priority**: P1 (high)
**Effort**: S (1-2h)
**Status**: COMPLETED
**Dependencies**: [T-08]
**Wave**: 3
**Files**: `packages/skrebe-web/src/components/IssuesPanel.tsx`

#### Description

Add suggestion-related props to IssuesPanel and pass them through to each IssueRow.

#### Acceptance Criteria

- [x] New props: `getCandidates`, `isLoadingAI`, `hasFetchedAI`, `onRequestAISuggestions`, `onApplyCandidate`
- [x] Props are optional (backward compatible — panel works without suggestions)
- [x] Each IssueRow receives its computed candidates via `getCandidates(annotation.id)`

#### Technical Notes

Simple prop threading. All new props are optional to maintain backward compatibility.

---

### T-10: Wire everything in EditorPage

**Type**: feature
**Priority**: P0 (critical)
**Effort**: M (2-4h)
**Status**: COMPLETED
**Dependencies**: [T-05, T-09]
**Wave**: 3
**Files**: `packages/skrebe-web/src/app/editor/[id]/page.tsx`

#### Description

Integrate the useSuggestions hook, create handleApplyCandidate handler with ReviewEvent logging, and pass all suggestion props to IssuesPanel.

#### Acceptance Criteria

- [x] `useSuggestions` hook called with annotations, sourceText, targetText, variant
- [x] `handleApplyCandidate(annotation, candidate)` calls `applyCandidateInEditor` + logs ReviewEvent
- [x] ReviewEvent logged with `type: 'accepted'`, data: `{ ruleId, original, replacement, source }`
- [x] Suggestion props passed to IssuesPanel
- [x] `suggestionBridge.applyCandidate` wired to call `handleApplyCandidate` (for tooltip applies)
- [x] Existing editor behavior (save, navigate, panels) unchanged

#### Technical Notes

The `handleApplyCandidate` handler needs access to `targetEditorRef` for the CodeMirror view. The `suggestionBridge.applyCandidate` needs to be wired in a `useEffect` that also has access to the view ref — this can be done inside the `useSuggestions` hook or in the EditorPage itself.

---

## Wave 4 (Testing - Depends on Wave 3)

### T-11: Unit tests for suggestion utilities and hook

**Type**: test
**Priority**: P2 (medium)
**Effort**: M (2-4h)
**Status**: COMPLETED
**Dependencies**: [T-05]
**Wave**: 4
**Files**: `packages/skrebe-web/src/hooks/useSuggestions.test.ts`

#### Description

Write unit tests for `extractStaticCandidates`, `deduplicateCandidates`, and the `useSuggestions` hook logic.

#### Acceptance Criteria

- [x] `extractStaticCandidates` tests: ALUPEC annotation → alupec candidate, glossary annotation → glossary candidates, annotation without data → empty
- [x] `deduplicateCandidates` tests: duplicate text with different sources → keeps highest priority, case normalization, empty input
- [x] `useSuggestions` integration: getCandidates returns merged static + cached AI, cache clears on annotation change
- [x] All tests pass with `pnpm test:web`

#### Technical Notes

Export `extractStaticCandidates` and `deduplicateCandidates` as named exports from the hook file (or a separate utils file) for testability. Use Vitest (already configured in the project).

---

### T-12: Unit tests for /api/suggest route and suggestService

**Type**: test
**Priority**: P2 (medium)
**Effort**: M (2-4h)
**Status**: COMPLETED
**Dependencies**: [T-02, T-03]
**Wave**: 4
**Files**: `packages/skrebe-web/src/services/suggestService.test.ts`, `packages/skrebe-web/src/app/api/suggest/route.test.ts`

#### Description

Write unit tests for the suggest service client and API route edge cases.

#### Acceptance Criteria

- [x] suggestService: maps valid response to SuggestionCandidate[], returns empty on error, returns empty on malformed JSON
- [x] API route: validates required fields (returns 400 on missing), handles missing API key (500), handles LLM failure gracefully
- [x] Tests cover public API surface of both modules
- [x] All tests pass with `pnpm test:web`

#### Technical Notes

Mock `fetch` for suggestService tests. For API route tests, can test the handler directly or use `next/test-utils` if available.

---

## Dependency Diagram

```mermaid
graph TD
    subgraph Wave1[Wave 1 - Foundation]
        T-01[T-01: Types in text-core]
        T-02[T-02: /api/suggest route]
        T-03[T-03: suggestService]
        T-04[T-04: suggestionBridge]
    end

    subgraph Wave2[Wave 2 - Hook + Tooltip]
        T-05[T-05: useSuggestions hook]
        T-06[T-06: Tooltip candidates]
        T-07[T-07: Candidate CSS]
    end

    subgraph Wave3[Wave 3 - Panel + Integration]
        T-08[T-08: Expandable IssueRow]
        T-09[T-09: IssuesPanel props]
        T-10[T-10: EditorPage wiring]
    end

    subgraph Wave4[Wave 4 - Testing]
        T-11[T-11: Hook + util tests]
        T-12[T-12: API + service tests]
    end

    T-01 --> T-05
    T-03 --> T-05
    T-04 --> T-05
    T-01 --> T-06
    T-04 --> T-06
    T-05 --> T-08
    T-07 --> T-08
    T-08 --> T-09
    T-05 --> T-10
    T-09 --> T-10
    T-05 --> T-11
    T-02 --> T-12
    T-03 --> T-12
```

---

## Summary

| Wave      | Tasks                  | Effort             | Dependencies |
| --------- | ---------------------- | ------------------ | ------------ |
| 1         | T-01, T-02, T-03, T-04 | S, M, S, S (~6-8h) | none         |
| 2         | T-05, T-06, T-07       | L, L, S (~9-14h)   | Wave 1       |
| 3         | T-08, T-09, T-10       | M, S, M (~5-8h)    | Wave 2       |
| 4         | T-11, T-12             | M, M (~4-8h)       | Wave 3       |
| **Total** | **12 tasks**           | **~22-30h**        |              |
