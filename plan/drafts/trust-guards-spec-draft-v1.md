# Phase 1: Trust Guards

## Overview

Add quality enforcement to the Skrebe translation editor through lint-driven highlights and annotations. This enables translators to catch orthography errors, maintain terminology consistency, and verify that critical content (numbers, URLs) is preserved during translation.

## Goal

Provide real-time quality feedback within the editor so translators can identify and fix issues before finalizing translations, improving Cape Verdean Kriolu (ALUPEC) consistency and reducing human review burden.

## User Stories

### ALUPEC Linting
- As a translator, I can see orthography violations highlighted inline so I know which words need correction
- As a translator, I can hover over a highlighted error to see the specific rule violated and suggested fix
- As a translator, I can apply a suggested fix with one click so corrections are fast

### Glossary Enforcement
- As a translator, I am warned when I use an inconsistent translation for a glossary term so terminology stays consistent
- As a translator, I can see the preferred translation for a term when my usage differs from the glossary
- As a translator, I am blocked (error) when I use a forbidden term that must be translated a specific way

### Preservation Checks
- As a translator, I am alerted when numbers from the source text are missing in my translation
- As a translator, I am alerted when URLs or email addresses from the source are not preserved
- As a translator, I can see which specific tokens are missing so I can add them

### Annotation Display
- As a translator, I can see all issues in a sidebar list so I can quickly scan the document quality
- As a translator, I can click an issue in the sidebar to navigate to its location in the editor
- As a translator, I can filter issues by type (errors, warnings, info) to focus on critical problems first

## Acceptance Criteria

| ID | Criterion | Verification |
|----|-----------|--------------|
| F6 | View highlights | ALUPEC violations and preservation issues are visually highlighted in the target editor pane |
| F7 | View issues list | Sidebar displays all annotations with descriptions, organized by severity |
| F8 | Apply suggestion | Clicking a suggestion updates the text and clears the highlight |
| N1 | Editor responsiveness | Input latency remains under 100ms with checks running |
| N5 | Offline capability | All checks execute locally without network requests |

## Constraints

- All quality checks must run entirely client-side (no API calls)
- Checks must not block typing or introduce perceptible lag
- Highlights must not obscure or interfere with text editing
- ALUPEC rules are based on established orthography standards (not invented)

## Assumptions

- Translators are working with English source text and Kriolu (ALUPEC) target text
- The editor already supports split-view (source left, target right)
- A glossary data structure will be provided (schema defined)
- Initial ALUPEC rule set will cover 30-50 high-impact rules

## Scope

### In Scope
- Inline text highlighting (error, warning, info severity levels)
- Hover tooltips showing issue details and suggestions
- Issues sidebar panel with filtering and navigation
- One-click autofix for supported rules
- ALUPEC orthography rules (forbidden characters, digraphs, common calques)
- Glossary enforcement (must/should/avoid policies)
- Preservation checks (numbers, URLs, emails, handles)

### Out of Scope
- Machine learning or AI-based suggestions
- Translation memory integration
- Multi-user collaboration features
- Custom rule authoring UI
- Dialect-specific rule variations (Brava dialect only for MVP)

## Priority Levels

| Level | Meaning | Visual Treatment |
|-------|---------|------------------|
| Error | Blocks approval, must fix | Red wavy underline |
| Warning | Should review, may fix | Amber wavy underline |
| Info | Suggestion only | Blue dotted underline |
