/**
 * Glossary Marketplace — public surface (spec-043).
 *
 * Re-exports the type vocabulary, error family, runtime helpers,
 * validators, catalog client, and constants.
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

// Constants (spec-043 T-03 / T-07)
export {
  DEFAULT_CATALOG_URL,
  CATALOG_CACHE_TTL_MS,
  MAX_INDEX_BYTES,
  MAX_MANIFEST_BYTES,
  MAX_GLOSSARY_BYTES,
  ACCEPTABLE_CONTENT_TYPE_PREFIXES,
  CATALOG_SCHEMA_VERSION,
} from "./constants.js";

// Validators (spec-043 T-03) — Zod 4 z.fromJSONSchema with SHA-256 integrity
export type { MarketplaceValidators } from "./validators.js";
export { getValidators } from "./validators.js";

// Catalog client (spec-043 T-03)
export { fetchIndex } from "./catalog-client.js";

// Version comparison (spec-043 T-04)
export { hasUpdate, compareSemver } from "./version-compare.js";
