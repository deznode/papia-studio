/**
 * Dialect Mapping Utilities
 *
 * Provides type-safe conversion between the three dialect type systems:
 * - UI layer: DialectVariant ('Sotavento' | 'Barlavento')
 * - Linter layer: DialectPreference ('sotavento' | 'barlavento' | 'general')
 * - Wordlist layer: Dialect ('badiu' | 'sanpajudu' | 'common')
 *
 * Dialect mapping:
 * - Sotavento (UI) → sotavento (linter) → badiu (wordlist)
 * - Barlavento (UI) → barlavento (linter) → sanpajudu (wordlist)
 */

import type { DialectPreference } from "../alupec/types.js";
import type { WordEntry } from "../alupec/wordlist.js";

/** UI-facing dialect variant names (capitalized, geographic) */
export type DialectVariant = "Sotavento" | "Barlavento";

/** Wordlist dialect classification (linguistic terms) */
export type Dialect = "badiu" | "sanpajudu" | "common";

/**
 * Island-level dialect taxonomy used by the glossary marketplace catalog
 * (spec-043). Mirrors the enum in `papia-presets/schema/preset-manifest.schema.json`
 * and `glossary-entry.schema.json`. Distinct from `Dialect` — see
 * `marketplace/dialect-map.ts` for the mapping helper.
 */
export type PresetDialect =
  | "santiago"
  | "sao-vicente"
  | "fogo"
  | "santo-antao"
  | "brava"
  | "maio"
  | "boavista"
  | "sal"
  | "mixed";

/**
 * Convert UI variant to linter preference.
 *
 * @example
 * variantToPreference('Sotavento') // => 'sotavento'
 * variantToPreference('Barlavento') // => 'barlavento'
 */
export function variantToPreference(
  variant: DialectVariant
): DialectPreference {
  return variant === "Sotavento" ? "sotavento" : "barlavento";
}

/**
 * Convert linter preference to UI variant.
 * Note: 'general' preference returns 'Sotavento' as default.
 *
 * @example
 * preferenceToVariant('sotavento') // => 'Sotavento'
 * preferenceToVariant('barlavento') // => 'Barlavento'
 * preferenceToVariant('general') // => 'Sotavento' (default)
 */
export function preferenceToVariant(pref: DialectPreference): DialectVariant {
  return pref === "barlavento" ? "Barlavento" : "Sotavento";
}

/**
 * Get the wordlist dialects that match a linter preference.
 *
 * @example
 * preferenceToWordlistDialects('sotavento') // => ['badiu', 'common']
 * preferenceToWordlistDialects('barlavento') // => ['sanpajudu', 'common']
 * preferenceToWordlistDialects('general') // => ['badiu', 'sanpajudu', 'common']
 */
export function preferenceToWordlistDialects(
  pref: DialectPreference
): Dialect[] {
  switch (pref) {
    case "sotavento":
      return ["badiu", "common"];
    case "barlavento":
      return ["sanpajudu", "common"];
    case "general":
      return ["badiu", "sanpajudu", "common"];
  }
}

/**
 * Check if a wordlist dialect is compatible with a linter preference.
 *
 * @example
 * isDialectCompatible('badiu', 'sotavento') // => true
 * isDialectCompatible('sanpajudu', 'sotavento') // => false
 * isDialectCompatible('common', 'sotavento') // => true
 * isDialectCompatible('badiu', 'general') // => true
 */
export function isDialectCompatible(
  wordDialect: Dialect,
  preference: DialectPreference
): boolean {
  if (preference === "general") return true;
  if (wordDialect === "common") return true;
  return preferenceToWordlistDialects(preference).includes(wordDialect);
}

/**
 * Filter word entries by dialect preference.
 * Returns entries that match the preference (including 'common' entries).
 *
 * @example
 * filterByDialect(entries, 'sotavento')
 * // Returns entries with dialect 'badiu' or 'common'
 */
export function filterByDialect<T extends { dialect: Dialect }>(
  entries: T[],
  preference: DialectPreference
): T[] {
  if (preference === "general") {
    return entries;
  }

  const allowedDialects = preferenceToWordlistDialects(preference);
  return entries.filter((e) => allowedDialects.includes(e.dialect));
}

/**
 * Filter v2 WordEntry list by dialect preference.
 *
 * Per ADR-0011: an entry matches a preference if its parent dialect is in
 * the preference's allowed set OR if its dialect_variants contain a non-empty
 * bucket for any preference-allowed dialect.
 *
 * @example
 * filterWordEntriesByDialect(entries, 'sotavento')
 * // Returns entries with dialect 'badiu'/'common' OR with any badiu variants.
 */
export function filterWordEntriesByDialect(
  entries: WordEntry[],
  preference: DialectPreference
): WordEntry[] {
  if (preference === "general") {
    return entries;
  }

  const allowedDialects = preferenceToWordlistDialects(preference);
  return entries.filter((e) => {
    if (allowedDialects.includes(e.dialect)) return true;
    if (
      allowedDialects.includes("badiu") &&
      e.dialect_variants.badiu.length > 0
    )
      return true;
    if (
      allowedDialects.includes("sanpajudu") &&
      e.dialect_variants.sanpajudu.length > 0
    )
      return true;
    return false;
  });
}
