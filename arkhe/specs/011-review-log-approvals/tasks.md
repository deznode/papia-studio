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

- [ ] `deriveSegments(text)` returns `ParagraphInfo[]` with `{ index, text, start, end }` for each paragraph
- [ ] Splits on `\n\n` (blank lines), skips empty/whitespace-only paragraphs
- [ ] Handles edge cases: empty text, single paragraph, trailing newlines, triple+ newlines
- [ ] `reconcileSegments()` matches by exact normalized content first
- [ ] Unchanged paragraphs retain their status; new paragraphs get `draft`
- [ ] Approved paragraphs with changed content transition to `edited`
- [ ] Returns `{ segments: Segment[], transitions: SegmentTransition[] }` for event logging
- [ ] All functions are pure (no side effects)
- [ ] Types exported: `ParagraphInfo`, `SegmentTransition`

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

- [ ] `deriveSegments`: empty string → empty array
- [ ] `deriveSegments`: single paragraph → one segment with correct offsets
- [ ] `deriveSegments`: two paragraphs separated by `\n\n` → correct start/end
- [ ] `deriveSegments`: trailing newlines, triple+ newlines handled
- [ ] `reconcileSegments`: first run (no stored) → all draft
- [ ] `reconcileSegments`: unchanged content retains status
- [ ] `reconcileSegments`: approved → edited on content change
- [ ] `reconcileSegments`: new paragraph inserted → draft
- [ ] `reconcileSegments`: deleted paragraph → dropped
- [ ] All tests pass with `pnpm test:core`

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

- [ ] Takes `{ reviewLog: ReviewEvent[] }` as input
- [ ] Returns `{ events, filter, setFilter, stats }` where events are sorted newest-first
- [ ] `filter` supports `'all' | ReviewEventType` values
- [ ] `stats` includes `{ total, byType: Record<ReviewEventType, number> }`
- [ ] Events are memoized and only recompute when reviewLog or filter changes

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

- [ ] Props: `{ event: ReviewEvent }`
- [ ] Left: colored dot based on type (green=approved, blue=generated, amber=edited, red=rejected, gray=created/accepted)
- [ ] Center: event type label + description from `event.data` (ruleId, model, etc.)
- [ ] Right: relative timestamp (reuse `formatRelativeTime` pattern from VersionRow)
- [ ] Shows `segmentId` if present
- [ ] Follows VersionRow styling pattern (group hover, min-h-10, px-3)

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

- [ ] `setSegmentDecorations` StateEffect for updating segment positions/statuses
- [ ] `segmentField` StateField builds `Decoration.line` decorations per line in segment ranges
- [ ] CSS classes: `cm-segment-approved` (green border), `cm-segment-edited` (amber border)
- [ ] Draft segments have no visible decoration (transparent border for consistent padding)
- [ ] `updateSegmentDecorations(view, segments)` dispatches the effect
- [ ] Decorations map through document changes (no stale positions)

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

- [ ] `deriveSegments`, `reconcileSegments` exported from `@papia/text-core`
- [ ] `ParagraphInfo`, `SegmentTransition` types exported
- [ ] `pnpm build:core` succeeds
- [ ] Existing tests pass (`pnpm test:core`)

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

- [ ] Aside element: w-80 expanded, w-0 collapsed with transition
- [ ] Header: "Review Log" title + event count badge + close button
- [ ] Filter bar: clickable type tabs (All, Created, Generated, Edited, Accepted, Rejected, Approved)
- [ ] Scrollable event list using ReviewEventRow, newest-first
- [ ] Empty state message when no events match filter
- [ ] Footer: event count + keyboard shortcut hint (Cmd+Shift+R)
- [ ] `ReviewLogPanelToggle`: floating button with event count badge when collapsed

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

- [ ] Takes `{ bundle, onBundleChange, onReviewEvent, debounceMs? }` as input
- [ ] Returns `{ segments, approveSegment, unapproveSegment, approvedCount, totalCount, getSegmentAtPosition }`
- [ ] Watches `bundle.target.text` with debounce (default 500ms)
- [ ] On text change: derives paragraphs, reconciles with stored, updates `bundle.target.segments`
- [ ] Status transitions (approved→edited) emit ReviewEvents with `segmentId`
- [ ] `approveSegment(id)` sets status='approved' + logs 'approved' ReviewEvent
- [ ] `unapproveSegment(id)` sets status='edited' (no event)
- [ ] `getSegmentAtPosition(pos)` finds segment whose range contains the cursor position
- [ ] `SegmentWithPosition` extends Segment with `paragraphIndex`, `start`, `end` character offsets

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

- [ ] New option `segments?: boolean` in `EditorExtensionOptions`
- [ ] When `segments=true`, pushes `segmentField` to extensions array
- [ ] Existing linting and readOnly behavior unchanged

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

- [ ] New props: `segments?: boolean`, `segmentData?: SegmentDecoration[]`
- [ ] `segments` passed to `createEditorExtensions({ readOnly, linting, segments })`
- [ ] `segments` added to useEffect dependency array (recreates editor when changed)
- [ ] New useEffect calls `updateSegmentDecorations(view, segmentData)` when segmentData changes
- [ ] Existing annotations/linting behavior unchanged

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

- [ ] EditorView accepts `segmentData` prop and passes to SplitView
- [ ] SplitView passes `segments={true}` and `segmentData={segmentData}` to target Editor only
- [ ] Source (read-only) Editor is not affected
- [ ] Existing props and behavior unchanged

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

- [ ] `.cm-segment-approved` class: `border-left: 2px solid var(--success)`
- [ ] `.cm-segment-edited` class: `border-left: 2px solid var(--warning)`
- [ ] Works in both light and dark mode (uses design system tokens)
- [ ] Placed after existing CodeMirror lint styles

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

- [ ] IssueRow: new `onDismiss?: () => void` prop
- [ ] Small X button appears on row hover (right side)
- [ ] Styled: `text-foreground-faint hover:text-destructive`, `p-1`
- [ ] IssuesPanel: new `onDismissAnnotation?: (annotation: Annotation) => void` prop
- [ ] Panel passes `onDismiss={() => onDismissAnnotation?.(annotation)}` to each IssueRow
- [ ] Both props are optional (backward compatible)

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

- [ ] `'reviewlog'` added to `RightPanel` union type
- [ ] `isReviewLogExpanded` derived state
- [ ] `toggleReviewLogPanel` callback
- [ ] `useReviewLog` hook instantiated with `bundle.reviewLog`
- [ ] `Cmd/Ctrl+Shift+R` keyboard shortcut toggles review log panel
- [ ] `ReviewLogPanel` rendered in panel area with all props
- [ ] `ReviewLogPanelToggle` rendered in floating toggles area
- [ ] `handleDismissAnnotation` callback logs 'rejected' ReviewEvent
- [ ] `onDismissAnnotation` passed to IssuesPanel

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

- [ ] `useSegments` hook instantiated with bundle, onBundleChange, onReviewEvent
- [ ] `segmentData` computed from segments for EditorView
- [ ] `segmentData` passed to `<EditorView>`
- [ ] `Cmd/Ctrl+Shift+A` toggles approval of paragraph at cursor position
- [ ] Footer shows "N/M approved" progress indicator
- [ ] When all segments approved, progress text styled with success color
- [ ] Progress indicator only visible when segments exist
- [ ] Existing editor behavior (save, navigate, panels, annotations) unchanged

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

- [ ] Filter by 'all' returns all events
- [ ] Filter by specific type returns only matching events
- [ ] Events are sorted newest-first
- [ ] Stats.total matches event count
- [ ] Stats.byType counts each event type correctly
- [ ] All tests pass with `pnpm test:web`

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

| Wave | Tasks | Effort | Dependencies |
|------|-------|--------|--------------|
| 1 | T-01, T-02, T-03, T-04, T-05 | M, M, S, S, M (~8-14h) | none |
| 2 | T-06, T-07, T-08 | S, M, L (~7-13h) | Wave 1 |
| 3 | T-09, T-10, T-11, T-12, T-13 | S, S, S, S, S (~5-10h) | Wave 2 |
| 4 | T-14, T-15 | M, L (~6-12h) | Waves 2+3 |
| 5 | T-16 | S (~1-2h) | Wave 4 |
| **Total** | **16 tasks** | **~26-38h** | |
