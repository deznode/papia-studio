/**
 * User-Collection Dictionary Provider
 *
 * One instance per row in `db.collections`. Wraps an in-memory snapshot of
 * the collection's `db.collectionEntries` rows behind the
 * `DictionaryProvider` interface. Replaces the spec-047 `CommunityProvider`
 * single-instance model with a per-collection instance.
 *
 * ## Snapshot lifecycle
 *
 * `DictionaryProvider.listEntries()` is synchronous, but Dexie reads are
 * asynchronous. The consuming hook (`useDictionaryEntries`) subscribes to
 * `db.collectionEntries` via `useLiveQuery`, groups rows by `collectionId`,
 * and dispatches `provider.setSnapshot(filteredRows)` per provider.
 *
 * ## Identity (spec 048 / ADR-0020)
 *
 * `toEntry` sets `uid = row.id`. The stored `db.collectionEntries.id` nanoid
 * is the entry's stable identity — rename-stable for curator workflows.
 * This contrasts with `BundledProvider`'s synthesized `${id}:${headword}`
 * compound. See `docs/adr/0020-dictionary-collections-data-model.md`.
 *
 * ## meta ref stability
 *
 * `setSnapshot` mutates `meta.entryCount` IN PLACE on the live meta object.
 * The W7/T-31 `useState` lazy init invariant in `useDictionaryEntries`
 * (commit `useDictionaryEntries.ts:122-124`) requires that provider
 * references stay referentially equal across re-renders, so the registry's
 * `getProvider(id)` keeps returning the same instance. The collection
 * registry reconciliation hook (`useCollectionRegistry`) also relies on
 * this — it only ever `register`s a NEW provider for a new collectionId,
 * never re-creates one for an existing id; only `setSnapshot` updates the
 * data.
 */

import type {
  DictEntry,
  DictMeta,
  DictionaryProvider,
  DialectTag,
  LookupOptions,
} from "@papia/text-core";
import type { Dialect } from "@papia/text-core";
import type { CollectionEntry } from "@/lib/storage/db";

function mapDialect(dialect: Dialect | undefined): DialectTag[] {
  switch (dialect) {
    case "badiu":
      return ["santiago"];
    case "sanpajudu":
      return ["sao-vicente"];
    case "common":
      return ["common"];
    default:
      return ["common"];
  }
}

export interface UserCollectionProviderOptions {
  /** Stable id of the underlying `db.collections` row (the meta.id). */
  collectionId: string;
  /** Human label rendered in the sidebar + provider pill. */
  name: string;
  /** Short tag (1–2 chars) used in the source-pill. Defaults to first letter. */
  shortName?: string;
  /**
   * Optional license string. Defaults to "user-contributed" to match the
   * legacy CommunityProvider; importers may override (e.g. CC-BY).
   */
  license?: string;
}

export class UserCollectionProvider implements DictionaryProvider {
  private snapshot: CollectionEntry[] = [];

  readonly meta: DictMeta;

  constructor(options: UserCollectionProviderOptions) {
    this.meta = {
      id: options.collectionId,
      name: options.name,
      shortName:
        options.shortName ?? (options.name.charAt(0).toUpperCase() || "C"),
      entryCount: 0,
      license: options.license ?? "user-contributed",
    };
  }

  /**
   * Replace the internal snapshot. The consuming hook calls this on every
   * `useLiveQuery` emit, scoped to this collection's rows. Mutates
   * `meta.entryCount` in place so the sidebar pill updates without the
   * registry re-issuing a `register()` call.
   */
  setSnapshot(rows: CollectionEntry[]): void {
    this.snapshot = rows;
    (this.meta as { entryCount: number }).entryCount = rows.length;
  }

  lookup(headword: string, _options?: LookupOptions): DictEntry | undefined {
    const target = headword.toLowerCase();
    const row = this.snapshot.find((r) => r.word.toLowerCase() === target);
    return row ? this.toEntry(row) : undefined;
  }

  search(prefix: string, options?: LookupOptions): DictEntry[] {
    const target = prefix.toLowerCase();
    const matches = this.snapshot.filter((r) =>
      r.word.toLowerCase().startsWith(target)
    );
    const limit = options?.limit;
    const slice = typeof limit === "number" ? matches.slice(0, limit) : matches;
    return slice.map((row) => this.toEntry(row));
  }

  listEntries(offset = 0, limit?: number): DictEntry[] {
    const end = typeof limit === "number" ? offset + limit : undefined;
    return this.snapshot.slice(offset, end).map((row) => this.toEntry(row));
  }

  private toEntry(row: CollectionEntry): DictEntry {
    // Carry user-applied flags through the existing virtual `needs-review`
    // channel: `confidence: 0` lights up the ADR-0011 Phase-0 path so the
    // workbench's flag callout, sidebar facet, and row dot pick up new
    // submissions without a parallel flag-storage surface.
    const needsReview =
      row.flags?.includes("needs-review") ||
      row.flags?.includes("ocr-artifact");

    return {
      // Opaque collection-entry uid: the stored `db.collectionEntries.id`
      // nanoid. Rename-stable — editing `row.word` does NOT change identity,
      // which is the curator-workflow ergonomics win documented in ADR-0020.
      uid: row.id,
      headword: row.word,
      pos: row.pos ?? null,
      dialects: mapDialect(row.dialect),
      definitions: [
        {
          gloss: row.english ?? "",
          targetLang: "en",
          pos: row.pos ?? null,
          examples: row.example ? [row.example] : [],
        },
      ],
      sourceId: this.meta.id,
      ...(needsReview ? { confidence: 0 } : {}),
    };
  }
}
