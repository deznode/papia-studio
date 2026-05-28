"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  type DictEntry,
  type DictMeta,
  type PartOfSpeech,
  type DialectTag,
} from "@papia/text-core";
import { useLiveQuery } from "dexie-react-hooks";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { db } from "@/lib/storage/db";
import type { WordCorrection } from "@/lib/storage/db";
import {
  createSkrebeDictionaryRegistry,
  type SkrebeDictionaryRegistry,
} from "@/lib/dictionary/registry";

const DEFAULT_PAGE_SIZE = 10;
const PAGE_SIZE_KEY = "dictionary-page-size";
const QUERY_DEBOUNCE_MS = 120;

function getStoredPageSize(): number {
  if (typeof window === "undefined") return DEFAULT_PAGE_SIZE;
  const stored = localStorage.getItem(PAGE_SIZE_KEY);
  if (stored) {
    const n = Number(stored);
    if ([10, 15, 25, 50, 100].includes(n)) return n;
  }
  return DEFAULT_PAGE_SIZE;
}

export interface FlagFilter {
  review: boolean;
  ocr: boolean;
  nonalupec: boolean;
}

export interface DictionaryFilters {
  search: string;
  pos: PartOfSpeech | "";
  dialect: DialectTag | "";
  letter: string;
}

export interface DictionaryProgress {
  clean: number;
  needsReview: number;
  cleanPct: number;
  needsReviewPct: number;
}

export interface DictionaryFlagCounts {
  needsReview: number;
  ocrArtifact: number;
  nonAlupec: number;
}

export interface DictionaryFacets {
  /** Set of first letters (lowercase) that have at least one entry. */
  letters: Set<string>;
  /** Count of entries per POS tag for the active provider. */
  posCounts: Record<string, number>;
  /** Correction-flag counts (includes the ADR-0011 virtual `needs-review`). */
  flagCounts: DictionaryFlagCounts;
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
  // spec-047 additions
  selectedId: string | null;
  setSelectedId: (id: string | null) => void;
  checkedIds: Set<string>;
  toggleChecked: (id: string) => void;
  clearChecked: () => void;
  flagFilter: FlagFilter;
  setFlagFilter: (filter: FlagFilter) => void;
  progress: DictionaryProgress;
  facets: DictionaryFacets;
  /** Correction-overlaid entry for `selectedId`, or null if no match. */
  selectedEntry: DictEntry | null;
  /** 1-based position of `selectedId` within `filteredEntries`, or null. */
  selectedIndex: number | null;
  /** Correction-overlaid entries currently checked (bulk selection). */
  checkedEntries: DictEntry[];
  nextEntry: () => void;
  prevEntry: () => void;
  setQuery: (q: string) => void;
}

const EMPTY_FLAG_FILTER: FlagFilter = {
  review: false,
  ocr: false,
  nonalupec: false,
};

function isAnyFlagOn(f: FlagFilter): boolean {
  return f.review || f.ocr || f.nonalupec;
}

export function useDictionaryEntries(): UseDictionaryEntriesResult {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  // Stable registry instance across renders. useState's lazy initializer
  // runs once on mount and the destructured `registry`/`community` are
  // referentially stable thereafter — safe to use in useMemo/useEffect deps.
  const [{ registry, community }] = useState<SkrebeDictionaryRegistry>(() =>
    createSkrebeDictionaryRegistry()
  );

  // Subscribe to userWords for Community provider snapshot.
  const userWordsQuery = useLiveQuery(() => db.userWords.toArray(), []);
  useEffect(() => {
    if (userWordsQuery) {
      community.setSnapshot(userWordsQuery);
    }
  }, [userWordsQuery, community]);

  const [page, setPage] = useState(0);
  const [pageSize, setPageSizeRaw] = useState(getStoredPageSize);
  const [activeProvider, setActiveProviderRaw] = useState("peace-corps");
  const [flagFilter, setFlagFilterRaw] =
    useState<FlagFilter>(EMPTY_FLAG_FILTER);
  const [filters, setFiltersRaw] = useState<DictionaryFilters>({
    search: "",
    pos: "",
    dialect: "",
    letter: "",
  });
  const [selectedId, setSelectedIdRaw] = useState<string | null>(null);
  const [checkedIds, setCheckedIdsRaw] = useState<Set<string>>(new Set());

  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const didInitFromUrlRef = useRef(false);
  // Set when the URL-init effect applies a selection from `?selectedId=` or
  // legacy `?word=`. The default-selection effect skips its very next pass
  // when this is set — otherwise both effects race in the same commit and
  // the default-selection write (with stale `selectedId === null`) overwrites
  // the URL-driven selection.
  const urlSelectionPendingRef = useRef(false);

  const writeParam = useCallback(
    (key: string, value: string | null) => {
      const params = new URLSearchParams(searchParams?.toString() ?? "");
      if (value === null || value === "") {
        params.delete(key);
      } else {
        params.set(key, value);
      }
      const qs = params.toString();
      const target = qs ? `${pathname}?${qs}` : pathname;
      router.replace(target);
    },
    [pathname, router, searchParams]
  );

  const setPageSize = useCallback((size: number) => {
    setPageSizeRaw(size);
    setPage(0);
    localStorage.setItem(PAGE_SIZE_KEY, String(size));
  }, []);

  const setFilters = useCallback((f: DictionaryFilters) => {
    setFiltersRaw(f);
    setPage(0);
  }, []);

  const setFlagFilter = useCallback((next: FlagFilter) => {
    setFlagFilterRaw(next);
    setPage(0);
  }, []);

  const setActiveProvider = useCallback((id: string) => {
    setActiveProviderRaw(id);
    setPage(0);
    setSelectedIdRaw(null);
    setCheckedIdsRaw(new Set());
  }, []);

  const setSelectedId = useCallback(
    (id: string | null) => {
      setSelectedIdRaw(id);
      writeParam("selectedId", id);
    },
    [writeParam]
  );

  const toggleChecked = useCallback((id: string) => {
    setCheckedIdsRaw((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }, []);

  const clearChecked = useCallback(() => {
    setCheckedIdsRaw(new Set());
  }, []);

  const setQuery = useCallback(
    (q: string) => {
      if (debounceRef.current) {
        clearTimeout(debounceRef.current);
      }
      debounceRef.current = setTimeout(() => {
        setFiltersRaw((prev) => ({ ...prev, search: q }));
        setPage(0);
        writeParam("q", q);
      }, QUERY_DEBOUNCE_MS);
    },
    [writeParam]
  );

  useEffect(() => {
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, []);

  const providers = useMemo(() => registry.listProviders(), [registry]);

  // Load corrections from IndexedDB (reactive).
  const correctionsQuery = useLiveQuery(
    () => db.wordCorrections.where("sourceId").equals(activeProvider).toArray(),
    [activeProvider]
  );
  const corrections = useMemo(() => correctionsQuery ?? [], [correctionsQuery]);

  // Correction lookup indexed by both original and corrected word.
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

  const provider = useMemo(
    () => registry.getProvider(activeProvider),
    [registry, activeProvider]
  );

  const allEntries = useMemo(
    () => {
      if (!provider) return [];
      return provider.listEntries(0, provider.meta.entryCount);
    },
    // CommunityProvider mutates its snapshot in place — `provider` stays
    // referentially equal but `provider.meta.entryCount` shifts. Tracking
    // `userWordsQuery` is what forces recompute after `setSnapshot` fires.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [provider, userWordsQuery]
  );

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

    // Flag filter: 3-facet union. If any facet is on, include entries
    // matching ANY enabled facet (logical OR). `review` preserves the
    // ADR-0011 Phase 0 virtual `needs-review` behavior for confidence===0,
    // suppressed when the correction has been explicitly `reviewedAt`.
    if (isAnyFlagOn(flagFilter)) {
      result = result.filter((e) => {
        const correction = correctionMap.get(e.headword.toLowerCase());
        const flags = correction?.flags ?? [];
        if (flagFilter.review) {
          if (flags.includes("needs-review")) return true;
          if (e.confidence === 0 && !correction?.reviewedAt) return true;
        }
        if (flagFilter.ocr && flags.includes("ocr-artifact")) return true;
        if (flagFilter.nonalupec && flags.includes("non-alupec")) return true;
        return false;
      });
    }

    // Apply correction overlays for display.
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
  }, [allEntries, filters, flagFilter, correctionMap]);

  // Sidebar facets are derived from the unfiltered active-dataset entries
  // so checkbox/letter availability reflects the dataset, not the current
  // filter (otherwise enabling one filter would hide the others).
  const facets = useMemo<DictionaryFacets>(() => {
    const letters = new Set<string>();
    const posCounts: Record<string, number> = {};
    let needsReview = 0;
    let ocrArtifact = 0;
    let nonAlupec = 0;
    for (const e of allEntries) {
      const correction = correctionMap.get(e.headword.toLowerCase());
      const headword = correction?.corrections.word ?? e.headword;
      const firstLetter = headword[0]?.toLowerCase();
      if (firstLetter) letters.add(firstLetter);
      const pos = correction?.corrections.pos ?? e.pos;
      if (pos) {
        posCounts[pos] = (posCounts[pos] ?? 0) + 1;
      }
      const flags = correction?.flags ?? [];
      if (
        flags.includes("needs-review") ||
        (e.confidence === 0 && !correction?.reviewedAt)
      )
        needsReview += 1;
      if (flags.includes("ocr-artifact")) ocrArtifact += 1;
      if (flags.includes("non-alupec")) nonAlupec += 1;
    }
    return {
      letters,
      posCounts,
      flagCounts: { needsReview, ocrArtifact, nonAlupec },
    };
  }, [allEntries, correctionMap]);

  // Progress is across ALL entries of the active dataset (not the filtered
  // subset) so the toolbar bar reflects dataset health, not filter state.
  const progress = useMemo<DictionaryProgress>(() => {
    const total = allEntries.length;
    if (total === 0) {
      return { clean: 0, needsReview: 0, cleanPct: 0, needsReviewPct: 0 };
    }
    let needsReview = 0;
    for (const e of allEntries) {
      const correction = correctionMap.get(e.headword.toLowerCase());
      const hasFlags = (correction?.flags?.length ?? 0) > 0;
      if (hasFlags) {
        needsReview += 1;
        continue;
      }
      if (e.confidence === 0 && !correction?.reviewedAt) needsReview += 1;
    }
    const clean = total - needsReview;
    return {
      clean,
      needsReview,
      cleanPct: (clean / total) * 100,
      needsReviewPct: (needsReview / total) * 100,
    };
  }, [allEntries, correctionMap]);

  // Initialize from URL once on mount (after provider is ready).
  useEffect(() => {
    if (didInitFromUrlRef.current) return;
    if (!provider) return;
    didInitFromUrlRef.current = true;

    const qParam = searchParams?.get("q");
    const selectedParam = searchParams?.get("selectedId");
    const wordParam = searchParams?.get("word");
    const sourceParam = searchParams?.get("source");

    if (qParam) {
      setFiltersRaw((prev) => ({ ...prev, search: qParam }));
    }

    if (sourceParam && registry.getProvider(sourceParam)) {
      setActiveProviderRaw(sourceParam);
    }

    if (selectedParam) {
      setSelectedIdRaw(selectedParam);
      urlSelectionPendingRef.current = true;
    } else if (wordParam) {
      // Legacy ?word=X — resolve against the (possibly switched) provider.
      const targetProvider =
        sourceParam && registry.getProvider(sourceParam)
          ? registry.getProvider(sourceParam)
          : provider;
      const match = targetProvider
        ?.listEntries(0, targetProvider.meta.entryCount)
        .find((e) => e.headword.toLowerCase() === wordParam.toLowerCase());
      if (match) {
        setSelectedIdRaw(match.headword);
        urlSelectionPendingRef.current = true;
      }
    }
  }, [provider, registry, searchParams]);

  // Default selection: first entry of the active dataset if nothing
  // selected. Runs whenever the filtered list changes.
  useEffect(() => {
    if (!didInitFromUrlRef.current) return;
    if (urlSelectionPendingRef.current) {
      // URL-init queued a `setSelectedIdRaw(...)` in the same commit. The
      // rendered `selectedId` is still stale (`null`) here, so a fallthrough
      // would race-write the first entry and erase the URL selection. Skip
      // this pass; the effect re-runs next render with the URL value in
      // `selectedId` and the normal logic takes over.
      urlSelectionPendingRef.current = false;
      return;
    }
    if (selectedId) {
      const found = filteredEntries.some((e) => e.headword === selectedId);
      if (found) return;
      // Selection filtered out — fall back to first visible entry.
      const first = filteredEntries[0];
      setSelectedIdRaw(first ? first.headword : null);
      return;
    }
    const first = filteredEntries[0];
    if (first) setSelectedIdRaw(first.headword);
  }, [filteredEntries, selectedId]);

  const nextEntry = useCallback(() => {
    if (filteredEntries.length === 0) return;
    setSelectedIdRaw((current) => {
      if (!current) return filteredEntries[0]?.headword ?? null;
      const idx = filteredEntries.findIndex((e) => e.headword === current);
      if (idx === -1) return filteredEntries[0]?.headword ?? null;
      const nextIdx = Math.min(idx + 1, filteredEntries.length - 1);
      const next = filteredEntries[nextIdx];
      return next ? next.headword : current;
    });
  }, [filteredEntries]);

  const prevEntry = useCallback(() => {
    if (filteredEntries.length === 0) return;
    setSelectedIdRaw((current) => {
      if (!current) return filteredEntries[0]?.headword ?? null;
      const idx = filteredEntries.findIndex((e) => e.headword === current);
      if (idx === -1) return filteredEntries[0]?.headword ?? null;
      const prevIdx = Math.max(idx - 1, 0);
      const prev = filteredEntries[prevIdx];
      return prev ? prev.headword : current;
    });
  }, [filteredEntries]);

  // Paginate.
  const pageCount = Math.max(1, Math.ceil(filteredEntries.length / pageSize));
  const paginatedEntries = useMemo(
    () => filteredEntries.slice(page * pageSize, (page + 1) * pageSize),
    [filteredEntries, page, pageSize]
  );

  const getCorrectionForWord = useCallback(
    (word: string) => correctionMap.get(word.toLowerCase()),
    [correctionMap]
  );

  const selectedIndex = useMemo(() => {
    if (!selectedId) return null;
    const idx = filteredEntries.findIndex((e) => e.headword === selectedId);
    return idx === -1 ? null : idx + 1;
  }, [filteredEntries, selectedId]);

  const selectedEntry = useMemo<DictEntry | null>(() => {
    if (!selectedId) return null;
    return filteredEntries.find((e) => e.headword === selectedId) ?? null;
  }, [filteredEntries, selectedId]);

  // Resolve `checkedIds` (a Set of correction-overlaid headwords) against the
  // full active-dataset entry list — independent of the current filter, so
  // bulk operations still target rows that were checked before the user
  // narrowed the filter and hid them.
  const checkedEntries = useMemo<DictEntry[]>(() => {
    if (checkedIds.size === 0) return [];
    const byHeadword = new Map<string, DictEntry>();
    for (const e of allEntries) {
      const correction = correctionMap.get(e.headword.toLowerCase());
      const firstDef = e.definitions[0];
      const englishCorrection = correction?.corrections.english;
      const overlaid: DictEntry = correction
        ? {
            ...e,
            headword: correction.corrections.word ?? e.headword,
            definitions:
              englishCorrection && firstDef
                ? [{ ...firstDef, gloss: englishCorrection }]
                : e.definitions,
            pos: correction.corrections.pos ?? e.pos,
          }
        : e;
      byHeadword.set(overlaid.headword, overlaid);
    }
    const out: DictEntry[] = [];
    for (const id of checkedIds) {
      const entry = byHeadword.get(id);
      if (entry) out.push(entry);
    }
    return out;
  }, [allEntries, correctionMap, checkedIds]);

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
    selectedId,
    setSelectedId,
    checkedIds,
    toggleChecked,
    clearChecked,
    flagFilter,
    setFlagFilter,
    progress,
    facets,
    selectedEntry,
    selectedIndex,
    checkedEntries,
    nextEntry,
    prevEntry,
    setQuery,
  };
}
