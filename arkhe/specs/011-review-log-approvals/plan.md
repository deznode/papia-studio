# Review Log UI + Segment-Level Approvals Implementation Plan

**Spec:** 011-review-log-approvals
**Created:** 2026-02-15
**Architecture:** Hook + Panel + CodeMirror Decoration (Pattern Reuse)

---

## Overview

Add two features to close Skrebe Phase 2: a Review Log panel (displaying the fourth permanent primitive) and paragraph-level segment approvals with visual CodeMirror decorations. Both features reuse existing panel/hook/decoration patterns from VersionHistoryPanel, useVersionHistory, and lintField.

---

## Technical Architecture

### Component Structure

```
EditorPage (orchestrator)
 ├── useReviewLog(bundle.reviewLog)
 │     ├── filter by event type
 │     └── compute stats
 │
 ├── useSegments(bundle, onBundleChange, onReviewEvent)
 │     ├── deriveSegments(text) → paragraph splitting
 │     ├── reconcileSegments(paragraphs, stored) → status preservation
 │     ├── approveSegment(id) → status + review event
 │     └── getSegmentAtPosition(pos) → cursor-based lookup
 │
 ├── ReviewLogPanel → ReviewEventRow (right panel)
 │
 ├── IssuesPanel → IssueRow (enhanced with dismiss button)
 │
 └── CodeMirror target editor
       ├── lintField (existing annotations)
       └── segmentField (new: left-border decorations)
```

### Data Flow

1. **Target text changes** → debounced `deriveSegments()` splits into paragraphs
2. **`reconcileSegments()`** matches paragraphs to stored segments by content similarity
3. **Status transitions** (e.g., approved → edited) fire ReviewEvents via `handleReviewEvent`
4. **`segmentField`** StateField renders left-border decorations per line based on segment status
5. **Keyboard shortcuts** (`Cmd+Shift+A`) toggle approval at cursor position
6. **ReviewLogPanel** reads `bundle.reviewLog` and displays filtered, sorted events

### Key Files

| File                                                        | Purpose                                          | Action  |
| ----------------------------------------------------------- | ------------------------------------------------ | ------- |
| `packages/text-core/src/bundle/segments.ts`                 | deriveSegments, reconcileSegments pure functions | CREATE  |
| `packages/text-core/src/bundle/segments.test.ts`            | Unit tests for segment logic                     | CREATE  |
| `packages/skrebe-web/src/hooks/useSegments.ts`              | Segment lifecycle management hook                | CREATE  |
| `packages/skrebe-web/src/hooks/useReviewLog.ts`             | Review log filtering/stats hook                  | CREATE  |
| `packages/skrebe-web/src/components/ReviewLogPanel.tsx`     | Panel + Toggle components                        | CREATE  |
| `packages/skrebe-web/src/components/ReviewEventRow.tsx`     | Event row with colored dot + description         | CREATE  |
| `packages/skrebe-web/src/lib/editor/segment-decorations.ts` | CodeMirror StateField for segment borders        | CREATE  |
| `packages/skrebe-web/src/app/editor/[id]/page.tsx`          | Wire hooks, panels, shortcuts, footer            | ENHANCE |
| `packages/skrebe-web/src/lib/editor/extensions.ts`          | Add segments option to extension factory         | ENHANCE |
| `packages/skrebe-web/src/components/Editor.tsx`             | Add segmentData prop, wire updates               | ENHANCE |
| `packages/skrebe-web/src/components/SplitView.tsx`          | Pass segmentData to target Editor                | ENHANCE |
| `packages/skrebe-web/src/components/EditorView.tsx`         | Pass segmentData through                         | ENHANCE |
| `packages/skrebe-web/src/components/IssueRow.tsx`           | Add onDismiss prop + X button                    | ENHANCE |
| `packages/skrebe-web/src/components/IssuesPanel.tsx`        | Pass onDismissAnnotation through                 | ENHANCE |
| `packages/skrebe-web/src/app/globals.css`                   | Segment border CSS classes                       | ENHANCE |
| `packages/text-core/src/index.ts`                           | Re-export segment utilities                      | ENHANCE |

---

## Implementation Phases

### Wave 1: Foundation (all parallel, no dependencies)

- `text-core/src/bundle/segments.ts` — pure segment functions (deriveSegments, reconcileSegments)
- `text-core/src/bundle/segments.test.ts` — unit tests
- `skrebe-web/src/hooks/useReviewLog.ts` — review log filter/stats hook
- `skrebe-web/src/components/ReviewEventRow.tsx` — event row component
- `skrebe-web/src/lib/editor/segment-decorations.ts` — CodeMirror StateField + CSS

### Wave 2: Components + Hooks (depends on Wave 1)

- `text-core/src/index.ts` — add segment exports
- `skrebe-web/src/components/ReviewLogPanel.tsx` — panel + toggle
- `skrebe-web/src/hooks/useSegments.ts` — segment lifecycle hook

### Wave 3: Editor Plumbing (depends on Wave 2)

- `skrebe-web/src/lib/editor/extensions.ts` — add segments option
- `skrebe-web/src/components/Editor.tsx` — add segmentData prop
- `skrebe-web/src/components/SplitView.tsx` — pass through
- `skrebe-web/src/components/EditorView.tsx` — pass through
- `skrebe-web/src/app/globals.css` — segment CSS
- `skrebe-web/src/components/IssueRow.tsx` — dismiss button
- `skrebe-web/src/components/IssuesPanel.tsx` — dismiss handler

### Wave 4: Integration (depends on Waves 2+3)

- `skrebe-web/src/app/editor/[id]/page.tsx` — wire everything:
  - useReviewLog + ReviewLogPanel + toggle + Cmd+Shift+R
  - useSegments + segment decorations + Cmd+Shift+A
  - Dismiss handler + rejected events
  - Footer approval progress indicator

---

## Dependencies & Risks

### Dependencies

- `nanoid` — already installed (for segment IDs)
- No new packages required

### Risks

| Risk                                                                        | Mitigation                                                                                           |
| --------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| Segment reconciliation produces incorrect matches after large restructuring | Use exact content match first, fuzzy only above 0.8 similarity. Major restructuring resets to draft. |
| Page.tsx complexity grows (already ~780 lines)                              | Keep hooks self-contained. Page is orchestrator only.                                                |
| Review log grows unbounded                                                  | No pruning for MVP. Events are ~100 bytes each — 1000 events is ~100KB.                              |
| CodeMirror decoration performance on large docs                             | Debounce at 500ms. Line decorations are O(lines), well within CodeMirror's comfort zone.             |

---

## Design Assets

**Source:** None (skip Stitch workflow)
**Status:** Implementing directly using existing design system tokens

---

## Decision Rationale

**Selected Approach:** Hook + Panel + CodeMirror Decoration (Pattern Reuse)

**Key Factors:**

- 80% reuse of existing patterns (VersionHistoryPanel, lintField, useVersionHistory)
- No new abstractions or libraries needed
- Follows established prop-drilling and mutual-exclusivity patterns
- Content-based segment matching is stable across text edits
- Left-border decorations are subtle and non-intrusive (Obsidian Light philosophy)
