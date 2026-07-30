# Version History UI — Architecture Plan

**Feature:** Version History UI for Skrebe
**Approach:** Follow spec wave architecture — pragmatic balance of reuse + creation

---

## Architecture Overview

```
┌─────────────────────────────────────────────────────┐
│                   Editor Page                        │
│  ┌──────────┐  ┌────────────┐  ┌──────────────────┐ │
│  │ Sidebar   │  │ EditorView │  │ Right Panel      │ │
│  │           │  │            │  │ (Issues | History)│ │
│  │           │  │            │  │                  │ │
│  └──────────┘  └────────────┘  └──────────────────┘ │
│  activeRightPanel: 'none' | 'issues' | 'history'    │
└─────────────────────────────────────────────────────┘
```

### Data Flow

```
User presses Cmd+S
  → createVersion(bundle) [versions.ts]
  → setBundle(updatedBundle)
  → useAutosave picks up new bundle → saveBundle() → IndexedDB

User clicks version in panel
  → useVersionHistory.selectVersion(id)
  → memoized diff: fast-diff(version.snapshot.target, bundle.target.text)
  → InlineDiff renders DiffSegment[]

User clicks restore
  → RestoreDialog shown
  → restoreVersion(bundle, versionId) [versions.ts]
    → creates safety snapshot first
    → replaces source + target text
  → setBundle(restoredBundle) → autosave
```

---

## Implementation Waves

### Wave 1: Dependency

- Install `fast-diff` in skrebe-web

### Wave 2: Version Storage Helpers

- **New file:** `packages/skrebe-web/src/lib/storage/versions.ts`
- Pure immutable functions: createVersion, renameVersion, restoreVersion, deleteVersion, pruneVersions, hasContentChanged
- Follows `addReviewEvent` pattern from `bundles.ts:141-156`

### Wave 3: useVersionHistory Hook

- **New file:** `packages/skrebe-web/src/hooks/useVersionHistory.ts`
- State: selectedVersionId
- Memoized: versions (reverse chronological), targetDiff, sourceDiff
- Actions: createSnapshot, renameVersion, restoreVersion, deleteVersion, selectVersion

### Wave 4: UI Components

- **4a:** `VersionRow.tsx` — clickable row with dot indicator, label, timestamp, hover actions
- **4b:** `InlineDiff.tsx` — renders DiffSegment[] with del/ins/span elements
- **4c:** `RestoreDialog.tsx` — lightweight fixed overlay, Cancel + Restore buttons
- **4d:** `VersionHistoryPanel.tsx` + `VersionHistoryToggle` — mirrors IssuesPanel structure

### Wave 5: Editor Page Integration

- **5a:** Replace boolean panel state with `RightPanel` union type
- **5b:** Wire useVersionHistory hook
- **5c:** Snapshot on explicit save (Cmd+S)
- **5d:** Prune on bundle load
- **5e:** Keyboard shortcut (Cmd+Shift+H)
- **5f:** Layout JSX additions
- **5g:** Header history button (optional)

---

## Key Design Decisions

| Decision         | Choice                        | Rationale                                                                 |
| ---------------- | ----------------------------- | ------------------------------------------------------------------------- |
| Diff library     | `fast-diff`                   | 1-2KB vs 20KB (diff-match-patch), 4.2x faster, natural language optimized |
| Storage model    | Full snapshots                | Simple restore, no reconstruction overhead, 4MB for 100 versions is fine  |
| Panel model      | Mutual exclusivity            | Content-first philosophy, prevents UI clutter                             |
| Restore safety   | Auto-snapshot before restore  | Zero data loss guarantee                                                  |
| Pruning strategy | 30-day unnamed, named forever | Balance between storage and history preservation                          |

---

## Files Modified/Created

| File                                                         | Action                 | Wave |
| ------------------------------------------------------------ | ---------------------- | ---- |
| `packages/skrebe-web/package.json`                           | Modify (add fast-diff) | 1    |
| `packages/skrebe-web/src/lib/storage/versions.ts`            | **Create**             | 2    |
| `packages/skrebe-web/src/hooks/useVersionHistory.ts`         | **Create**             | 3    |
| `packages/skrebe-web/src/components/VersionRow.tsx`          | **Create**             | 4    |
| `packages/skrebe-web/src/components/InlineDiff.tsx`          | **Create**             | 4    |
| `packages/skrebe-web/src/components/RestoreDialog.tsx`       | **Create**             | 4    |
| `packages/skrebe-web/src/components/VersionHistoryPanel.tsx` | **Create**             | 4    |
| `packages/skrebe-web/src/app/editor/[id]/page.tsx`           | Modify                 | 5    |
| `packages/skrebe-web/src/components/Header.tsx`              | Modify                 | 5    |

---

## Reuse Summary

- **REUSE:** Version type, IssuesPanel pattern, IssuesBadge, useAutosave, design tokens
- **ENHANCE:** Editor page layout, keyboard shortcuts, Header toolbar, bundle storage pattern
- **CREATE:** versions.ts, useVersionHistory.ts, 4 UI components, fast-diff integration
