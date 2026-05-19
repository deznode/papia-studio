/**
 * Glossary Marketplace — public surface (spec-043).
 *
 * Re-exports the type vocabulary, error family, and runtime helpers.
 * Schemas, validators, catalog client, and constants land in later
 * Wave-1 tasks (T-02..T-04, T-07).
 */

// Types: catalog index, manifest, glossary file, installed record
export type {
  IndexEntry,
  CatalogIndex,
  PresetDomain,
  PresetAuthor,
  PresetManifest,
  PresetPartOfSpeech,
  PresetEntryRegister,
  PresetGlossaryTarget,
  GlossaryFileEntry,
  PresetGlossaryFile,
  InstalledPreset,
  // Re-exported for convenience — canonical home is `dialect/mapping.ts`
  PresetDialect,
} from "./types.js";

// Typed errors (classes — exported as values + types)
export {
  MarketplaceError,
  CatalogUnavailableError,
  CatalogPayloadError,
  CatalogSchemaVersionError,
  CatalogParseError,
  CatalogIntegrityError,
  PresetValidationError,
} from "./types.js";

// Runtime helpers
export { presetDialectToDialect } from "./dialect-map.js";
export { adoptPresetEntry } from "./preset-glossary.js";
