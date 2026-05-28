import Dexie, { type Table } from "dexie";
import type {
  DocumentBundle,
  PartOfSpeech,
  Dialect,
  GlossaryEntry,
  TMEntry,
  CatalogIndex,
  InstalledPreset,
} from "@papia/text-core";

/**
 * Stored bundle record. The canonical bundle shape lives in `@papia/text-core`
 * as `DocumentBundle`; the IDB record may carry extra adapter-only fields.
 *
 * - `archived` (added in v6): set to `true` after a successful IDB→FS migration
 *   so the migrated record stays in browser storage as a backup but is hidden
 *   from default list views (FR-6 / AC-6.3).
 */
export type BundleRecord = DocumentBundle & { archived?: boolean };

/**
 * Flag categories for dictionary corrections.
 */
export type CorrectionFlag = "ocr-artifact" | "non-alupec" | "needs-review";

/**
 * Corrected field values for a dictionary entry.
 * Only fields that were actually changed are present.
 */
export interface CorrectionFields {
  word?: string;
  english?: string;
  pos?: PartOfSpeech;
  dialect?: Dialect;
  variants?: string[];
}

/**
 * A user correction to a bundled dictionary entry.
 * Stored in IndexedDB and overlaid on bundled entries at runtime.
 */
export interface WordCorrection {
  /** Unique identifier (nanoid) */
  id: string;
  /** Dictionary source this correction applies to (e.g., 'peace-corps') */
  sourceId: string;
  /** Original headword being corrected */
  originalWord: string;
  /** Corrected field values */
  corrections: CorrectionFields;
  /** Flags for triage/review */
  flags: CorrectionFlag[];
  /** Free-text notes */
  notes?: string;
  /**
   * ISO timestamp marking the entry as user-acknowledged-reviewed. When set,
   * suppresses the ADR-0011 Phase 0 virtual `confidence === 0 → needs-review`
   * mapping. Independent from `flags` so editing a gloss does not implicitly
   * resolve a low-confidence review (spec 047 W5d).
   */
  reviewedAt?: string;
  /** ISO timestamp of creation */
  createdAt: string;
  /** ISO timestamp of last update */
  updatedAt: string;
}

/**
 * User-added word entry for the global word list.
 * Stored in IndexedDB and merged with bundled wordlist at runtime.
 */
export interface UserWord {
  /** Unique identifier (nanoid) */
  id: string;
  /** Kriolu word (normalized, primary lookup key) */
  word: string;
  /** English translation */
  english?: string;
  /** Part of speech */
  pos?: PartOfSpeech;
  /** Dialect variant (badiu, sanpajudu, common) */
  dialect?: Dialect;
  /** ISO timestamp of creation */
  createdAt: string;
  /** How this word was added */
  source: "user" | "imported";
  /** Optional notes about usage or meaning */
  notes?: string;
  /**
   * Optional triage flags (parallel to `WordCorrection.flags`). Added in
   * spec 047 / T-13 for the Add-word modal so new community words land in
   * "needs-review" by default. Field is unindexed — additive, no schema bump.
   */
  flags?: CorrectionFlag[];
  /**
   * Optional example sentence captured from the Add-word modal. Mirrors the
   * `examples` array on bundled `DictEntry.definitions` but stored flat on
   * the row (single example in v1). Unindexed.
   */
  example?: string;
}

/**
 * Global glossary entry stored in IndexedDB.
 * Same shape as GlossaryEntry from text-core.
 * Merged with per-bundle glossary at runtime (per-bundle wins on conflict).
 */
export type GlobalGlossaryEntry = GlossaryEntry;

/**
 * Persisted FileSystemDirectoryHandle for "Reopen folder" UX (added in v7).
 * Chromium-only — handles are structured-cloneable and survive across
 * sessions, but the OS permission grant does NOT, so the handle must be
 * re-permissioned via `requestPermission()` from a user gesture before use.
 */
export interface DirectoryHandleRecord {
  /** Slot key — only one saved handle today (`"lastOpened"`). */
  id: string;
  handle: FileSystemDirectoryHandle;
  name: string;
  /** ISO timestamp of when the handle was last persisted. */
  savedAt: string;
}

/**
 * Cached catalog index response (added in v8, spec-043 T-07).
 * Keyed by the catalog URL so multiple catalogs (default + user override
 * via Settings → Advanced) coexist. `fetchedAt` powers the 24h TTL check
 * and any future cleanup queries.
 */
export interface CatalogCacheEntry {
  /** Full catalog URL — Dexie primary key. */
  url: string;
  /** Parsed and validated catalog index. */
  index: CatalogIndex;
  /** Epoch milliseconds when this entry was last written. */
  fetchedAt: number;
}

/**
 * Generic key/value preference row (added in v9, spec-043 T-16).
 *
 * Backs `services/settingsService` for marketplace settings whose
 * mutations must trigger Dexie's `useLiveQuery` re-fire — at minimum
 * `presetPriorityOrder` (FR-008b) so reorders propagate immediately to
 * the four-layer effective-glossary merge. `value` is JSON-serialisable;
 * call-sites do the typed cast.
 */
export interface UserPreference {
  /** Stable key name — Dexie primary key. */
  key: string;
  /** JSON-serialisable payload. Typed at the call-site. */
  value: unknown;
  /** Epoch milliseconds of the last write. */
  updatedAt: number;
}

export class BundleDatabase extends Dexie {
  bundles!: Table<BundleRecord, string>;
  userWords!: Table<UserWord, string>;
  globalGlossary!: Table<GlobalGlossaryEntry, string>;
  wordCorrections!: Table<WordCorrection, string>;
  translationMemory!: Table<TMEntry, string>;
  dirHandles!: Table<DirectoryHandleRecord, string>;
  installedPresets!: Table<InstalledPreset, string>;
  catalogCache!: Table<CatalogCacheEntry, string>;
  userPreferences!: Table<UserPreference, string>;

  constructor() {
    super("skrebe");

    // v1: Initial schema with bundles only
    this.version(1).stores({
      bundles: "meta.id, meta.updatedAt",
    });

    // v2: Add userWords table for global user word list
    this.version(2).stores({
      bundles: "meta.id, meta.updatedAt",
      userWords: "id, word, pos, dialect, createdAt",
    });

    // v3: Add globalGlossary table for device-local glossary entries
    // CRITICAL: re-declare ALL existing tables — omission would delete them
    this.version(3).stores({
      bundles: "meta.id, meta.updatedAt",
      userWords: "id, word, pos, dialect, createdAt",
      globalGlossary: "id, source, policy",
    });

    // v4: Add wordCorrections table for dictionary entry corrections
    // CRITICAL: re-declare ALL existing tables — omission would delete them
    this.version(4).stores({
      bundles: "meta.id, meta.updatedAt",
      userWords: "id, word, pos, dialect, createdAt",
      globalGlossary: "id, source, policy",
      wordCorrections: "id, [sourceId+originalWord], sourceId, createdAt",
    });

    // v5: Add translationMemory table for translation memory entries
    // CRITICAL: re-declare ALL existing tables — omission would delete them
    this.version(5).stores({
      bundles: "meta.id, meta.updatedAt",
      userWords: "id, word, pos, dialect, createdAt",
      globalGlossary: "id, source, policy",
      wordCorrections: "id, [sourceId+originalWord], sourceId, createdAt",
      translationMemory:
        "id, sourceNormalized, bundleId, [bundleId+segmentId], createdAt, updatedAt",
    });

    // v6: Add `archived` index on bundles for FR-6 / AC-6.3 (IDB→FS migration
    // archive marker). Additive only — existing records read with
    // `archived === undefined`, treated as not-archived.
    // CRITICAL: re-declare ALL existing tables — omission would delete them.
    this.version(6).stores({
      bundles: "meta.id, meta.updatedAt, archived",
      userWords: "id, word, pos, dialect, createdAt",
      globalGlossary: "id, source, policy",
      wordCorrections: "id, [sourceId+originalWord], sourceId, createdAt",
      translationMemory:
        "id, sourceNormalized, bundleId, [bundleId+segmentId], createdAt, updatedAt",
    });

    // v7: Add dirHandles for persisted FileSystemDirectoryHandle (powers
    // "Reopen folder" CTA on home — fixes the phantom-FS-mode bug where
    // `papia.storageMode === "fs"` survived reloads but the handle didn't).
    // CRITICAL: re-declare ALL existing tables — omission would delete them.
    this.version(7).stores({
      bundles: "meta.id, meta.updatedAt, archived",
      userWords: "id, word, pos, dialect, createdAt",
      globalGlossary: "id, source, policy",
      wordCorrections: "id, [sourceId+originalWord], sourceId, createdAt",
      translationMemory:
        "id, sourceNormalized, bundleId, [bundleId+segmentId], createdAt, updatedAt",
      dirHandles: "id",
    });

    // v8: Add installedPresets + catalogCache tables for the glossary
    // marketplace (spec-043 T-05). Additive only — no `upgrade()` callback
    // because existing tables are untouched and the two new stores start
    // empty on every device.
    // CRITICAL: re-declare ALL existing tables — omission would delete them.
    this.version(8).stores({
      bundles: "meta.id, meta.updatedAt, archived",
      userWords: "id, word, pos, dialect, createdAt",
      globalGlossary: "id, source, policy",
      wordCorrections: "id, [sourceId+originalWord], sourceId, createdAt",
      translationMemory:
        "id, sourceNormalized, bundleId, [bundleId+segmentId], createdAt, updatedAt",
      dirHandles: "id",
      installedPresets: "id, manifest.domain, installedAt",
      catalogCache: "url, fetchedAt",
    });

    // v9: Add userPreferences key/value store (spec-043 T-16). Backs the
    // settingsService surface introduced in this wave so marketplace
    // settings like `presetPriorityOrder` (FR-008b) live in IndexedDB and
    // trigger Dexie's `useLiveQuery` re-fire on write. Additive only.
    // CRITICAL: re-declare ALL existing tables — omission would delete them.
    this.version(9).stores({
      bundles: "meta.id, meta.updatedAt, archived",
      userWords: "id, word, pos, dialect, createdAt",
      globalGlossary: "id, source, policy",
      wordCorrections: "id, [sourceId+originalWord], sourceId, createdAt",
      translationMemory:
        "id, sourceNormalized, bundleId, [bundleId+segmentId], createdAt, updatedAt",
      dirHandles: "id",
      installedPresets: "id, manifest.domain, installedAt",
      catalogCache: "url, fetchedAt",
      userPreferences: "key",
    });
  }
}

// Singleton instance
export const db = new BundleDatabase();
