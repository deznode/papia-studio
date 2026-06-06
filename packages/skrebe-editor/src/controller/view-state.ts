/**
 * View-state read/write helpers for the imperative `SkrebeEditorHandle`
 * (spec 051, T-14 / FR-003 / Q8).
 *
 * The host's `useAutosaveOnSwitch` captures `getViewState()` before switching
 * documents and restores it with `setViewState()` after. Per Q8 the shape is
 * per-pane `{ cursor, scrollTop }`; proofread-overlay state is intentionally
 * excluded (it re-derives on remount via the viewEpoch bump).
 *
 * Extracted from the component so the round-trip invariant is unit-testable
 * against a minimal fake view, with no CodeMirror mount.
 */

import type { EditorView } from "@codemirror/view";
import type { EditorViewState, PaneViewState } from "../types";
import type { EditorHandle } from "../components/Editor";

/** The subset of the CM6 `EditorView` surface the helpers touch. */
export type ViewStateView = Pick<
  EditorView,
  "state" | "scrollDOM" | "dispatch"
>;

/** Read cursor offset + scroll position from a CM6 view. */
export function readPaneViewState(
  view: ViewStateView | null | undefined
): PaneViewState | null {
  if (!view) return null;
  return {
    cursor: view.state.selection.main.head,
    scrollTop: view.scrollDOM.scrollTop,
  };
}

/**
 * Restore cursor offset + scroll position onto a CM6 view. Cursor is clamped to
 * the current document length so a restore after an external edit can't throw.
 * A `null` target pane (e.g. monolingual mode has no source pane) is a no-op.
 */
export function writePaneViewState(
  view: ViewStateView | null | undefined,
  state: PaneViewState | null
): void {
  if (!view || !state) return;
  const docLength = view.state.doc.length;
  const cursor = Math.max(0, Math.min(state.cursor, docLength));
  // Only dispatch if the selection actually moves — keeps the restore a no-op
  // on the view when nothing changed (round-trip invariant).
  if (view.state.selection.main.head !== cursor) {
    view.dispatch({ selection: { anchor: cursor } });
  }
  view.scrollDOM.scrollTop = state.scrollTop;
}

/** Compose both panes into an `EditorViewState` (FR-003). */
export function getEditorViewState(
  sourceView: ViewStateView | null | undefined,
  targetView: ViewStateView | null | undefined
): EditorViewState {
  return {
    source: readPaneViewState(sourceView),
    target: readPaneViewState(targetView),
  };
}

/** Restore both panes from an `EditorViewState` (FR-003). */
export function setEditorViewState(
  sourceView: ViewStateView | null | undefined,
  targetView: ViewStateView | null | undefined,
  state: EditorViewState
): void {
  writePaneViewState(sourceView, state.source);
  writePaneViewState(targetView, state.target);
}

/** Resolve the live CM6 view from an `EditorHandle` ref value. */
export function viewFromHandle(
  handle: EditorHandle | null | undefined
): EditorView | null {
  return handle?.getView() ?? null;
}
