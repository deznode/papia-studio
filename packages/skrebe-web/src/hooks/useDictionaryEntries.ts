'use client';

import { useMemo, useState, useCallback } from 'react';
import {
  createDefaultRegistry,
  type DictEntry,
  type DictMeta,
  type PartOfSpeech,
  type DialectTag,
} from '@papia/text-core';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '@/lib/storage/db';
import type { WordCorrection } from '@/lib/storage/db';

const PAGE_SIZE = 50;

const registry = createDefaultRegistry();

export interface DictionaryFilters {
  search: string;
  pos: PartOfSpeech | '';
  dialect: DialectTag | '';
  flagsOnly: boolean;
}

export interface UseDictionaryEntriesResult {
  entries: DictEntry[];
  totalCount: number;
  page: number;
  pageCount: number;
  setPage: (page: number) => void;
  filters: DictionaryFilters;
  setFilters: (filters: DictionaryFilters) => void;
  providers: DictMeta[];
  activeProvider: string;
  setActiveProvider: (id: string) => void;
  corrections: WordCorrection[];
  getCorrectionForWord: (word: string) => WordCorrection | undefined;
}

export function useDictionaryEntries(): UseDictionaryEntriesResult {
  const [page, setPage] = useState(0);
  const [activeProvider, setActiveProvider] = useState('peace-corps');
  const [filters, setFiltersRaw] = useState<DictionaryFilters>({
    search: '',
    pos: '',
    dialect: '',
    flagsOnly: false,
  });

  const setFilters = useCallback((f: DictionaryFilters) => {
    setFiltersRaw(f);
    setPage(0);
  }, []);

  const providers = useMemo(() => registry.listProviders(), []);

  // Load corrections from IndexedDB (reactive)
  const corrections = useLiveQuery(
    () => db.wordCorrections.where('sourceId').equals(activeProvider).toArray(),
    [activeProvider],
  ) ?? [];

  // Build correction lookup map
  const correctionMap = useMemo(() => {
    const map = new Map<string, WordCorrection>();
    for (const c of corrections) {
      map.set(c.originalWord.toLowerCase(), c);
    }
    return map;
  }, [corrections]);

  // Get all entries from the active provider
  const provider = useMemo(() => registry.getProvider(activeProvider), [activeProvider]);

  const allEntries = useMemo(() => {
    if (!provider) return [];
    return provider.listEntries(0, provider.meta.entryCount);
  }, [provider]);

  // Apply filters
  const filteredEntries = useMemo(() => {
    let result = allEntries;

    if (filters.search) {
      const q = filters.search.toLowerCase();
      result = result.filter(
        (e) =>
          e.headword.toLowerCase().includes(q) ||
          e.definitions.some((d) => d.gloss.toLowerCase().includes(q)),
      );
    }

    if (filters.pos) {
      result = result.filter((e) => e.pos === filters.pos);
    }

    if (filters.dialect) {
      result = result.filter((e) => e.dialects.includes(filters.dialect as DialectTag));
    }

    if (filters.flagsOnly) {
      result = result.filter((e) => {
        const correction = correctionMap.get(e.headword.toLowerCase());
        return correction && correction.flags.length > 0;
      });
    }

    // Apply correction overlays for display
    result = result.map((e) => {
      const correction = correctionMap.get(e.headword.toLowerCase());
      if (!correction || Object.keys(correction.corrections).length === 0) return e;
      return {
        ...e,
        headword: correction.corrections.word ?? e.headword,
        definitions: correction.corrections.english
          ? [{ ...e.definitions[0], gloss: correction.corrections.english }]
          : e.definitions,
        pos: correction.corrections.pos ?? e.pos,
      };
    });

    return result;
  }, [allEntries, filters, correctionMap]);

  // Paginate
  const pageCount = Math.max(1, Math.ceil(filteredEntries.length / PAGE_SIZE));
  const paginatedEntries = useMemo(
    () => filteredEntries.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE),
    [filteredEntries, page],
  );

  const getCorrectionForWord = useCallback(
    (word: string) => correctionMap.get(word.toLowerCase()),
    [correctionMap],
  );

  return {
    entries: paginatedEntries,
    totalCount: filteredEntries.length,
    page,
    pageCount,
    setPage,
    filters,
    setFilters,
    providers,
    activeProvider,
    setActiveProvider,
    corrections,
    getCorrectionForWord,
  };
}
