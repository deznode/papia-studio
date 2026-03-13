/**
 * Peace Corps Dictionary Provider
 *
 * Adapter wrapping the existing 3,240-entry Peace Corps wordlist
 * into the DictionaryProvider interface.
 */

import {
  getEntries,
  getEntry,
  searchByPrefix,
  type WordEntry,
  type Dialect,
} from '../alupec/wordlist';
import type {
  DictEntry,
  DictMeta,
  DictionaryProvider,
  DialectTag,
  LookupOptions,
} from './types';

/** Map wordlist dialect values to DialectTag[] */
function mapDialect(dialect: Dialect): DialectTag[] {
  switch (dialect) {
    case 'badiu':
      return ['santiago'];
    case 'sanpajudu':
      return ['sao-vicente'];
    case 'common':
      return ['common'];
  }
}

/** Convert a WordEntry to a DictEntry */
function toEntry(entry: WordEntry): DictEntry {
  return {
    headword: entry.word,
    definitions: [
      {
        gloss: entry.english,
        targetLang: 'en',
        pos: entry.pos,
      },
    ],
    dialects: mapDialect(entry.dialect),
    sourceId: 'peace-corps',
    variants: entry.variants.length > 0 ? entry.variants : undefined,
    pos: entry.pos,
  };
}

export class PeaceCorpsProvider implements DictionaryProvider {
  readonly meta: DictMeta = {
    id: 'peace-corps',
    name: 'Peace Corps Kriolu Dictionary',
    shortName: 'PC',
    entryCount: getEntries().length,
    license: 'public-domain',
    attribution: 'Peace Corps Cape Verde',
  };

  lookup(headword: string): DictEntry | undefined {
    const entry = getEntry(headword);
    return entry ? toEntry(entry) : undefined;
  }

  search(prefix: string, options?: LookupOptions): DictEntry[] {
    const results = searchByPrefix(prefix);
    const limit = options?.limit ?? 50;
    return results.slice(0, limit).map(toEntry);
  }

  listEntries(offset = 0, limit = 50): DictEntry[] {
    const entries = getEntries();
    return entries.slice(offset, offset + limit).map(toEntry);
  }
}
