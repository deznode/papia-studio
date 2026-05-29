/**
 * Bundled Dictionary Provider
 *
 * Parameterized provider for in-memory / read-only bundled datasets
 * (e.g., Peace Corps wordlist, future Lopes-da-Silva once the data lands).
 *
 * Per ADR-0020: bundled providers synthesize a readable `uid` from
 * `${sourceId}:${headword}` so deep-links remain debuggable. User-authored
 * sources should use `UserCollectionProvider` instead (opaque nanoid uid for
 * rename stability).
 */

import { type Dialect, type WordEntry } from "../alupec/wordlist.js";
import type {
  DialectTag,
  DictEntry,
  DictionaryProvider,
  DictMeta,
  LookupOptions,
} from "./types.js";

/** Map a wordlist dialect value to the richer DictEntry dialect tag set. */
function mapDialect(dialect: Dialect): DialectTag[] {
  switch (dialect) {
    case "badiu":
      return ["santiago"];
    case "sanpajudu":
      return ["sao-vicente"];
    case "common":
      return ["common"];
  }
}

/** Constructor parameters for a bundled provider instance. */
export interface BundledProviderOptions {
  id: string;
  name: string;
  shortName: string;
  license: string;
  attribution?: string;
  entries: readonly WordEntry[];
}

export class BundledProvider implements DictionaryProvider {
  readonly meta: DictMeta;
  private readonly entries: readonly WordEntry[];
  private readonly byHeadword: Map<string, WordEntry>;

  constructor(options: BundledProviderOptions) {
    this.entries = options.entries;
    this.byHeadword = new Map();
    for (const entry of options.entries) {
      this.byHeadword.set(entry.word.toLowerCase(), entry);
    }
    this.meta = {
      id: options.id,
      name: options.name,
      shortName: options.shortName,
      entryCount: options.entries.length,
      license: options.license,
      ...(options.attribution !== undefined
        ? { attribution: options.attribution }
        : {}),
    };
  }

  lookup(headword: string): DictEntry | undefined {
    const entry = this.byHeadword.get(headword.toLowerCase());
    return entry ? this.toEntry(entry) : undefined;
  }

  search(prefix: string, options?: LookupOptions): DictEntry[] {
    const target = prefix.toLowerCase();
    const limit = options?.limit ?? 50;
    const out: DictEntry[] = [];
    for (const entry of this.entries) {
      if (entry.word.toLowerCase().startsWith(target)) {
        out.push(this.toEntry(entry));
        if (out.length >= limit) break;
      }
    }
    return out;
  }

  listEntries(offset = 0, limit = 50): DictEntry[] {
    return this.entries
      .slice(offset, offset + limit)
      .map((e) => this.toEntry(e));
  }

  /**
   * Convert a WordEntry into a DictEntry, synthesizing the readable uid
   * (`${sourceId}:${headword}`) and preserving the ADR-0011 Phase-0
   * `confidence: 0` overlay used by the curator UI's virtual needs-review
   * surfacing.
   */
  private toEntry(entry: WordEntry): DictEntry {
    // Surface the same flat variants array the legacy PeaceCorpsProvider used
    // (orthographic + per-dialect buckets). Synonyms remain excluded per
    // ADR-0011 §Decision.
    const flatVariants = [
      ...entry.orthographic_variants,
      ...entry.dialect_variants.badiu,
      ...entry.dialect_variants.sanpajudu,
    ];

    return {
      uid: `${this.meta.id}:${entry.word}`,
      headword: entry.word,
      definitions: [
        {
          gloss: entry.english,
          targetLang: "en",
          pos: entry.pos,
        },
      ],
      dialects: mapDialect(entry.dialect),
      sourceId: this.meta.id,
      variants: flatVariants.length > 0 ? flatVariants : undefined,
      pos: entry.pos,
      confidence: entry.confidence,
    };
  }
}
