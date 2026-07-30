# Version History UI — Spec

**Feature:** Version History UI for Skrebe
**Status:** Complete
**Source:** `docs/skrebe/90-archive/phase1d-version-history-ui.md`

---

## Functional Requirements

### FR-001: Version Snapshot Creation

**Description:** System creates a full snapshot (source + target text) when user explicitly saves (Cmd+S).
**Acceptance Criteria:**

- [x] Pressing Cmd+S creates a version snapshot before triggering autosave
- [x] Snapshot contains both source and target text at time of save
- [x] `hasContentChanged` guard prevents duplicate snapshots when content is identical to latest version
- [x] Snapshots use `nanoid()` for IDs and ISO 8601 timestamps

### FR-002: Version History Panel

**Description:** Collapsible right-side panel for browsing saved versions.
**Acceptance Criteria:**

- [x] Panel is `w-80` when expanded, `w-0` when collapsed with smooth transition
- [x] Header shows "History" label, version count badge, snapshot button, close button
- [x] Scrollable version list in reverse chronological order
- [x] Footer shows version count and keyboard shortcut hint (Cmd+Shift+H)
- [x] Mirrors IssuesPanel structural pattern

### FR-003: Inline Text Diff

**Description:** Character-level diff viewer comparing a selected version's snapshot to current text.
**Acceptance Criteria:**

- [x] Selecting a version shows inline diff for both source and target
- [x] Deletions displayed with red background (--destructive token)
- [x] Insertions displayed with green background (--success token)
- [x] Equal text displayed as plain spans
- [x] Max height 160px with overflow scroll
- [x] Uses `fast-diff` library for diffing

### FR-004: Version Restore

**Description:** Restore document content from a selected version with safety snapshot.
**Acceptance Criteria:**

- [x] Clicking restore opens confirmation dialog with version label/timestamp
- [x] Dialog notes that current work is saved as snapshot first
- [x] Confirming creates a "Before restore" safety snapshot, then reverts content
- [x] Cancel dismisses dialog without changes
- [x] No data loss possible through restore

### FR-005: Version Naming

**Description:** Users can assign names to versions for easy identification.
**Acceptance Criteria:**

- [x] Hover a version row reveals rename action (pencil icon)
- [x] Clicking pencil shows inline text input for version name
- [x] Enter confirms, Escape cancels
- [x] Named versions show blue dot indicator; auto-saves show gray dot
- [x] Named versions are exempt from pruning (FR-006)

### FR-006: Version Pruning

**Description:** Auto-cleanup of old unnamed versions on bundle load.
**Acceptance Criteria:**

- [x] On bundle load, unnamed auto-snapshots older than 30 days are removed
- [x] Named versions (with message) are kept forever regardless of age
- [x] Pruning persists the updated bundle if any versions were removed

### FR-007: Mutual Panel Exclusivity

**Description:** Only one right panel (Issues or History) visible at a time.
**Acceptance Criteria:**

- [x] Opening History panel closes Issues panel and vice versa
- [x] Uses `RightPanel` union type: `'none' | 'issues' | 'history'`
- [x] Toggle buttons derive expansion state from the union

### FR-008: Keyboard Shortcut

**Description:** Toggle version history panel via keyboard.
**Acceptance Criteria:**

- [x] Cmd/Ctrl+Shift+H toggles version history panel
- [x] Does not conflict with existing shortcuts (F8, Cmd+Shift+M, Cmd+Shift+K)

### FR-009: Header History Button (Optional)

**Description:** Clock/history icon in Header toolbar for discoverability.
**Acceptance Criteria:**

- [x] Button visible in header toolbar area
- [x] Clicking toggles version history panel
- [x] Uses `onToggleHistory` prop

---

## Constraints

- **Storage:** Full snapshots (~40KB/version at 10K words). 100 versions ≈ 4MB — within IndexedDB limits
- **Dependency:** `fast-diff` (1-2KB gzipped) — lightweight, natural-language optimized
- **Compatibility:** No changes to `text-core` types — `Version` interface already correct
- **Performance:** Diff computation memoized; only recompute on version selection or text change
- **Design:** Follows Obsidian Light + Linear design system tokens from globals.css
