/**
 * URL routing helpers for the project's active file in filesystem mode.
 *
 * Filesystem-mode editing is scoped to a granted `FileSystemDirectoryHandle`
 * that is non-serializable — it cannot be reconstructed from a URL alone.
 * We therefore use a `?file=<relative-path>` query param to identify which
 * file inside the active project the editor should display, and rely on the
 * surrounding `StorageModeProvider` to ensure a folder is granted before any
 * file is opened. Direct URL hits with no granted handle fall back to the
 * home page where the user can re-grant the folder (mirrors the spec 035
 * pattern).
 *
 * Updates use `history.replaceState` so file switches don't pollute the
 * browser back stack — the back button should leave the project, not walk
 * through every file the user touched.
 */
const ACTIVE_FILE_PARAM = "file";

/**
 * Read the active file path from `window.location.search`. Returns `null`
 * when the param is absent or empty (caller renders a "no file selected"
 * state). Trims whitespace so a stray space in a hand-edited URL doesn't
 * crash the editor.
 */
export function getActiveFile(): string | null {
  if (typeof window === "undefined") return null;
  const value = new URLSearchParams(window.location.search).get(
    ACTIVE_FILE_PARAM
  );
  if (value === null) return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

/**
 * Update the URL's `?file=` param to `path` without reloading the page or
 * pushing a new history entry. Other query params are preserved. Path is
 * encoded so spaces and special characters in `drafts/My File.md` round-trip
 * correctly through `getActiveFile()`.
 */
export function setActiveFile(path: string): void {
  if (typeof window === "undefined") return;
  const url = new URL(window.location.href);
  url.searchParams.set(ACTIVE_FILE_PARAM, path);
  window.history.replaceState(null, "", url);
}

/**
 * Remove the `?file=` param from the URL. Other query params are preserved.
 * No-op when the param is already absent (avoids a no-change history entry).
 */
export function clearActiveFile(): void {
  if (typeof window === "undefined") return;
  const url = new URL(window.location.href);
  if (!url.searchParams.has(ACTIVE_FILE_PARAM)) return;
  url.searchParams.delete(ACTIVE_FILE_PARAM);
  window.history.replaceState(null, "", url);
}
