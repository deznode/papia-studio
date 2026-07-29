# Review Log UI + Segment-Level Approvals Tasks

**Spec:** 011-review-log-approvals
**Total Tasks:** 16
**Estimated Effort:** ~26-38h

---

## Wave 1 (Foundation - No Dependencies)

### T-01: Create deriveSegments and reconcileSegments in text-core

**Type**: feature
**Priority**: P0 (critical)
**Effort**: M (2-4h)
**Status**: COMPLETED
**Dependencies**: none
**Wave**: 1
**Files**: `packages/text-core/src/bundle/segments.ts`

#### Description

Create pure functions for paragraph segmentation and reconciliation. `deriveSegments(text)` splits on `\n\n` boundaries returning paragraph info with character offsets. `reconcileSegments(paragraphs, storedSegments)` matches current paragraphs to stored segments by content, preserving approval status.

#### Acceptance Criteria

- [x] `deriveSegments(text)` returns `ParagraphInfo[]` with `{ index, text, start, end }` for each paragraph
- [x] Splits on `\n\n` (blank lines), skips empty/whitespace-only paragraphs
- [x] Handles edge cases: empty text, single paragraph, trailing newlines, triple+ newlines
- [x] `reconcileSegments()` matches by exact normalized content first
- [x] Unchanged paragraphs retain their status; new paragraphs get `draft`
- [x] Approved paragraphs with changed content transition to `edited`
- [x] Returns `{ segments: Segment[], transitions: SegmentTransition[] }` for event logging
- [x] All functions are pure (no side effects)
- [x] Types exported: `ParagraphInfo`, `SegmentTransition`

#### Technical Notes

Normalize for comparison: `text.trim().toLowerCase()`. Use `nanoid()` for new segment IDs. `SegmentTransition = { segmentId, from: SegmentStatus, to: SegmentStatus }`. Match algorithm: build Map from stored segments keyed by normalized text, iterate current paragraphs looking for matches. Unmatched stored segments are dropped.

---

### T-02: Unit tests for segment functions

**Type**: test
**Priority**: P1 (high)
**Effort**: M (2-4h)
**Status**: COMPLETED
**Dependencies**: none
**Wave**: 1
**Files**: `packages/text-core/src/bundle/segments.test.ts`

#### Description

Write comprehensive unit tests for `deriveSegments` and `reconcileSegments`.

#### Acceptance Criteria

- [x] `deriveSegments`: empty string → empty array
- [x] `deriveSegments`: single paragraph → one segment with correct offsets
- [x] `deriveSegments`: two paragraphs separated by `\n\n` → correct start/end
- [x] `deriveSegments`: trailing newlines, triple+ newlines handled
- [x] `reconcileSegments`: first run (no stored) → all draft
- [x] `reconcileSegments`: unchanged content retains status
- [x] `reconcileSegments`: approved → edited on content change
- [x] `reconcileSegments`: new paragraph inserted → draft
- [x] `reconcileSegments`: deleted paragraph → dropped
- [x] All tests pass with `pnpm test:core`

#### Technical Notes

Use Vitest (already configured). Tests can be written alongside T-01 or after.

---

### T-03: Create useReviewLog hook

**Type**: feature
**Priority**: P1 (high)
**Effort**: S (1-2h)
**Status**: COMPLETED
**Dependencies**: none
**Wave**: 1
**Files**: `packages/skrebe-web/src/hooks/useReviewLog.ts`

#### Description

Create a hook that manages review log state for the panel: filtering by event type, sorting newest-first, and computing summary stats.

#### Acceptance Criteria

- [x] Takes `{ reviewLog: ReviewEvent[] }` as input
- [x] Returns `{ events, filter, setFilter, stats }` where events are sorted newest-first
- [x] `filter` supports `'all' | ReviewEventType` values
- [x] `stats` includes `{ total, byType: Record<ReviewEventType, number> }`
- [x] Events are memoized and only recompute when reviewLog or filter changes

#### Technical Notes

Follow `useVersionHistory` pattern. Use `useMemo` for derived state. Filter state via `useState`. Stats computed from full event list (not filtered).

---

### T-04: Create ReviewEventRow component

**Type**: feature
**Priority**: P1 (high)
**Effort**: S (1-2h)
**Status**: COMPLETED
**Dependencies**: none
**Wave**: 1
**Files**: `packages/skrebe-web/src/components/ReviewEventRow.tsx`

#### Description

Individual row component for a review event in the panel list. Shows type-colored dot, event description, and relative timestamp.

#### Acceptance Criteria

- [x] Props: `{ event: ReviewEvent }`
- [x] Left: colored dot based on type (green=approved, blue=generated, amber=edited, red=rejected, gray=created/accepted)
- [x] Center: event type label + description from `event.data` (ruleId, model, etc.)
- [x] Right: relative timestamp (reuse `formatRelativeTime` pattern from VersionRow)
- [x] Shows `segmentId` if present
- [x] Follows VersionRow styling pattern (group hover, min-h-10, px-3)

#### Technical Notes

Copy VersionRow visual structure. Event descriptions: `created` → "Document created", `generated` → "Translation generated (model)", `accepted` → "Applied fix: {original} → {replacement}", `rejected` → "Dismissed: {ruleId}", `edited` → "Segment edited", `approved` → "Segment approved". Extract formatRelativeTime to inline or import.

---

### T-05: Create segment-decorations CodeMirror extension

**Type**: feature
**Priority**: P1 (high)
**Effort**: M (2-4h)
**Status**: COMPLETED
**Dependencies**: none
**Wave**: 1
**Files**: `packages/skrebe-web/src/lib/editor/segment-decorations.ts`

#### Description

CodeMirror StateField that renders left-border line decorations per paragraph based on segment approval status.

#### Acceptance Criteria

- [x] `setSegmentDecorations` StateEffect for updating segment positions/statuses
- [x] `segmentField` StateField builds `Decoration.line` decorations per line in segment ranges
- [x] CSS classes: `cm-segment-approved` (green border), `cm-segment-edited` (amber border)
- [x] Draft segments have no visible decoration (transparent border for consistent padding)
- [x] `updateSegmentDecorations(view, segments)` dispatches the effect
- [x] Decorations map through document changes (no stale positions)

#### Technical Notes

Follow `lintField` pattern from `lint-decorations.ts:49-71`. Use `Decoration.line({ class: 'cm-segment-...' })` applied at the first position of each line within a segment range. Use `state.doc.lineAt(pos)` to iterate lines. Export `segmentField` and `updateSegmentDecorations`.

---

## Wave 2 (Components + Hooks - Depends on Wave 1)

### T-06: Export segment utilities from text-core

**Type**: task
**Priority**: P0 (critical)
**Effort**: S (1-2h)
**Status**: COMPLETED
**Dependencies**: [T-01]
**Wave**: 2
**Files**: `packages/text-core/src/bundle/index.ts`, `packages/text-core/src/index.ts`

#### Description

Add exports for the new segment utilities so they can be imported by skrebe-web.

#### Acceptance Criteria

- [x] `deriveSegments`, `reconcileSegments` exported from `@papia/text-core`
- [x] `ParagraphInfo`, `SegmentTransition` types exported
- [x] `pnpm build:core` succeeds
- [x] Existing tests pass (`pnpm test:core`)

#### Technical Notes

Add to `bundle/index.ts` then re-export from root `index.ts`. May need to add a `bundle/index.ts` if it doesn't exist — check first.

---

### T-07: Create ReviewLogPanel and ReviewLogPanelToggle

**Type**: feature
**Priority**: P0 (critical)
**Effort**: M (2-4h)
**Status**: COMPLETED
**Dependencies**: [T-03, T-04]
**Wave**: 2
**Files**: `packages/skrebe-web/src/components/ReviewLogPanel.tsx`

#### Description

Panel component following the VersionHistoryPanel pattern. Includes toggle button for collapsed state.

#### Acceptance Criteria

- [x] Aside element: w-80 expanded, w-0 collapsed with transition
- [x] Header: "Review Log" title + event count badge + close button
- [x] Filter bar: clickable type tabs (All, Created, Generated, Edited, Accepted, Rejected, Approved)
- [x] Scrollable event list using ReviewEventRow, newest-first
- [x] Empty state message when no events match filter
- [x] Footer: event count + keyboard shortcut hint (Cmd+Shift+R)
- [x] `ReviewLogPanelToggle`: floating button with event count badge when collapsed

#### Technical Notes

Copy VersionHistoryPanel structure exactly. Filter bar follows IssuesPanel severity filter pattern (inline radio-style tabs). Props: `events`, `filter`, `onFilterChange`, `stats`, `isExpanded`, `onToggleExpanded`. Toggle follows VersionHistoryToggle pattern.

---

### T-08: Create useSegments hook

**Type**: feature
**Priority**: P0 (critical)
**Effort**: L (4-8h)
**Status**: COMPLETED
**Dependencies**: [T-01, T-06]
**Wave**: 2
**Files**: `packages/skrebe-web/src/hooks/useSegments.ts`

#### Description

Core hook managing segment lifecycle: derives paragraphs from text, reconciles with stored segments, handles approval actions, emits review events.

#### Acceptance Criteria

- [x] Takes `{ bundle, onBundleChange, onReviewEvent, debounceMs? }` as input
- [x] Returns `{ segments, approveSegment, unapproveSegment, approvedCount, totalCount, getSegmentAtPosition }`
- [x] Watches `bundle.target.text` with debounce (default 500ms)
- [x] On text change: derives paragraphs, reconciles with stored, updates `bundle.target.segments`
- [x] Status transitions (approved→edited) emit ReviewEvents with `segmentId`
- [x] `approveSegment(id)` sets status='approved' + logs 'approved' ReviewEvent
- [x] `unapproveSegment(id)` sets status='edited' (no event)
- [x] `getSegmentAtPosition(pos)` finds segment whose range contains the cursor position
- [x] `SegmentWithPosition` extends Segment with `paragraphIndex`, `start`, `end` character offsets

#### Technical Notes

Follow useVersionHistory pattern. Use `useRef` for debounce timer. Compute `SegmentWithPosition[]` by merging stored segments with derived paragraph positions. Bundle mutations via `onBundleChange(prev => ({ ...prev, target: { ...prev.target, segments: newSegments } }))`. Clear/reset debounce on unmount.

---

## Wave 3 (Editor Plumbing - Depends on Wave 2)

### T-09: Add segment extension to editor factory

**Type**: task
**Priority**: P1 (high)
**Effort**: S (1-2h)
**Status**: COMPLETED
**Dependencies**: [T-05]
**Wave**: 3
**Files**: `packages/skrebe-web/src/lib/editor/extensions.ts`

#### Description

Add `segments` option to `createEditorExtensions` that pushes `segmentField` when enabled.

#### Acceptance Criteria

- [x] New option `segments?: boolean` in `EditorExtensionOptions`
- [x] When `segments=true`, pushes `segmentField` to extensions array
- [x] Existing linting and readOnly behavior unchanged

#### Technical Notes

Import `segmentField` from `./segment-decorations`. Follow the exact pattern of `linting` option (lines 67-76).

---

### T-10: Wire segment decorations through Editor component

**Type**: task
**Priority**: P1 (high)
**Effort**: S (1-2h)
**Status**: COMPLETED
**Dependencies**: [T-05, T-09]
**Wave**: 3
**Files**: `packages/skrebe-web/src/components/Editor.tsx`

#### Description

Add `segments` and `segmentData` props to the Editor component. Wire decoration updates.

#### Acceptance Criteria

- [x] New props: `segments?: boolean`, `segmentData?: SegmentDecoration[]`
- [x] `segments` passed to `createEditorExtensions({ readOnly, linting, segments })`
- [x] `segments` added to useEffect dependency array (recreates editor when changed)
- [x] New useEffect calls `updateSegmentDecorations(view, segmentData)` when segmentData changes
- [x] Existing annotations/linting behavior unchanged

#### Technical Notes

Follow the exact pattern of `annotations` prop: separate useEffect that fires when data changes. Import `updateSegmentDecorations` and `SegmentDecoration` type from `segment-decorations.ts`.

---

### T-11: Pass segmentData through SplitView and EditorView

**Type**: task
**Priority**: P1 (high)
**Effort**: S (1-2h)
**Status**: COMPLETED
**Dependencies**: [T-10]
**Wave**: 3
**Files**: `packages/skrebe-web/src/components/SplitView.tsx`, `packages/skrebe-web/src/components/EditorView.tsx`

#### Description

Thread `segmentData` prop from EditorView through SplitView to the target Editor.

#### Acceptance Criteria

- [x] EditorView accepts `segmentData` prop and passes to SplitView
- [x] SplitView passes `segments={true}` and `segmentData={segmentData}` to target Editor only
- [x] Source (read-only) Editor is not affected
- [x] Existing props and behavior unchanged

#### Technical Notes

Simple prop threading. Both files need the `SegmentDecoration` type import. Only the target editor (editable) gets segment decorations.

---

### T-12: Add segment CSS to globals.css

**Type**: task
**Priority**: P1 (high)
**Effort**: S (1-2h)
**Status**: COMPLETED
**Dependencies**: none
**Wave**: 3
**Files**: `packages/skrebe-web/src/app/globals.css`

#### Description

Add CSS classes for segment status left-border indicators.

#### Acceptance Criteria

- [x] `.cm-segment-approved` class: `border-left: 2px solid var(--success)`
- [x] `.cm-segment-edited` class: `border-left: 2px solid var(--warning)`
- [x] Works in both light and dark mode (uses design system tokens)
- [x] Placed after existing CodeMirror lint styles

#### Technical Notes

CodeMirror `Decoration.line` adds the class directly to `.cm-line` elements. CSS selector: `.cm-line.cm-segment-approved { ... }` or just `.cm-segment-approved { ... }`. Use `!important` if needed to override CodeMirror defaults. Test with both themes.

---

### T-13: Add dismiss button to IssueRow and wire through IssuesPanel

**Type**: feature
**Priority**: P1 (high)
**Effort**: S (1-2h)
**Status**: COMPLETED
**Dependencies**: none
**Wave**: 3
**Files**: `packages/skrebe-web/src/components/IssueRow.tsx`, `packages/skrebe-web/src/components/IssuesPanel.tsx`

#### Description

Add a dismiss/reject button to IssueRow that allows users to dismiss annotations, and pass the handler through IssuesPanel.

#### Acceptance Criteria

- [x] IssueRow: new `onDismiss?: () => void` prop
- [x] Small X button appears on row hover (right side)
- [x] Styled: `text-foreground-faint hover:text-destructive`, `p-1`
- [x] IssuesPanel: new `onDismissAnnotation?: (annotation: Annotation) => void` prop
- [x] Panel passes `onDismiss={() => onDismissAnnotation?.(annotation)}` to each IssueRow
- [x] Both props are optional (backward compatible)

#### Technical Notes

X button position: in the hover actions area, before the expand chevron. Use an X/close SVG icon (or the text "×"). Stop propagation so clicking dismiss doesn't trigger row navigation.

---

## Wave 4 (Integration - Depends on Waves 2+3)

### T-14: Wire Review Log into EditorPage

**Type**: feature
**Priority**: P0 (critical)
**Effort**: M (2-4h)
**Status**: COMPLETED
**Dependencies**: [T-07, T-13]
**Wave**: 4
**Files**: `packages/skrebe-web/src/app/editor/[id]/page.tsx`

#### Description

Integrate ReviewLogPanel, dismiss handling, and keyboard shortcut into the editor page.

#### Acceptance Criteria

- [x] `'reviewlog'` added to `RightPanel` union type
- [x] `isReviewLogExpanded` derived state
- [x] `toggleReviewLogPanel` callback
- [x] `useReviewLog` hook instantiated with `bundle.reviewLog`
- [x] `Cmd/Ctrl+Shift+R` keyboard shortcut toggles review log panel
- [x] `ReviewLogPanel` rendered in panel area with all props
- [x] `ReviewLogPanelToggle` rendered in floating toggles area
- [x] `handleDismissAnnotation` callback logs 'rejected' ReviewEvent
- [x] `onDismissAnnotation` passed to IssuesPanel

#### Technical Notes

Follow existing panel integration patterns (lines 39, 57-62, 460-535, 619-631, 742-756 of page.tsx). Dismiss handler: `handleReviewEvent({ type: 'rejected', data: { ruleId, message } })`.

---

### T-15: Wire Segments into EditorPage

**Type**: feature
**Priority**: P0 (critical)
**Effort**: L (4-8h)
**Status**: COMPLETED
**Dependencies**: [T-08, T-11, T-12]
**Wave**: 4
**Files**: `packages/skrebe-web/src/app/editor/[id]/page.tsx`

#### Description

Integrate useSegments hook, segment decorations, keyboard shortcut, and footer progress indicator.

#### Acceptance Criteria

- [x] `useSegments` hook instantiated with bundle, onBundleChange, onReviewEvent
- [x] `segmentData` computed from segments for EditorView
- [x] `segmentData` passed to `<EditorView>`
- [x] `Cmd/Ctrl+Shift+A` toggles approval of paragraph at cursor position
- [x] Footer shows "N/M approved" progress indicator
- [x] When all segments approved, progress text styled with success color
- [x] Progress indicator only visible when segments exist
- [x] Existing editor behavior (save, navigate, panels, annotations) unchanged

#### Technical Notes

Use `getSegmentAtPosition(view.state.selection.main.head)` for cursor-based approval. Compute `segmentData` via `useMemo` mapping segments to `{ start, end, status }`. Footer area: find existing footer section (~line 709) and add progress span. Test with empty documents (no segments).

---

## Wave 5 (Testing - Depends on Wave 4)

### T-16: Unit tests for useReviewLog hook

**Type**: test
**Priority**: P2 (medium)
**Effort**: S (1-2h)
**Status**: COMPLETED
**Dependencies**: [T-03]
**Wave**: 5
**Files**: `packages/skrebe-web/src/hooks/useReviewLog.test.ts`

#### Description

Write unit tests for the useReviewLog hook.

#### Acceptance Criteria

- [x] Filter by 'all' returns all events
- [x] Filter by specific type returns only matching events
- [x] Events are sorted newest-first
- [x] Stats.total matches event count
- [x] Stats.byType counts each event type correctly
- [x] All tests pass with `pnpm test:web`

#### Technical Notes

Use Vitest with `renderHook` from `@testing-library/react`. Mock ReviewEvent arrays with various types and timestamps.

---

## Dependency Diagram

```mermaid
graph TD
    subgraph Wave1[Wave 1 - Foundation]
        T-01[T-01: Segment functions]
        T-02[T-02: Segment tests]
        T-03[T-03: useReviewLog hook]
        T-04[T-04: ReviewEventRow]
        T-05[T-05: Segment decorations]
    end

    subgraph Wave2[Wave 2 - Components + Hooks]
        T-06[T-06: text-core exports]
        T-07[T-07: ReviewLogPanel]
        T-08[T-08: useSegments hook]
    end

    subgraph Wave3[Wave 3 - Editor Plumbing]
        T-09[T-09: Extension factory]
        T-10[T-10: Editor component]
        T-11[T-11: SplitView/EditorView]
        T-12[T-12: Segment CSS]
        T-13[T-13: IssueRow dismiss]
    end

    subgraph Wave4[Wave 4 - Integration]
        T-14[T-14: Wire Review Log]
        T-15[T-15: Wire Segments]
    end

    subgraph Wave5[Wave 5 - Testing]
        T-16[T-16: useReviewLog tests]
    end

    T-01 --> T-06
    T-01 --> T-08
    T-06 --> T-08
    T-03 --> T-07
    T-04 --> T-07
    T-05 --> T-09
    T-09 --> T-10
    T-10 --> T-11
    T-07 --> T-14
    T-13 --> T-14
    T-08 --> T-15
    T-11 --> T-15
    T-12 --> T-15
    T-03 --> T-16
```

---

## Summary

| Wave      | Tasks                        | Effort                 | Dependencies |
| --------- | ---------------------------- | ---------------------- | ------------ |
| 1         | T-01, T-02, T-03, T-04, T-05 | M, M, S, S, M (~8-14h) | none         |
| 2         | T-06, T-07, T-08             | S, M, L (~7-13h)       | Wave 1       |
| 3         | T-09, T-10, T-11, T-12, T-13 | S, S, S, S, S (~5-10h) | Wave 2       |
| 4         | T-14, T-15                   | M, L (~6-12h)          | Waves 2+3    |
| 5         | T-16                         | S (~1-2h)              | Wave 4       |
| **Total** | **16 tasks**                 | **~26-38h**            |              |
