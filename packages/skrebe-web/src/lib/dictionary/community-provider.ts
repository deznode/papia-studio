/**
 * Community Dictionary Provider
 *
 * Wraps the existing `db.userWords` Dexie table behind the
 * `DictionaryProvider` interface so user-added words appear alongside
 * Peace Corps and Lopes da Silva entries in the curator UI.
 *
 * ## Snapshot lifecycle
 *
 * `DictionaryProvider.listEntries()` is synchronous, but Dexie reads are
 * asynchronous. To bridge the two, the provider keeps an internal snapshot
 * of `UserWord[]`. Consumers (typically a hook driving a workbench)
 * subscribe to `db.userWords` via `useLiveQuery` and call
 * `provider.setSnapshot(rows)` whenever the live query fires. The
 * provider instance is stable across renders so the registry's
 * `getProvider("community")` reference doesn't churn — only the snapshot
 * mutates.
 */

import type {
  DictEntry,
  DictMeta,
  DictionaryProvider,
  DialectTag,
  LookupOptions,
} from "@papia/text-core";
import type { Dialect } from "@papia/text-core";
import type { UserWord } from "@/lib/storage/db";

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

function toEntry(row: UserWord): DictEntry {
  // Surface the row's `flags` (added in spec 047 / T-13) through the existing
  // virtual `needs-review` channel: `confidence: 0` lights up the ADR-0011
  // Phase-0 path so the workbench's flag callout, sidebar facet, and row dot
  // pick up new "Add a word" submissions without a parallel flag-storage
  // surface.
  const needsReview =
    row.flags?.includes("needs-review") || row.flags?.includes("ocr-artifact");

  return {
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
    sourceId: "community",
    ...(needsReview ? { confidence: 0 } : {}),
  };
}

export class CommunityProvider implements DictionaryProvider {
  private snapshot: UserWord[] = [];

  readonly meta: DictMeta = {
    id: "community",
    name: "Community",
    shortName: "C",
    entryCount: 0,
    license: "user-contributed",
  };

  /**
   * Replace the internal snapshot. Called by the consuming hook whenever
   * the `useLiveQuery(() => db.userWords.toArray())` subscription fires.
   * Updates `meta.entryCount` in place to keep the sidebar pill accurate.
   */
  setSnapshot(rows: UserWord[]): void {
    this.snapshot = rows;
    (this.meta as { entryCount: number }).entryCount = rows.length;
  }

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  lookup(headword: string, _options?: LookupOptions): DictEntry | undefined {
    const target = headword.toLowerCase();
    const row = this.snapshot.find((r) => r.word.toLowerCase() === target);
    return row ? toEntry(row) : undefined;
  }

  search(prefix: string, options?: LookupOptions): DictEntry[] {
    const target = prefix.toLowerCase();
    const matches = this.snapshot.filter((r) =>
      r.word.toLowerCase().startsWith(target)
    );
    const limit = options?.limit;
    const slice = typeof limit === "number" ? matches.slice(0, limit) : matches;
    return slice.map(toEntry);
  }

  listEntries(offset = 0, limit?: number): DictEntry[] {
    const end = typeof limit === "number" ? offset + limit : undefined;
    return this.snapshot.slice(offset, end).map(toEntry);
  }
}
