# Suggestions Interface Specification

**ID:** 010-suggestions-interface
**Created:** 2026-02-12
**Status:** Complete

---

## Overview

Add a suggestions interface to the Skrebe translation editor that shows 2-3 alternative translation candidates per annotation, sourced from ALUPEC rules, glossary entries, and LLM-generated alternatives, with accept/reject logging to power the review flywheel.

---

## Requirements

### FR-001: Suggestion Candidate Types

**Description:** Define a structured candidate type with text, source provenance, and optional confidence
**Acceptance Criteria:**

- [ ] `SuggestionCandidate` type exported from text-core with `text`, `source`, `confidence` fields
- [ ] `SuggestionSource` type covers `'alupec' | 'glossary' | 'ai'`
- [ ] Types are importable from `@papia/text-core`

### FR-002: Static Candidate Extraction

**Description:** Extract suggestion candidates from existing check pipeline results (ALUPEC autofix and glossary alternatives)
**Acceptance Criteria:**

- [ ] ALUPEC annotations with `data.expected` produce a candidate with `source: 'alupec'`
- [ ] Glossary annotations with `data.candidates` produce candidates with `source: 'glossary'`
- [ ] Candidates are deduplicated by normalized text (case-insensitive trim)
- [ ] Higher-priority source wins on duplicate (alupec > glossary > ai)

### FR-003: LLM Suggestion Generation

**Description:** Provide on-demand AI-generated translation alternatives via a new server-side API route
**Acceptance Criteria:**

- [ ] `POST /api/suggest` accepts `{ text, context, sourceText, message, ruleId, variant }`
- [ ] Returns `{ candidates: [{ text, confidence }] }` with 2-3 alternatives
- [ ] Uses Gemini 2.0 Flash via Vercel AI SDK (same pattern as /api/translate)
- [ ] API key is server-side only (not exposed to client)
- [ ] Handles errors gracefully (returns empty candidates on failure)

### FR-004: On-Demand Fetching with Cache

**Description:** LLM suggestions are fetched only when user explicitly requests them, with caching to avoid re-fetches
**Acceptance Criteria:**

- [ ] AI suggestions are NOT fetched automatically during check runs
- [ ] User triggers fetch via "Get AI alternatives" button (in tooltip or panel)
- [ ] Once fetched, suggestions are cached by annotation ID
- [ ] Cache is cleared when annotations are recalculated (after text changes)
- [ ] Loading state is shown while fetching

### FR-005: Tooltip Candidates Display

**Description:** Extend the CodeMirror hover tooltip to show all available candidates with individual apply buttons
**Acceptance Criteria:**

- [ ] Tooltip shows existing primary suggestion + "Apply fix" (unchanged)
- [ ] Below primary fix, an "Alternatives" section lists all candidates
- [ ] Each candidate shows: source badge (ALUPEC/Glossary/AI) + text + "Apply" button
- [ ] "Get AI alternatives" button visible when AI hasn't been fetched
- [ ] Loading spinner while AI suggestions are being fetched
- [ ] Clicking "Apply" on a candidate replaces text at annotation range

### FR-006: Issues Panel Candidates Display

**Description:** Make IssueRow expandable to show candidates inline
**Acceptance Criteria:**

- [ ] Issue rows are expandable when candidates are available
- [ ] Expanded view shows candidate list with source badges and "Apply" buttons
- [ ] "Get AI suggestions" button available per row when AI not yet fetched
- [ ] Suggestion count badge visible on collapsed rows that have candidates
- [ ] Clicking "Apply" replaces text in editor and navigates to the annotation

### FR-007: Review Event Logging

**Description:** Log accept/reject events when user applies a suggestion candidate
**Acceptance Criteria:**

- [ ] Applying a candidate logs a ReviewEvent with `type: 'accepted'`
- [ ] Event data includes: `ruleId`, `original` text, `replacement` text, `source` (alupec/glossary/ai)
- [ ] Events are logged from both tooltip and issues panel applies
- [ ] Events persist in bundle.reviewLog via existing `addReviewEvent`

### FR-008: Candidate Application

**Description:** Apply any candidate text to the editor at an annotation's range
**Acceptance Criteria:**

- [ ] New `applyCandidateInEditor(view, annotation, text)` function works like existing `applyFixInEditor`
- [ ] Validates range is within document bounds
- [ ] Detects stale annotations (text has changed since check ran)
- [ ] Existing `Mod+.` shortcut continues to apply primary fix (unchanged)

---

## Constraints

### Performance

- Static candidate extraction must be synchronous (no added latency to check pipeline)
- LLM suggestion fetch should complete in <5s (Gemini 2.0 Flash typical latency)
- Tooltip rendering must not block editor interaction

### Security

- Google API key must remain server-side only (in /api/suggest route, not exposed to client)

### Compatibility

- Existing "Apply fix" button and Mod+. shortcut must continue working unchanged
- Existing annotation types and check pipeline must not be disrupted
- Bundle schema does not change (ReviewEvent.data is already flexible)

### Dependencies

- `@ai-sdk/google` + `ai` (Vercel AI SDK) — already in project
- `GOOGLE_GENERATIVE_AI_API_KEY` env var — already configured for /api/translate
