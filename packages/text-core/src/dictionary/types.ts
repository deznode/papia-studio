/**
 * Dictionary Provider Types
 *
 * Defines the pluggable interface for dictionary sources.
 * Each source (Peace Corps, Wiktionary, etc.) implements DictionaryProvider.
 */

import type { PartOfSpeech } from "../alupec/wordlist.js";

/**
 * Island-level dialect tags for dictionary entries.
 * Extends beyond the wordlist's Badiu/Sanpajudu binary to support
 * per-island tagging for richer dictionary metadata.
 */
export type DialectTag =
  | "santiago"
  | "santo-antao"
  | "sao-vicente"
  | "fogo"
  | "brava"
  | "sal"
  | "boa-vista"
  | "maio"
  | "sao-nicolau"
  | "sotavento"
  | "barlavento"
  | "common";

/**
 * A single definition within a dictionary entry.
 * Supports multiple target languages (e.g., English, Portuguese).
 */
export interface DictDefinition {
  /** Translation or gloss text */
  gloss: string;
  /** Target language code (e.g., 'en', 'pt') */
  targetLang: string;
  /** Part of speech for this definition */
  pos?: PartOfSpeech | null;
  /** Usage examples in Kriolu */
  examples?: string[];
}

/**
 * A dictionary entry from any provider.
 * Named DictEntry to avoid conflict with glossary's DictionaryEntry.
 */
export interface DictEntry {
  /**
   * Stable identifier used for selection, URLs, and bulk-operation keys.
   *
   * Mixed-UID model (per ADR-0020):
   * - **Bundled providers** synthesize `uid = ${sourceId}:${headword}` so
   *   deep-links stay human-readable (e.g. `?selectedId=peace-corps:kaza`).
   * - **User-collection providers** use the stored `db.collectionEntries.id`
   *   (a `nanoid()`) directly, so renaming an entry's headword does not
   *   invalidate bookmarks.
   *
   * Consumers MUST treat this as opaque — never compose or destructure it.
   */
  uid: string;
  /** Headword in ALUPEC spelling */
  headword: string;
  /** Definitions grouped by target language */
  definitions: DictDefinition[];
  /** Dialect tags for this entry */
  dialects: DialectTag[];
  /** IPA or informal pronunciation guide */
  pronunciation?: string;
  /** Etymology notes */
  etymology?: string;
  /** Cross-references to related headwords */
  crossRefs?: string[];
  /** Provider identifier (e.g., 'peace-corps') */
  sourceId: string;
  /** Alternative spellings or variant forms */
  variants?: string[];
  /** Part of speech (primary, for filtering) */
  pos?: PartOfSpeech | null;
  /**
   * Extraction confidence (0-1). Entries with confidence===0 were blanked by
   * the gloss-leakage cleanup (ADR-0011 Phase 0) and are surfaced as virtual
   * `needs-review` in the curator UI. Optional because not all providers
   * carry confidence metadata.
   */
  confidence?: number;
}

/**
 * Metadata about a dictionary source.
 */
export interface DictMeta {
  /** Unique provider identifier */
  id: string;
  /** Full display name */
  name: string;
  /** Short name for badges (e.g., 'PC') */
  shortName: string;
  /** Total number of entries */
  entryCount: number;
  /** License identifier */
  license: string;
  /** Attribution text for display */
  attribution?: string;
}

/**
 * Options for lookup and search operations.
 */
export interface LookupOptions {
  /** Maximum results to return */
  limit?: number;
  /** Enable fuzzy matching */
  fuzzy?: boolean;
  /** Filter by dialect */
  dialect?: DialectTag;
  /** Filter by target language */
  targetLang?: string;
}

/**
 * Interface that all dictionary sources must implement.
 * Methods are synchronous for bundled/in-memory sources.
 */
export interface DictionaryProvider {
  /** Provider metadata */
  readonly meta: DictMeta;

  /** Look up a single headword (exact match). Returns undefined if not found. */
  lookup(headword: string, options?: LookupOptions): DictEntry | undefined;

  /** Search entries by prefix. Returns matching entries. */
  search(prefix: string, options?: LookupOptions): DictEntry[];

  /** List entries with pagination. */
  listEntries(offset?: number, limit?: number): DictEntry[];
}
