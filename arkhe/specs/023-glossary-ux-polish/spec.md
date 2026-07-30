# Glossary & Terminology UX Polish — Specification

**ID:** 023-glossary-ux-polish
**Created:** 2026-03-12
**Status:** Complete
**Depends On:** [022-glossary-management](../022-glossary-management/spec.md) (Waves 1-5 complete)

---

## Overview

Two UX improvements to the glossary and terminology workflow in Skrebe:

1. **Inline "Add to Dictionary"** — Let users suppress ALUPEC false positives directly from annotations (hover tooltip + IssuesPanel) instead of navigating to the Word List panel.
2. **Global Glossary Scope Selection** — Add a scope toggle to `GlossaryEntryForm` so users can choose "All documents" (global) vs "This document only" (per-bundle). The `handleGlobalGlossarySave` handler exists but was never wired to any UI.

---

## Requirements

### FR-001: Inline "Add to Dictionary" from ALUPEC Annotations

**Description:** Add an "Add to Dictionary" action to ALUPEC lint annotations so users can accept flagged words without opening the Word List panel.

**Acceptance Criteria:**

- [x] Hovering an ALUPEC annotation shows "Add to dictionary" button in the tooltip (alongside existing "Apply fix")
- [x] Button only appears when `annotation.type === 'alupec' && data?.found` (a specific word was flagged)
- [x] Clicking adds the word via `UserWordService.create()`, annotation disappears automatically (useAnnotations watches `userWords`)
- [x] IssuesPanel rows for ALUPEC annotations show a book icon button (hover-visible) that triggers the same action
- [x] Toast confirms the word was added
- [x] Word List panel remains for bulk management/import/export

### FR-002: Global Glossary Default + Scope Selection

**Description:** Add a scope toggle to `GlossaryEntryForm` allowing users to save entries globally (all documents) or per-bundle (this document only). Default to global scope.

**Acceptance Criteria:**

- [x] Form shows segmented control: "All documents" (default) vs "This document only"
- [x] Save routes to `GlobalGlossaryService` or bundle glossary based on scope
- [x] Editing an existing entry pre-selects the correct scope based on `_origin`
- [x] Changing scope during edit migrates the entry (delete from old, save to new)
- [x] `.papia.json` export still includes only per-bundle entries

---

## Constraints

- `suggestionBridge.addToWordList` slot already exists in `lint-decorations.ts` (no-op default) — wire it, don't recreate
- `handleGlobalGlossarySave` already exists in `page.tsx` — route to it based on scope
- AnnotationTooltip is vanilla DOM (not React) — must use `suggestionBridge` pattern
- Auto re-lint on word list change is handled by existing `useAnnotations` dependency on `userWords`

---

## Files Modified

| File                                   | Change                                                      |
| -------------------------------------- | ----------------------------------------------------------- |
| `src/components/AnnotationTooltip.tsx` | Add "Add to dictionary" button in hover tooltip             |
| `src/app/globals.css`                  | Add `.cm-lint-tooltip-dict-btn` styles                      |
| `src/components/IssueRow.tsx`          | Add `onAddToWordList` prop and book icon button             |
| `src/components/IssuesPanel.tsx`       | Thread `onAddToWordList` to IssueRow for ALUPEC annotations |
| `src/app/editor/[id]/page.tsx`         | Wire dictionary handler + scoped glossary save              |
| `src/components/GlossaryEntryForm.tsx` | Add scope toggle, change `onSave` signature                 |

All paths relative to `packages/skrebe-web/`.
