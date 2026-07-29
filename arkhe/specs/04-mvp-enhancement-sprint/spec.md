# MVP Enhancement Sprint Specification

**ID:** 04-mvp-enhancement-sprint
**Created:** 2026-02-02
**Status:** Complete

---

## Overview

Comprehensive enhancement sprint covering bug fixes, ALUPEC linter refinements, UX polish, glossary management UI, and accessibility improvements for Skrebe and Papia Studio.

---

## Requirements

### FR-001: Defensively Anchor Autofix Regexes

**Description:** All function-word autofix `search` patterns use anchored regexes to prevent unintended replacements.
**Acceptance Criteria:**

- [ ] All 5 function-word autofix patterns anchored with `^...$`
- [ ] `applyFix` on `"mininu i gatu"` returns `"mininu e gatu"`
- [ ] All existing linter tests pass

### FR-002: Fix Preservation Check Position

**Description:** Missing preservation annotations positioned at document start (sentinel) instead of end-of-text.
**Acceptance Criteria:**

- [ ] Annotations use `range: { start: 0, end: 0 }`
- [ ] IssuesPanel shows "Doc" for zero-length annotations
- [ ] Clicking annotation navigates to line 1

### FR-003: Fix Glossary Check Positions

**Description:** Glossary annotations positioned at the actual term location when possible.
**Acceptance Criteria:**

- [ ] `should` violations point at the non-preferred term's position
- [ ] `must` violations use `start: 0, end: 0`
- [ ] `avoid` violations unchanged (already correct)

### FR-004: Version Delete Confirmation

**Description:** Confirmation dialog before deleting a version snapshot.
**Acceptance Criteria:**

- [ ] Delete button opens confirmation dialog
- [ ] Dialog uses destructive styling
- [ ] Cancel/Escape closes without deleting

### FR-005: Sidebar Search

**Description:** Wire up sidebar search input to filter drafts by title.
**Acceptance Criteria:**

- [ ] Controlled input filters drafts case-insensitively
- [ ] Count badge updates with filtered count
- [ ] Clearing input restores full list

### FR-006: Import Error Details

**Description:** Show actual validation error on failed import.
**Acceptance Criteria:**

- [ ] Error message format: `"Failed to import file: {actual error}"`

### FR-007: Unsaved Changes Indicator

**Description:** Visual indicator for unsaved changes with navigation warning.
**Acceptance Criteria:**

- [ ] Dot indicator visible when text differs from last save
- [ ] `beforeunload` warns on navigation with unsaved changes
- [ ] Autosave clears dirty state

### FR-008: Dialect-Aware Validation

**Description:** Thread dialect preference from UI through to linter, focusing on consistency within a document.
**Acceptance Criteria:**

- [ ] `BundleMeta` includes `dialect_preference` field
- [ ] Linter accepts dialect option and filters rules
- [ ] TMA rule respects dialect-specific markers
- [ ] Dialect switch persists and re-runs checks

### FR-009: Function Word Edge Cases

**Description:** Fix i→e rule at line start and apostrophe rules after punctuation.
**Acceptance Criteria:**

- [ ] `"i kasa"` at text start is flagged
- [ ] `"kaza. n' kasa"` flags `n'` after period

### FR-010: Digraph False Positive Reduction

**Description:** Skip low-confidence entries and known exceptions in digraph suggestions.
**Acceptance Criteria:**

- [ ] `findDjForm('ja')` returns `null`
- [ ] Entries with confidence < 0.5 not used as suggestions

### FR-011: TMA Threshold Tuning

**Description:** Lower minimum occurrences for TMA consistency checking.
**Acceptance Criteria:**

- [ ] Document with 2 `ta` + 1 `sta` flags inconsistency
- [ ] Single-marker documents not flagged

### FR-012: QC Test Coverage

**Description:** Add tests for GlossaryCheck, PreservationCheck, and CheckPipeline.
**Acceptance Criteria:**

- [ ] Tests for all glossary policies
- [ ] Tests for all preservation pattern types
- [ ] Tests for pipeline overlap resolution

### FR-013: Glossary Panel

**Description:** Collapsible panel showing glossary entries with policy badges.
**Acceptance Criteria:**

- [ ] Follows IssuesPanel/VersionHistoryPanel structure
- [ ] Shows entries with source, targets, policy badge
- [ ] Edit/delete actions per entry

### FR-014: Glossary Entry Form

**Description:** Dialog for adding/editing glossary entries.
**Acceptance Criteria:**

- [ ] Fields: source, targets, policy, notes
- [ ] Validation: source required for must/should, one target minimum
- [ ] `Cmd+K` on selection opens with pre-filled source

### FR-015: Glossary Editor Integration

**Description:** Wire glossary panel into editor with keyboard shortcuts.
**Acceptance Criteria:**

- [ ] `Cmd+Shift+G` toggles panel
- [ ] CRUD updates bundle and triggers re-checking
- [ ] "Glossary" button in Header

### FR-016: Remove SAMPLE_GLOSSARY

**Description:** New bundles start with empty glossary.
**Acceptance Criteria:**

- [ ] `SAMPLE_GLOSSARY` constant removed
- [ ] `createBundle()` produces `glossary: []`

### FR-017: Glossary CSV Import/Export

**Description:** Import/export glossary as CSV and JSON.
**Acceptance Criteria:**

- [ ] CSV export with source, targets, policy, notes columns
- [ ] CSV import with validation and new IDs
- [ ] `.glossary.json` for lossless round-trip

### FR-018: Accessibility Improvements

**Description:** aria-labels, severity shapes, and live regions.
**Acceptance Criteria:**

- [ ] All icon-only buttons have `aria-label`
- [ ] Severity: error=circle, warning=triangle, info=square
- [ ] Save status in `aria-live="polite"` region

---

## Constraints

### Performance

- All quality checks complete within 300ms debounce window
- No new bundle size overhead beyond glossary entries

### Compatibility

- Additive changes only to DocumentBundle schema (no breaking changes)
- Existing bundles with SAMPLE_GLOSSARY still load correctly

### Dependencies

- TypeScript strict mode, vitest for tests
- Ruff for Python linting
- Obsidian Light + Linear design system
