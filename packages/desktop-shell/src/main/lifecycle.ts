/**
 * Shared quit state (ADR-0027 Phase 1, Wave 3).
 *
 * The window's `close` handler hides-to-tray instead of destroying the window
 * (FR-006), so we need an explicit "the user really wants to quit" flag that the
 * tray's Quit item and `before-quit` set. Without it there is no way to tell a
 * close-to-hide from a genuine quit.
 */
let quitting = false;

/** Mark that the app is genuinely quitting (tray Quit / `before-quit`). */
export function markQuitting(): void {
  quitting = true;
}

/** True once a real quit has been requested. */
export function isQuitting(): boolean {
  return quitting;
}
