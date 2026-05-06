/**
 * Per-tab session state for the project file tree.
 *
 * When the user switches between files in `<FileTree/>`, we want the cursor
 * position and scroll offset of the previously-active file to be restored
 * the next time they switch back. This module owns a single in-memory
 * `Map<filePath, SessionState>` scoped to the current tab — no persistence,
 * no cross-tab sharing, no localStorage.
 *
 * Per Q3 (spec 036, 2026-05-06): cursor + scroll only. Per-file undo history
 * is intentionally out of scope; closing the tab or reloading the page resets
 * every file's session state. The session map lives in module scope so every
 * component in the app sees the same view.
 *
 * Paths are POSIX-style, relative to the project root, and treated as opaque
 * keys — no normalization. Callers must agree on the same path representation
 * (the FS adapter's `FileNode.path` is the canonical source).
 */
export interface SessionState {
  /** CodeMirror character offset into the document. */
  cursor: number;
  /** Vertical scroll offset of the editor's scroll parent in pixels. */
  scroll: number;
}

const sessionStates = new Map<string, SessionState>();

/**
 * Snapshot the cursor + scroll position for `path`. Overwrites any prior
 * snapshot under the same key. Call this immediately before switching away
 * from a file.
 */
export function captureSessionState(path: string, state: SessionState): void {
  sessionStates.set(path, { cursor: state.cursor, scroll: state.scroll });
}

/**
 * Read the most recent snapshot for `path`, or `null` if no snapshot exists
 * (file never opened in this tab, or session was cleared). Returns a fresh
 * object so callers can mutate without affecting the stored snapshot.
 */
export function restoreSessionState(path: string): SessionState | null {
  const snapshot = sessionStates.get(path);
  if (!snapshot) return null;
  return { cursor: snapshot.cursor, scroll: snapshot.scroll };
}

/**
 * Drop the snapshot for `path`. No-op if nothing was stored. Use when a file
 * is deleted or renamed so a stale cursor doesn't surface against a different
 * document later.
 */
export function clearSessionState(path: string): void {
  sessionStates.delete(path);
}

/**
 * Drop all snapshots. Test-only helper — production code never calls this
 * because the map naturally resets on page reload.
 */
export function __resetSessionStateForTests(): void {
  sessionStates.clear();
}
