# Version History UI — Tasks

## Dependency Graph

```mermaid
graph TD
    subgraph Wave1["Wave 1 - Dependency"]
        T-01["T-01: Install fast-diff"]
    end
    subgraph Wave2["Wave 2 - Storage"]
        T-02["T-02: Version storage helpers"]
    end
    subgraph Wave3["Wave 3 - Hook"]
        T-03["T-03: useVersionHistory hook"]
    end
    subgraph Wave4["Wave 4 - Components"]
        T-04["T-04: VersionRow"]
        T-05["T-05: InlineDiff"]
        T-06["T-06: RestoreDialog"]
        T-07["T-07: VersionHistoryPanel"]
    end
    subgraph Wave5["Wave 5 - Integration"]
        T-08["T-08: Editor page integration"]
        T-09["T-09: Header history button"]
    end

    T-01 --> T-02
    T-02 --> T-03
    T-01 --> T-03
    T-03 --> T-04
    T-03 --> T-05
    T-03 --> T-06
    T-04 --> T-07
    T-05 --> T-07
    T-06 --> T-07
    T-07 --> T-08
    T-07 --> T-09
```

---

## T-01: Install fast-diff dependency

**Type**: task
**Priority**: P1
**Effort**: S
**Dependencies**: none
**Wave**: 1
**Files**: `packages/skrebe-web/package.json`

### Description

Add `fast-diff` to skrebe-web dependencies and install.

### Acceptance Criteria

- [x] `fast-diff` added to `packages/skrebe-web/package.json` dependencies
- [x] `pnpm install` completes successfully
- [x] Import resolves: `import diff from 'fast-diff'`

### Technical Notes

- fast-diff: `^1.3.0`
- No type declarations needed (ships with types)

---

## T-02: Version storage helpers

**Type**: feature
**Priority**: P1
**Effort**: M
**Dependencies**: T-01
**Wave**: 2
**Files**: `packages/skrebe-web/src/lib/storage/versions.ts`

### Description

Create pure immutable functions for version CRUD operations, following the `addReviewEvent` pattern from `bundles.ts:141-156`.

### Acceptance Criteria

- [x] `createVersion(bundle, message?)` — snapshots source+target, returns new bundle with version appended
- [x] `renameVersion(bundle, versionId, message)` — sets message on a version
- [x] `restoreVersion(bundle, versionId)` — creates safety snapshot, replaces source+target from version
- [x] `deleteVersion(bundle, versionId)` — removes a version
- [x] `pruneVersions(bundle, maxAgeDays=30)` — removes unnamed versions older than cutoff; named kept
- [x] `hasContentChanged(bundle)` — compares current text to latest version's snapshot; returns boolean
- [x] All functions return new `DocumentBundle` (immutable)
- [x] Uses `nanoid()` for version IDs

### Technical Notes

- Follow exact pattern from `addReviewEvent` in `bundles.ts:141-156`
- `restoreVersion` must call `createVersion` internally to create safety snapshot before restoring
- `pruneVersions` checks `message` field to distinguish named vs unnamed versions

---

## T-03: useVersionHistory hook

**Type**: feature
**Priority**: P1
**Effort**: M
**Dependencies**: T-01, T-02
**Wave**: 3
**Files**: `packages/skrebe-web/src/hooks/useVersionHistory.ts`

### Description

React hook managing version history state, memoized diff computation, and action callbacks.

### Acceptance Criteria

- [x] State: `selectedVersionId: string | null`
- [x] Memoized `versions` — `bundle.versions` in reverse chronological order
- [x] Memoized `targetDiff` — `fast-diff(selectedVersion.snapshot.target, bundle.target.text)` when version selected
- [x] Memoized `sourceDiff` — same for source
- [x] Actions: `createSnapshot`, `renameVersion`, `restoreVersion`, `deleteVersion`, `selectVersion`
- [x] Exports `DiffSegment` type: `[type: -1 | 0 | 1, text: string]`
- [x] Hook accepts `{ bundle, onBundleChange }` props

### Technical Notes

- Follow `useAnnotations` pattern: state + refs + memoized computation
- Diff computation only runs when `selectedVersionId` or bundle text changes
- Actions call version storage helpers and propagate via `onBundleChange`

---

## T-04: VersionRow component

**Type**: feature
**Priority**: P1
**Effort**: M
**Dependencies**: T-03
**Wave**: 4
**Files**: `packages/skrebe-web/src/components/VersionRow.tsx`

### Description

Clickable list item for version history, following `IssueRow` layout pattern.

### Acceptance Criteria

- [x] Dot indicator: blue for named versions, gray for auto-saves
- [x] Label: version message or "Auto-save" fallback
- [x] Relative timestamp display (e.g., "2 hours ago")
- [x] Hover reveals action buttons: rename (pencil), restore (clock), delete (trash)
- [x] Inline rename: clicking pencil shows text input, Enter confirms, Escape cancels
- [x] Selected state highlighting (like IssueRow's `isActive`)
- [x] Keyboard accessible (tabIndex, Enter/Space handlers)

### Technical Notes

- Mirror `IssueRow` component structure (role="button", tabIndex, onKeyDown)
- Use `Date` relative formatting or simple helper
- Rename uses local state for edit mode

---

## T-05: InlineDiff component

**Type**: feature
**Priority**: P1
**Effort**: S
**Dependencies**: T-03
**Wave**: 4
**Files**: `packages/skrebe-web/src/components/InlineDiff.tsx`

### Description

Renders `DiffSegment[]` as inline HTML with semantic elements and design system colors.

### Acceptance Criteria

- [x] Renders `<del>` elements with red background for deletions (`--destructive` token)
- [x] Renders `<ins>` elements with green background for insertions (`--success` token)
- [x] Renders `<span>` elements for equal text
- [x] Max height 160px with overflow-y scroll
- [x] Handles empty diff array (no changes message)
- [x] Accessible: `<del>` and `<ins>` are semantic HTML

### Technical Notes

- DiffSegment type: `[type: -1 | 0 | 1, text: string]` where -1=delete, 0=equal, 1=insert
- Use `oklch` design tokens: `bg-destructive/10`, `bg-success/10` for subtle backgrounds

---

## T-06: RestoreDialog component

**Type**: feature
**Priority**: P1
**Effort**: S
**Dependencies**: T-03
**Wave**: 4
**Files**: `packages/skrebe-web/src/components/RestoreDialog.tsx`

### Description

Lightweight confirmation overlay for version restore action.

### Acceptance Criteria

- [x] Shows "Restore Version?" title
- [x] Displays version label and timestamp
- [x] Notes that current work is saved as snapshot first
- [x] Cancel button dismisses dialog
- [x] Restore button triggers restore action
- [x] Fixed overlay with backdrop
- [x] Escape key dismisses dialog

### Technical Notes

- No modal library — simple `fixed inset-0` overlay with centered card
- Focus trap not required for MVP (single Cancel/Restore choice)
- Uses `z-50` to overlay above panel content

---

## T-07: VersionHistoryPanel + Toggle

**Type**: feature
**Priority**: P1
**Effort**: L
**Dependencies**: T-04, T-05, T-06
**Wave**: 4
**Files**: `packages/skrebe-web/src/components/VersionHistoryPanel.tsx`

### Description

Collapsible right panel and floating toggle, mirroring `IssuesPanel.tsx` structure exactly.

### Acceptance Criteria

- [x] `<aside>` with `w-80` expanded / `w-0` collapsed with transition
- [x] Header: "History" label + count badge + snapshot button + close button
- [x] Diff viewer section: InlineDiff for target + source (when version selected)
- [x] Scrollable version list with VersionRow items
- [x] Footer: version count + keyboard shortcut hint (Cmd+Shift+H)
- [x] RestoreDialog managed internally via `restoreTarget` state
- [x] Empty state when no versions exist
- [x] `VersionHistoryToggle`: floating button when collapsed, positioned below issues toggle

### Technical Notes

- Copy IssuesPanel structure: aside → header → content → footer
- Toggle positioned at `right-4 top-1/2 translate-y-4` (offset from issues toggle)
- Snapshot button in header uses `createSnapshot` action from hook

---

## T-08: Editor page integration

**Type**: feature
**Priority**: P1
**Effort**: L
**Dependencies**: T-07
**Wave**: 5
**Files**: `packages/skrebe-web/src/app/editor/[id]/page.tsx`

### Description

Integrate version history into the editor page: mutual panel exclusivity, hook wiring, keyboard shortcuts, save integration, prune on load, layout changes.

### Acceptance Criteria

- [x] `RightPanel` union type replaces `isIssuesPanelExpanded` boolean
- [x] Derived booleans: `isIssuesPanelExpanded`, `isVersionHistoryExpanded`
- [x] All 4 references to `setIsIssuesPanelExpanded` updated
- [x] `useVersionHistory` hook wired after `useAnnotations`
- [x] Cmd+S creates snapshot before `triggerSave()`
- [x] `pruneVersions` called on bundle load, persists if changed
- [x] Cmd+Shift+H toggles version history panel
- [x] `<VersionHistoryPanel>` added after `<IssuesPanel>` in layout
- [x] `<VersionHistoryToggle>` added after `<IssuesPanelToggle>`
- [x] Panel exclusivity: opening one closes the other

### Technical Notes

- Replace line 38 `isIssuesPanelExpanded` with `activeRightPanel` state
- Derive: `const isIssuesPanelExpanded = activeRightPanel === 'issues'`
- Update: line 240 (Cmd+Shift+M handler), line 325 (IssuesPanel prop), line 362 (toggle prop)
- Version creation: wrap the Cmd+S handler or onSave callback
- Prune: in bundle load effect (line 62), after `setBundle(loaded)`

---

## T-09: Header history button

**Type**: feature
**Priority**: P2
**Effort**: S
**Dependencies**: T-07
**Wave**: 5
**Files**: `packages/skrebe-web/src/components/Header.tsx`

### Description

Add clock/history icon button to Header for version history discoverability.

### Acceptance Criteria

- [x] Clock icon button in header toolbar (right side, before save button)
- [x] Clicking toggles version history panel
- [x] Accepts `onToggleHistory` prop
- [x] Follows existing button styling pattern from Header

### Technical Notes

- Add after "Check my Kriolu" button, before save status indicators
- Use clock SVG icon matching existing icon style

---

## Summary

| Task                          | Wave | Type    | Priority | Effort | Dependencies     |
| ----------------------------- | ---- | ------- | -------- | ------ | ---------------- |
| T-01: Install fast-diff       | 1    | task    | P1       | S      | none             |
| T-02: Version storage helpers | 2    | feature | P1       | M      | T-01             |
| T-03: useVersionHistory hook  | 3    | feature | P1       | M      | T-01, T-02       |
| T-04: VersionRow              | 4    | feature | P1       | M      | T-03             |
| T-05: InlineDiff              | 4    | feature | P1       | S      | T-03             |
| T-06: RestoreDialog           | 4    | feature | P1       | S      | T-03             |
| T-07: VersionHistoryPanel     | 4    | feature | P1       | L      | T-04, T-05, T-06 |
| T-08: Editor page integration | 5    | feature | P1       | L      | T-07             |
| T-09: Header history button   | 5    | feature | P2       | S      | T-07             |

**Total:** 9 tasks across 5 waves
