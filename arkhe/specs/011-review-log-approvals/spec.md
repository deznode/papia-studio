# Review Log UI + Segment-Level Approvals Specification

**ID:** 011-review-log-approvals
**Created:** 2026-02-15
**Status:** Complete

---

## Overview

Complete Skrebe Phase 2 by adding a Review Log panel (the fourth permanent primitive's UI surface) and paragraph-level segment approvals with visual status indicators in the editor.

---

## Requirements

### FR-001: Review Log Panel

**Description:** A right-side panel displaying a chronological timeline of all review events in the current document bundle.
**Acceptance Criteria:**

- [ ] Panel follows existing panel pattern (aside, w-80 expanded, w-0 collapsed)
- [ ] Header shows "Review Log" title + event count badge + close button
- [ ] Scrollable list of events sorted newest-first
- [ ] Each event row shows: type-colored dot, event description, relative timestamp
- [ ] Empty state when no events exist
- [ ] Footer shows event count + keyboard shortcut hint

### FR-002: Review Log Filtering

**Description:** Filter review events by type to quickly find specific actions.
**Acceptance Criteria:**

- [ ] Filter bar with options: All, Created, Generated, Edited, Accepted, Rejected, Approved
- [ ] Filter is stateful within the session (resets on page reload)
- [ ] Event count updates to reflect filtered results

### FR-003: Review Log Panel Toggle

**Description:** Toggle the Review Log panel via keyboard shortcut and floating button.
**Acceptance Criteria:**

- [ ] `Cmd/Ctrl+Shift+R` toggles the panel
- [ ] Floating toggle button visible when panel is collapsed, showing event count badge
- [ ] Panel is mutually exclusive with other right panels (issues, history, glossary, wordlist)
- [ ] `reviewlog` added to `RightPanel` union type

### FR-004: Annotation Dismiss with Rejected Event

**Description:** Allow users to dismiss/reject annotations in the Issues panel, logging a `rejected` review event.
**Acceptance Criteria:**

- [ ] Small X button appears on IssueRow hover
- [ ] Clicking dismiss logs a ReviewEvent with `type: 'rejected'` and `data: { ruleId, message }`
- [ ] Dismissed annotations appear in the Review Log as rejected events

### FR-005: Paragraph Segmentation

**Description:** Automatically derive paragraph-level segments from the target text, splitting on blank lines (`\n\n`).
**Acceptance Criteria:**

- [ ] `deriveSegments(text)` splits text into paragraphs with character offsets (start, end)
- [ ] Empty/whitespace-only paragraphs are skipped
- [ ] Handles edge cases: empty text, single paragraph, trailing newlines, multiple blank lines
- [ ] Pure function in `@papia/text-core` (no side effects)

### FR-006: Segment Reconciliation

**Description:** Match current paragraphs to previously stored segments by content, preserving approval status across edits.
**Acceptance Criteria:**

- [ ] Unchanged paragraphs retain their status (draft, edited, approved)
- [ ] Edited paragraphs with `approved` status revert to `edited`
- [ ] New paragraphs (inserted) get `draft` status
- [ ] Deleted paragraphs are dropped from the segment array
- [ ] Reconciliation is debounced (500ms) to avoid jitter on every keystroke
- [ ] Status transitions (approved → edited) log a ReviewEvent with `type: 'edited'` and `segmentId`

### FR-007: Segment Status Decorations

**Description:** Visual indicators in the CodeMirror editor showing each paragraph's approval status via a thin left border.
**Acceptance Criteria:**

- [ ] Approved paragraphs: 2px green (`--success`) left border on each line
- [ ] Edited paragraphs: 2px amber (`--warning`) left border on each line
- [ ] Draft paragraphs: no visible border (transparent)
- [ ] Decorations update when segment status changes
- [ ] Uses CodeMirror `Decoration.line` via a StateField (follows lintField pattern)

### FR-008: Segment Approval Actions

**Description:** Keyboard-driven approval workflow for the current paragraph.
**Acceptance Criteria:**

- [ ] `Cmd/Ctrl+Shift+A` toggles approval of the paragraph at cursor position
- [ ] Approving logs a ReviewEvent with `type: 'approved'` and `segmentId`
- [ ] Unapproving (toggle off) sets status back to `edited` (no review event for unapproval)

### FR-009: Approval Progress Indicator

**Description:** Footer indicator showing how many paragraphs are approved out of total.
**Acceptance Criteria:**

- [ ] Footer shows "N/M approved" where N = approved count, M = total segment count
- [ ] When all segments are approved, text styled with success color
- [ ] Only visible when segments exist (not for empty documents)

### FR-010: Segment Persistence

**Description:** Segments are stored in `bundle.target.segments` and persist across sessions.
**Acceptance Criteria:**

- [ ] Segments are saved to IndexedDB via existing autosave mechanism
- [ ] Segments round-trip through `.papia.json` export/import
- [ ] `useSegments` hook manages segment lifecycle and bundle mutations

---

## Constraints

### Performance

- Segment reconciliation must complete in <50ms for documents up to 100 paragraphs
- Debounced at 500ms to avoid per-keystroke computation
- CodeMirror decorations must not block editor interaction

### Compatibility

- Existing "Apply fix" button, `Mod+.` shortcut, and all panel toggles must continue working unchanged
- Bundle schema does not change (Segment type and ReviewEvent already defined)
- Bundles without segments (created before this feature) load normally with empty segment array

### Dependencies

- `fast-diff` — already in project (for potential diff display in review events)
- `nanoid` — already in project (for segment IDs)
- No new dependencies required

---

## Known Issues

### KI-001: Cmd+Shift+A conflicts with Chrome "Open Extensions"

**Severity:** Low (UX polish)
**Description:** The `Cmd+Shift+A` keyboard shortcut for toggling segment approval is intercepted by Chrome's built-in "Open Extensions" shortcut. The browser captures the event before it reaches the page's `keydown` handler.
**Impact:** Segment approval via keyboard does not work in Chrome. The underlying `approveSegment` / `unapproveSegment` functions work correctly (verified by unit tests). The shortcut will work in non-Chrome browsers and in Electron.
**Workaround:** Consider rebinding to an unoccupied shortcut (e.g., `Cmd+Shift+Enter`, `Cmd+Shift+Y`, or `Cmd+'`) in a follow-up iteration.
