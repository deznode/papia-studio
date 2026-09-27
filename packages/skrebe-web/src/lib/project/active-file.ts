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
import { parseSkrebeEditorUrl } from "@papia/text-core";
import { isLocale } from "@/i18n/routing";

const ACTIVE_FILE_PARAM = "file";

/**
 * The current URL with its locale segment removed: `/kea/editor/x?file=…`
 * becomes `/editor/x?file=…`.
 *
 * The `/kea` prefix is app routing (`localePrefix: "as-needed"`), not part of
 * the deep-link contract `parseSkrebeEditorUrl` validates — CLI links are
 * always unprefixed. Without this, every Kriolu editor URL failed the parser's
 * `^/editor/` anchor, so FS mode ignored `?file=` and fell back to a root-level
 * `load(bundleId)`: a nested file opened as "Document not found", or as a
 * root-level namesake.
 */
function withoutLocalePrefix(href: string): URL {
  const url = new URL(href);
  const first = url.pathname.split("/")[1];
  if (isLocale(first)) {
    url.pathname = url.pathname.slice(first.length + 1) || "/";
  }
  return url;
}

/**
 * Read the active file path from the current URL via `parseSkrebeEditorUrl`.
 * Returns `null` when the URL is not a canonical `/editor/<basename>` shape
 * (e.g. /settings, /papia, homepage) or when `?file=` is absent/empty —
 * caller renders a "no file selected" state. The parser handles trimming
 * and empty-string normalization; non-editor routes throw and we fall
 * through to `null` so unrelated routes calling this helper don't crash.
 * A locale prefix (`/kea/editor/…`) is stripped first; see
 * `withoutLocalePrefix`.
 */
export function getActiveFile(): string | null {
  if (typeof window === "undefined") return null;
  const url = withoutLocalePrefix(window.location.href);
  try {
    const parsed = parseSkrebeEditorUrl(url.href);
    return parsed.filePath ?? null;
  } catch (err) {
    // Non-editor route (e.g. /settings, /papia) — expected, stay quiet.
    // Malformed /editor/... URL (e.g. Wave C CLI emitting a bad basename) —
    // dev-only warn so the silent "no file selected" degradation is visible
    // during integration. Production stays quiet on both.
    if (
      process.env.NODE_ENV !== "production" &&
      url.pathname.startsWith("/editor/")
    ) {
      console.warn("[active-file] parseSkrebeEditorUrl failed", err);
    }
    return null;
  }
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
