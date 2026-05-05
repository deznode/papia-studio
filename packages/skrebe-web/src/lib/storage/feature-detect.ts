/**
 * Returns true when the File System Access API is available on `window`.
 *
 * Used to gate filesystem-mode entry points (the "Open Folder" button on
 * `app/page.tsx`, the `MigrationPrompt`, etc.). On Firefox/Safari this
 * returns `false` and the UI falls back to IndexedDB-only mode with a
 * non-Chromium banner (per FR-7).
 *
 * Always SSR-safe: returns `false` when `window` is undefined.
 */
export function isFilesystemModeAvailable(): boolean {
  return typeof window !== "undefined" && "showDirectoryPicker" in window;
}
