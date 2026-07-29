/**
 * Convert a human-readable title into a filesystem-safe slug.
 *
 * Used by `FilesystemStorageAdapter` to derive `<slug>.md` filenames from
 * `bundle.meta.title`, and by `IndexedDBStorageAdapter.rename()` to derive
 * a new bundle id. Returns an empty string when the title contains no
 * salvageable characters (e.g. only punctuation or only diacritics that
 * normalize away) — callers decide the fallback (typically a nanoid).
 *
 * Rules:
 *  - Lowercase
 *  - Strip combining diacritics via NFKD normalization (so `Ção` → `cao`)
 *  - Collapse any non-`[a-z0-9]` run to a single `-`
 *  - Trim leading/trailing dashes
 *  - Cap at 80 characters (POSIX max-name is 255 but a sane editor limit
 *    keeps Finder/sidebar listings legible)
 *
 * Note: ALUPEC orthography forbids diacritics on its own, but operators
 * may type Portuguese-influenced titles ("Brava — Manhã"); strip-and-
 * normalize is the friendly path rather than rejecting the title.
 */
export function slugifyTitle(title: string): string {
  return title
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}
