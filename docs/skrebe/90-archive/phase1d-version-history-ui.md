# Phase 1d: Version History UI — Implementation Plan

**Status:** Planned (not started)
**Completes:** Last Phase 1 item from `next-steps.md`
**Depends on:** Phase 0 (bundle schema, Dexie storage, CodeMirror editor) — all complete

## Overview

Add version history to Skrebe: snapshot creation on explicit save, a collapsible right panel for browsing versions with inline text diffs, version restore with confirmation, and version naming.

**Research:** `fast-diff` (1-2KB) for diffing, full snapshots (not diffs) for storage, IssuesPanel as structural precedent.

---

## Wave 1: Dependency

Install `fast-diff` in skrebe-web.

**File:** `packages/skrebe-web/package.json` — add `"fast-diff": "^1.3.0"` to dependencies
**Run:** `pnpm install`

No changes to `text-core` — `Version` type already has the right shape (types.ts:123-138).

---

## Wave 2: Version Storage Helpers

**New file:** `packages/skrebe-web/src/lib/storage/versions.ts`

Pure functions following the `addReviewEvent` pattern from `bundles.ts:141-156`:

| Function                                    | Purpose                                                                          |
| ------------------------------------------- | -------------------------------------------------------------------------------- |
| `createVersion(bundle, message?)`           | Snapshot current source+target into new Version, return updated bundle           |
| `renameVersion(bundle, versionId, message)` | Set/update message on a version (makes it "named")                               |
| `restoreVersion(bundle, versionId)`         | Create safety snapshot of current state, then replace source+target from version |
| `deleteVersion(bundle, versionId)`          | Remove a version                                                                 |
| `pruneVersions(bundle, maxAgeDays=30)`      | Remove unnamed auto-snapshots older than cutoff; named versions kept forever     |
| `hasContentChanged(bundle)`                 | Compare current text to latest version's snapshot; skip snapshot if identical    |

All functions are immutable — they return a new `DocumentBundle`. Uses `nanoid()` for version IDs (same as bundles.ts).

---

## Wave 3: useVersionHistory Hook

**New file:** `packages/skrebe-web/src/hooks/useVersionHistory.ts`

Follows `useAutosave` (state + refs + callbacks) and `useAnnotations` (memoized computation) patterns.

**State:** `selectedVersionId: string | null`

**Memoized values:**

- `versions` — `bundle.versions` in reverse chronological order
- `targetDiff` — `fast-diff(selectedVersion.snapshot.target, bundle.target.text)` when a version is selected
- `sourceDiff` — same for source

**Actions:** `createSnapshot`, `renameVersion`, `restoreVersion`, `deleteVersion`, `selectVersion`

**Type export:** `DiffSegment = [type: -1 | 0 | 1, text: string]`

---

## Wave 4: UI Components

Four new components, all in `packages/skrebe-web/src/components/`:

### 4a. `VersionRow.tsx`

Clickable row (follows `IssueRow` pattern): dot indicator + label + timestamp + hover actions (rename, restore, delete). Named versions get a blue dot; auto-saves get a gray dot. Inline rename input on click.

### 4b. `InlineDiff.tsx`

Renders `DiffSegment[]` using semantic HTML: `<del>` (red bg) for deletions, `<ins>` (green bg) for insertions, `<span>` for equal. Uses design system tokens (`--destructive`, `--success`). Max height 160px with overflow scroll.

### 4c. `RestoreDialog.tsx`

Lightweight overlay: "Restore Version?" with version label/timestamp, note that current work is saved as snapshot first, Cancel + Restore buttons. No modal library — simple fixed overlay.

### 4d. `VersionHistoryPanel.tsx` + `VersionHistoryToggle`

Mirrors `IssuesPanel.tsx` structure exactly:

- `<aside>` with `w-80` when expanded, `w-0` when collapsed
- Header: "History" label + count badge + snapshot button + close button
- Diff viewer section (when a version is selected): InlineDiff for target + source
- Scrollable version list (VersionRow items)
- Footer: version count + keyboard shortcut hint (`⌘+Shift+H`)
- RestoreDialog managed internally via `restoreTarget` state

`VersionHistoryToggle`: floating button when collapsed (like `IssuesPanelToggle` at page.tsx:359), positioned below the issues toggle.

---

## Wave 5: Editor Page Integration

**Modify:** `packages/skrebe-web/src/app/editor/[id]/page.tsx`

### 5a. Mutual panel exclusivity

Replace line 38 (`isIssuesPanelExpanded` boolean) with:

```typescript
type RightPanel = "none" | "issues" | "history";
const [activeRightPanel, setActiveRightPanel] = useState<RightPanel>("none");
```

Derive `isIssuesPanelExpanded` and `isVersionHistoryExpanded` from it. Update all 4 references to `setIsIssuesPanelExpanded` (line 38 init, line 240 Cmd+Shift+M handler, line 325 IssuesPanel prop, line 362 IssuesPanelToggle prop).

### 5b. Add useVersionHistory hook

After `useAnnotations` (line 110), wire `useVersionHistory({ bundle, onBundleChange: setBundle })`.

### 5c. Version creation on explicit save

Wrap `triggerSave` — when user presses Cmd+S / clicks Save, call `createSnapshot()` before `triggerSave()`. The `useAutosave` hook reads `dataRef.current` which updates synchronously from `setBundle`, so the version-augmented bundle is picked up correctly.

### 5d. Prune on load

In the bundle load effect (line 62), after `setBundle(loaded)`, call `pruneVersions(loaded)` and persist if any versions were removed.

### 5e. Keyboard shortcut

Add `Cmd/Ctrl+Shift+H` handler in the keyboard effect (line 223) to toggle version history panel.

### 5f. Layout JSX

Add `<VersionHistoryPanel>` after `<IssuesPanel>` inside the `<div className="flex-1 flex overflow-hidden">` (line 312).
Add `<VersionHistoryToggle>` after `<IssuesPanelToggle>` outside `<main>` (line 359).

### 5g. Header (optional)

Add a clock/history icon button to `packages/skrebe-web/src/components/Header.tsx` for discoverability. Accepts `onToggleHistory` prop.

---

## File Summary

| Wave | File                                                         | Action                           |
| ---- | ------------------------------------------------------------ | -------------------------------- |
| 1    | `packages/skrebe-web/package.json`                           | Modify — add fast-diff           |
| 2    | `packages/skrebe-web/src/lib/storage/versions.ts`            | **New**                          |
| 3    | `packages/skrebe-web/src/hooks/useVersionHistory.ts`         | **New**                          |
| 4a   | `packages/skrebe-web/src/components/VersionRow.tsx`          | **New**                          |
| 4b   | `packages/skrebe-web/src/components/InlineDiff.tsx`          | **New**                          |
| 4c   | `packages/skrebe-web/src/components/RestoreDialog.tsx`       | **New**                          |
| 4d   | `packages/skrebe-web/src/components/VersionHistoryPanel.tsx` | **New**                          |
| 5    | `packages/skrebe-web/src/app/editor/[id]/page.tsx`           | Modify — integration             |
| 5g   | `packages/skrebe-web/src/components/Header.tsx`              | Modify — optional history button |

---

## Key Design Decisions

- **`fast-diff` over `diff-match-patch`**: 1-2KB vs 20KB bundle, 4.2x faster, optimized for natural language (not code). Sufficient for our use case.
- **Full snapshots, not diffs**: At 10K-word doc scale (~40KB per snapshot), 100 versions = 4MB — well within IndexedDB limits. Simpler restoration, no reconstruction overhead.
- **Mutual panel exclusivity**: Only one right panel (Issues or History) visible at a time. Content-first philosophy — minimize chrome.
- **Safety-first restore**: Always creates a "Before restore" snapshot before reverting content. Users can never lose work through restore.
- **Named vs unnamed versions**: Versions with a `message` are "named" and exempt from pruning. Auto-snapshots (no message) pruned after 30 days.
- **No CM6 merge extension for MVP**: Custom InlineDiff with `fast-diff` is lighter and sufficient for prose. `@codemirror/merge` can be added later for side-by-side view.

---

## Verification

1. **Build:** `pnpm build:web` succeeds
2. **Dev:** `pnpm dev:web` — editor loads without errors
3. **Create snapshot:** Press Cmd+S → open History panel (Cmd+Shift+H) → version appears with "Auto-save" label and timestamp
4. **No-op snapshot:** Press Cmd+S twice without editing → only one version created (hasContentChanged guard)
5. **Inline diff:** Click a version in the list → diff viewer shows deletions (red) and insertions (green) comparing that version to current text
6. **Name a version:** Hover a version row → click pencil → type name → Enter → version shows the name, dot turns blue
7. **Restore:** Click restore on a version → dialog appears → confirm → text reverts, "Before restore" safety snapshot created
8. **Panel exclusivity:** Open Issues (Cmd+Shift+M) → open History (Cmd+Shift+H) → Issues panel closes, History opens
9. **Prune:** Manually set a version timestamp >30 days old in IndexedDB → reload → unnamed version removed, named version kept
10. **Lint:** `pnpm lint` passes

---

## Research References

Research cached at `~/.claude/plugins/research/entries/version-history-ui-patterns/`:

- Text diffing library comparison (fast-diff, diff-match-patch, jsdiff)
- Version history UX patterns (Google Docs, Notion, Figma, Obsidian)
- IndexedDB/Dexie storage strategies for versioning
- React diff rendering component options
- CodeMirror 6 merge/diff extension capabilities
