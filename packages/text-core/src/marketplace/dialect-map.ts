/**
 * Dialect mapping helpers for the glossary marketplace (spec-043).
 *
 * The catalog schemas (`papia-presets/schema/*.json`) use island-level
 * dialect names; text-core's existing `Dialect` taxonomy groups them
 * into `badiu` (Sotavento islands), `sanpajudu` (Barlavento islands),
 * and `common`. Conversions only happen at the marketplace ↔ linter
 * boundary — the UI layer talks `PresetDialect`, the ALUPEC linter
 * talks `Dialect`.
 */

import type { Dialect, PresetDialect } from "../dialect/mapping.js";

/**
 * Map an island-level dialect to text-core's grouped `Dialect`.
 *
 * - Sotavento islands (`santiago`, `fogo`, `brava`, `maio`) → `badiu`
 * - Barlavento islands (`sao-vicente`, `santo-antao`, `sal`, `boavista`) → `sanpajudu`
 * - `mixed` → `common`
 */
export function presetDialectToDialect(dialect: PresetDialect): Dialect {
  switch (dialect) {
    case "santiago":
    case "fogo":
    case "brava":
    case "maio":
      return "badiu";
    case "sao-vicente":
    case "santo-antao":
    case "sal":
    case "boavista":
      return "sanpajudu";
    case "mixed":
      return "common";
  }
}
