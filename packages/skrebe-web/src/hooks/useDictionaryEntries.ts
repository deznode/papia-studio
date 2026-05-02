"use client";

import { useMemo, useState, useCallback } from "react";
import {
  createDefaultRegistry,
  type DictEntry,
  type DictMeta,
  type PartOfSpeech,
  type DialectTag,
} from "@papia/text-core";
import { useLiveQuery } from "dexie-react-hooks";
import { db } from "@/lib/storage/db";
import type { WordCorrection } from "@/lib/storage/db";

const DEFAULT_PAGE_SIZE = 10;
const PAGE_SIZE_KEY = "dictionary-page-size";

const registry = createDefaultRegistry();

function getStoredPageSize(): number {
  if (typeof window === "undefined") return DEFAULT_PAGE_SIZE;
  const stored = localStorage.getItem(PAGE_SIZE_KEY);
  if (stored) {
    const n = Number(stored);
    if ([10, 15, 25, 50, 100].includes(n)) return n;
  }
  return DEFAULT_PAGE_SIZE;
}

export interface DictionaryFilters {
  search: string;
  pos: PartOfSpeech | "";
  dialect: DialectTag | "";
  flagsOnly: boolean;
  letter: string;
}

export interface UseDictionaryEntriesResult {
  entries: DictEntry[];
  totalCount: number;
  page: number;
  pageCount: number;
  pageSize: number;
  setPage: (page: number) => void;
  setPageSize: (size: number) => void;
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
  const [pageSize, setPageSizeRaw] = useState(getStoredPageSize);
  const [activeProvider, setActiveProviderRaw] = useState("peace-corps");
  const [filters, setFiltersRaw] = useState<DictionaryFilters>({
    search: "",
    pos: "",
    dialect: "",
    flagsOnly: false,
    letter: "",
  });

  const setPageSize = useCallback((size: number) => {
    setPageSizeRaw(size);
    setPage(0);
    localStorage.setItem(PAGE_SIZE_KEY, String(size));
  }, []);

  const setFilters = useCallback((f: DictionaryFilters) => {
    setFiltersRaw(f);
    setPage(0);
  }, []);

  const setActiveProvider = useCallback((id: string) => {
    setActiveProviderRaw(id);
    setPage(0);
  }, []);

  const providers = useMemo(() => registry.listProviders(), []);

  // Load corrections from IndexedDB (reactive)
  const correctionsQuery = useLiveQuery(
    () => db.wordCorrections.where("sourceId").equals(activeProvider).toArray(),
    [activeProvider]
  );
  const corrections = useMemo(() => correctionsQuery ?? [], [correctionsQuery]);

  // Build correction lookup map (indexed by both original and corrected word)
  const correctionMap = useMemo(() => {
    const map = new Map<string, WordCorrection>();
    for (const c of corrections) {
      map.set(c.originalWord.toLowerCase(), c);
      if (c.corrections.word) {
        map.set(c.corrections.word.toLowerCase(), c);
      }
    }
    return map;
  }, [corrections]);

  // Get all entries from the active provider
  const provider = useMemo(
    () => registry.getProvider(activeProvider),
    [activeProvider]
  );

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
          e.definitions.some((d) => d.gloss.toLowerCase().includes(q))
      );
    }

    if (filters.pos) {
      result = result.filter((e) => e.pos === filters.pos);
    }

    if (filters.dialect) {
      result = result.filter((e) =>
        e.dialects.includes(filters.dialect as DialectTag)
      );
    }

    if (filters.letter) {
      const letter = filters.letter.toLowerCase();
      result = result.filter((e) => e.headword[0]?.toLowerCase() === letter);
    }

    if (filters.flagsOnly) {
      result = result.filter((e) => {
        const correction = correctionMap.get(e.headword.toLowerCase());
        if (correction && correction.flags.length > 0) return true;
        // Virtual `needs-review` flag for entries blanked by the gloss-leakage
        // cleanup (ADR-0011 Phase 0). Surfaces 755 entries with confidence:0
        // through the existing "Flagged only" filter without an IndexedDB seed.
        return e.confidence === 0;
      });
    }

    // Apply correction overlays for display
    result = result.map((e) => {
      const correction = correctionMap.get(e.headword.toLowerCase());
      if (!correction || Object.keys(correction.corrections).length === 0)
        return e;
      const firstDef = e.definitions[0];
      const englishCorrection = correction.corrections.english;
      return {
        ...e,
        headword: correction.corrections.word ?? e.headword,
        definitions:
          englishCorrection && firstDef
            ? [{ ...firstDef, gloss: englishCorrection }]
            : e.definitions,
        pos: correction.corrections.pos ?? e.pos,
      };
    });

    return result;
  }, [allEntries, filters, correctionMap]);

  // Paginate
  const pageCount = Math.max(1, Math.ceil(filteredEntries.length / pageSize));
  const paginatedEntries = useMemo(
    () => filteredEntries.slice(page * pageSize, (page + 1) * pageSize),
    [filteredEntries, page, pageSize]
  );

  const getCorrectionForWord = useCallback(
    (word: string) => correctionMap.get(word.toLowerCase()),
    [correctionMap]
  );

  return {
    entries: paginatedEntries,
    totalCount: filteredEntries.length,
    page,
    pageCount,
    pageSize,
    setPage,
    setPageSize,
    filters,
    setFilters,
    providers,
    activeProvider,
    setActiveProvider,
    corrections,
    getCorrectionForWord,
  };
}
