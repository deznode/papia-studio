/**
 * Glossary Marketplace — runtime types (spec-043)
 *
 * Hand-authored to match the canonical JSON Schemas in
 * `packages/text-core/schemas/` (mirrored from `deznode/papia-presets`).
 * Runtime validation goes through `validators.ts` via Zod 4's
 * `z.fromJSONSchema()`; this file is the type-level contract.
 *
 * Per Resolved Decision 4 in spec.md: schemas drive runtime validation
 * only — these TS types are the source of truth at the type level.
 * Drift between the two is caught by:
 *   1. validator construction in `validators.ts` (missing/renamed schema
 *      fields fail `z.fromJSONSchema()` at module load), and
 *   2. the nightly `schema-drift.yml` CI job that diffs the mirrored
 *      schemas against canonical.
 */

import type { PresetDialect } from "../dialect/mapping.js";
import type { GlossaryEntry } from "../glossary.js";

// Re-export PresetDialect at the marketplace surface so callers don't
// need to reach into the dialect module for what is conceptually a
// marketplace concept.
export type { PresetDialect } from "../dialect/mapping.js";

// ---------------------------------------------------------------------
// Catalog index (top-level `index.json` on papia-presets)
// ---------------------------------------------------------------------

/**
 * A single preset's metadata as it appears in the catalog index.
 * Built by `papia-presets/scripts/build-index.ts` from the per-preset
 * `manifest.json` plus catalog-level annotations (`featured`,
 * `latestVersion`, raw URLs).
 */
export interface IndexEntry {
  id: string;
  name: string;
  nameKriolu?: string;
  description: string;
  domain: string;
  /** Latest published semver — note the index uses `latestVersion`, not `version`. */
  latestVersion: string;
  entryCount: number;
  dialects: PresetDialect[];
  sourceLanguage: "en" | "pt";
  targetLanguage: "kea";
  authors: Array<{ name: string; github?: string }>;
  /** Set by upstream CI from manifest validation. */
  alupecValidated: boolean;
  /** Surfaces in the marketplace "Recommended" rail; curated by maintainers. */
  featured: boolean;
  minSkrebeVersion?: string;
  tags: string[];
  /** Raw URL to the preset's `manifest.json`. */
  manifestUrl: string;
  /** Raw URL to the preset's `glossary.json`. */
  glossaryUrl: string;
  updatedAt: string;
}

/**
 * The catalog index shape served at `DEFAULT_CATALOG_URL`. Includes
 * `catalogName` and `catalogVersion` (present in the real `index.json`
 * but missing from the original spec draft).
 */
export interface CatalogIndex {
  schemaVersion: 1;
  generatedAt: string;
  catalogName: string;
  catalogVersion: string;
  domains: string[];
  presets: IndexEntry[];
}

// ---------------------------------------------------------------------
// Preset manifest (per-preset `manifest.json`)
// ---------------------------------------------------------------------

/**
 * Domain enum from preset-manifest.schema.json. Open string for forward
 * compatibility — upstream additions to the enum don't break us.
 */
export type PresetDomain =
  | "health"
  | "education"
  | "civic-government"
  | "religion"
  | "tech"
  | "agriculture"
  | "legal"
  | "business"
  | "music"
  | "sports"
  | "media"
  | "tourism"
  | "general"
  | "other"
  | (string & {});

export interface PresetAuthor {
  name: string;
  github?: string;
  email?: string;
  url?: string;
}

/**
 * Verbatim shape of a preset's `manifest.json` (per
 * `preset-manifest.schema.json`).
 */
export interface PresetManifest {
  schemaVersion: 1;
  id: string;
  name: string;
  nameKriolu?: string;
  description: string;
  domain: PresetDomain;
  /** Semver. Bump on every update. */
  version: string;
  license: "CC-BY-SA-4.0";
  entryCount: number;
  dialects?: PresetDialect[];
  sourceLanguage: "en" | "pt";
  targetLanguage: "kea";
  authors: PresetAuthor[];
  /** GitHub handles authorized to merge updates without separate review. */
  maintainers?: string[];
  sources: string[];
  /** Set by upstream CI, not the author. */
  alupecValidated?: boolean;
  /** ISO date (YYYY-MM-DD). */
  createdAt: string;
  /** ISO date (YYYY-MM-DD). */
  updatedAt: string;
  minSkrebeVersion?: string;
  tags?: string[];
}

// ---------------------------------------------------------------------
// Preset glossary file (per-preset `glossary.json`)
// ---------------------------------------------------------------------

/**
 * Part-of-speech values used by the catalog's `glossary-entry.schema.json`.
 * Note: this is a separate enum from text-core's `PartOfSpeech` (from
 * `alupec/wordlist.ts`) — values overlap but `'abbreviation'` is unique
 * to the preset schema and `'phrase'` lives here. Conversions, if needed,
 * happen at the adoption boundary in `preset-glossary.ts`.
 */
export type PresetPartOfSpeech =
  | "noun"
  | "verb"
  | "adjective"
  | "adverb"
  | "preposition"
  | "pronoun"
  | "conjunction"
  | "interjection"
  | "phrase"
  | "abbreviation";

export type PresetEntryRegister = "formal" | "neutral" | "informal" | "slang";

/**
 * A single target translation as serialized in a preset's `glossary.json`.
 * Richer than text-core's flat `string` target — carries dialect, register,
 * and an explicit `preferred` flag.
 */
export interface PresetGlossaryTarget {
  term: string;
  preferred?: boolean;
  dialect?: PresetDialect;
  register?: PresetEntryRegister;
}

/**
 * A single entry as it appears in a preset's `glossary.json`. Adopted into
 * text-core's `GlossaryEntry` via `adoptPresetEntry()`.
 */
export interface GlossaryFileEntry {
  /** Optional stable identifier. If omitted, the installer derives one. */
  id?: string;
  source: string;
  targets: PresetGlossaryTarget[];
  policy: "must" | "should" | "avoid";
  notes?: string;
  partOfSpeech?: PresetPartOfSpeech;
  context?: string;
}

/**
 * The full `glossary.json` file shape. `schemaVersion` is locked at 1
 * for forward-compatibility (bump triggers an "update Skrebe" prompt
 * rather than a silent failure).
 */
export interface PresetGlossaryFile {
  schemaVersion: 1;
  entries: GlossaryFileEntry[];
}

// ---------------------------------------------------------------------
// Installed preset record (Dexie `installedPresets` table, T-05)
// ---------------------------------------------------------------------

/**
 * Record stored in IndexedDB after a successful install. Self-contained
 * (full manifest + entries embedded) so that installed presets continue
 * to function even if the catalog goes offline or removes the preset.
 */
export interface InstalledPreset {
  /** Same as `manifest.id`; used as the Dexie primary key. */
  id: string;
  manifest: PresetManifest;
  /** Adopted entries — flat `targets[]` + carrier `targetMeta[]`. */
  entries: GlossaryEntry[];
  /** Epoch milliseconds when this record was written. */
  installedAt: number;
  /** Snapshot of `manifest.version` at install time, for update detection. */
  installedVersion: string;
}

// ---------------------------------------------------------------------
// Typed error family
// ---------------------------------------------------------------------

/**
 * Base class for all marketplace-originated errors. Subclasses enable
 * `instanceof` discrimination at error-handling sites (UI toasts,
 * structured logging, retry/cache fallback decisions).
 */
export class MarketplaceError extends Error {
  constructor(message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.name = this.constructor.name;
  }
}

/** Network failure / non-2xx response when fetching catalog or preset assets. */
export class CatalogUnavailableError extends MarketplaceError {}

/** Response exceeds size cap, or content-type is unexpected (e.g. `text/html`). */
export class CatalogPayloadError extends MarketplaceError {
  constructor(
    message: string,
    public readonly detail: {
      kind: "oversize" | "content-type";
      url: string;
      observed?: string | number;
      limit?: number;
    },
    options?: { cause?: unknown }
  ) {
    super(message, options);
  }
}

/** Catalog or preset declares a `schemaVersion` Skrebe doesn't know how to read. */
export class CatalogSchemaVersionError extends MarketplaceError {
  constructor(
    message: string,
    public readonly observed: number,
    public readonly expected: number
  ) {
    super(message);
  }
}

/** JSON parse failed, or Zod validation failed against the bundled schema. */
export class CatalogParseError extends MarketplaceError {
  constructor(
    message: string,
    public readonly issues?: ReadonlyArray<{
      path: ReadonlyArray<string | number>;
      message: string;
    }>,
    options?: { cause?: unknown }
  ) {
    super(message, options);
  }
}

/**
 * SHA-256 hash of a bundled schema didn't match the recorded `integrity.json`
 * value at module load. Fail-closed: prevents constructing a validator from a
 * potentially tampered schema. Catastrophic — surface as P0.
 */
export class CatalogIntegrityError extends MarketplaceError {
  constructor(
    message: string,
    public readonly schemaFile: string,
    public readonly expectedSha256: string,
    public readonly observedSha256: string
  ) {
    super(message);
  }
}

/** Preset payload failed validation against the preset manifest/glossary schema. */
export class PresetValidationError extends MarketplaceError {
  constructor(
    message: string,
    public readonly presetId: string,
    public readonly issues?: ReadonlyArray<{
      path: ReadonlyArray<string | number>;
      message: string;
    }>
  ) {
    super(message);
  }
}
