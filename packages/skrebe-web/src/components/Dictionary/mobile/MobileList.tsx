"use client";

import { useMemo } from "react";
import { LANGUAGE, type DictEntry, type DictMeta } from "@papia/text-core";
import type { WordCorrection } from "@/lib/storage/db";
import { isUnverifiedEntry } from "@/lib/dictionary/visibility";
import type {
  DictionaryFacets,
  DictionaryFilters,
  DictionaryProgress,
  FlagFilter,
} from "@/hooks/useDictionaryEntries";

export interface MobileListProps {
  entries: DictEntry[];
  totalCount: number;
  providers: DictMeta[];
  activeProvider: string;
  filters: DictionaryFilters;
  setFilters: (filters: DictionaryFilters) => void;
  flagFilter: FlagFilter;
  facets: DictionaryFacets;
  setQuery: (q: string) => void;
  getCorrectionForWord: (word: string) => WordCorrection | undefined;
  page: number;
  pageCount: number;
  setPage: (n: number) => void;
  progress: DictionaryProgress;
  onOpenFilters: () => void;
  onSelectEntry: (uid: string) => void;
  onOpenFab: () => void;
}

const DATASET_DOT_COLORS: Record<string, string> = {
  "peace-corps": "var(--primary)",
};

function formatNumber(n: number): string {
  return n.toLocaleString("en-US");
}

interface LetterGroup {
  letter: string;
  entries: DictEntry[];
}

function groupByLetter(entries: DictEntry[]): LetterGroup[] {
  const groups = new Map<string, DictEntry[]>();
  for (const entry of entries) {
    const letter = entry.headword[0]?.toUpperCase() ?? "?";
    const bucket = groups.get(letter);
    if (bucket) {
      bucket.push(entry);
    } else {
      groups.set(letter, [entry]);
    }
  }
  return Array.from(groups.entries()).map(([letter, items]) => ({
    letter,
    entries: items,
  }));
}

function PosChipLabel({ pos }: { pos: string }): string {
  // tiny helper for readability — kept as fn for parity with desktop sidebar
  return pos ? pos : "All POS";
}

export function MobileList(props: MobileListProps) {
  const {
    entries,
    totalCount,
    providers,
    activeProvider,
    filters,
    flagFilter,
    facets,
    setQuery,
    getCorrectionForWord,
    page,
    pageCount,
    setPage,
    progress,
    onOpenFilters,
    onSelectEntry,
    onOpenFab,
  } = props;

  const activeMeta = useMemo(
    () => providers.find((p) => p.id === activeProvider),
    [providers, activeProvider]
  );

  const groups = useMemo(() => groupByLetter(entries), [entries]);
  const dotColor = DATASET_DOT_COLORS[activeProvider] ?? "var(--primary)";
  const flaggedCount =
    facets.flagCounts.needsReview +
    facets.flagCounts.ocrArtifact +
    facets.flagCounts.nonAlupec;
  const flaggedActive =
    flagFilter.review || flagFilter.ocr || flagFilter.nonalupec;

  return (
    <div className="relative flex h-full flex-1 flex-col overflow-hidden">
      {/* Search input */}
      <div className="bg-white px-4 py-3">
        <div className="relative">
          <svg
            className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#A1A1A6]"
            viewBox="0 0 20 20"
            fill="currentColor"
            aria-hidden="true"
          >
            <path
              fillRule="evenodd"
              d="M9 3.5a5.5 5.5 0 1 0 3.36 9.84l3.4 3.4a.75.75 0 0 0 1.06-1.06l-3.4-3.4A5.5 5.5 0 0 0 9 3.5Zm-4 5.5a4 4 0 1 1 8 0 4 4 0 0 1-8 0Z"
              clipRule="evenodd"
            />
          </svg>
          <input
            type="search"
            inputMode="search"
            defaultValue={filters.search}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buska palavra…"
            aria-label="Search dictionary"
            className="block h-10 w-full rounded-[10px] bg-[#F2F2F7] pr-3 pl-9 text-[15px] text-[#1C1C1E] placeholder:text-[#A1A1A6] focus:ring-2 focus:ring-[var(--ring)] focus:ring-offset-2 focus:ring-offset-white focus:outline-none"
          />
        </div>
      </div>

      {/* Chip filter row */}
      <div className="border-b border-[#E5E5EA] bg-white pb-3">
        <div className="flex gap-2 overflow-x-auto px-4">
          <button
            type="button"
            onClick={onOpenFilters}
            aria-label="Open filters"
            className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[var(--primary)] px-3 py-[7px] text-[13px] font-semibold text-white"
          >
            <svg
              className="h-3.5 w-3.5"
              viewBox="0 0 16 16"
              fill="currentColor"
              aria-hidden="true"
            >
              <path d="M2 4a1 1 0 0 1 1-1h10a1 1 0 1 1 0 2H3a1 1 0 0 1-1-1Zm2 4a1 1 0 0 1 1-1h6a1 1 0 1 1 0 2H5a1 1 0 0 1-1-1Zm3 4a1 1 0 0 1 1-1h2a1 1 0 1 1 0 2H8a1 1 0 0 1-1-1Z" />
            </svg>
            Filters
          </button>
          <button
            type="button"
            onClick={onOpenFilters}
            className="inline-flex shrink-0 items-center rounded-full border border-[#E5E5EA] bg-white px-3 py-[7px] text-[13px] font-semibold text-[#1C1C1E]"
          >
            <PosChipLabel pos={filters.pos} />
          </button>
          {filters.dialect ? (
            <button
              type="button"
              onClick={onOpenFilters}
              className="inline-flex shrink-0 items-center rounded-full border border-[#E5E5EA] bg-white px-3 py-[7px] text-[13px] font-semibold text-[#1C1C1E] capitalize"
            >
              {filters.dialect}
            </button>
          ) : null}
          <button
            type="button"
            onClick={onOpenFilters}
            aria-pressed={flaggedActive}
            className={
              flaggedActive
                ? "inline-flex shrink-0 items-center gap-1 rounded-full bg-[oklch(0.82_0.16_85_/_0.18)] px-3 py-[7px] text-[13px] font-semibold text-[var(--warning)]"
                : "inline-flex shrink-0 items-center gap-1 rounded-full border border-[#E5E5EA] bg-white px-3 py-[7px] text-[13px] font-semibold text-[#1C1C1E]"
            }
          >
            Flagged
            <span aria-hidden="true">·</span>
            <span>{flaggedCount}</span>
          </button>
        </div>
      </div>

      {/* Dataset header */}
      <div className="bg-[#F5F5F7] px-4 pt-5 pb-2">
        <p className="text-[11px] font-semibold tracking-[0.06em] text-[#6E6E73] uppercase">
          Dataset
        </p>
        <div className="mt-1.5 flex items-start justify-between gap-3">
          <button
            type="button"
            onClick={onOpenFilters}
            className="flex items-center gap-2 text-left"
          >
            <span
              className="inline-block h-2.5 w-2.5 rounded-full"
              style={{ backgroundColor: dotColor }}
              aria-hidden="true"
            />
            <span className="text-[17px] font-bold text-[#1C1C1E]">
              {activeMeta?.shortName === "PC"
                ? "Peace Corps"
                : (activeMeta?.shortName ?? "Dataset")}
            </span>
            <svg
              className="h-4 w-4 text-[#A1A1A6]"
              viewBox="0 0 16 16"
              fill="currentColor"
              aria-hidden="true"
            >
              <path d="M4.22 6.22a.75.75 0 0 1 1.06 0L8 8.94l2.72-2.72a.75.75 0 1 1 1.06 1.06L8.53 10.53a.75.75 0 0 1-1.06 0L4.22 7.28a.75.75 0 0 1 0-1.06Z" />
            </svg>
          </button>
          <div className="text-right">
            <p className="text-[13px] font-semibold text-[#1C1C1E]">
              {formatNumber(progress.clean + progress.needsReview)} words
            </p>
            {progress.needsReview > 0 ? (
              <p className="text-[12px] font-semibold text-[var(--warning)]">
                {formatNumber(progress.needsReview)} to review
              </p>
            ) : null}
          </div>
        </div>
      </div>

      {/* Letter sections + entry cards (scrollable) */}
      <div className="flex-1 overflow-y-auto px-4 pb-32">
        {entries.length === 0 ? (
          <div className="mt-12 text-center text-[14px] text-[#6E6E73]">
            <p className="font-semibold text-[#1C1C1E]">No entries</p>
            <p className="mt-1">
              {filters.search ? "Try a different search." : "No words yet."}
            </p>
          </div>
        ) : (
          groups.map((group) => (
            <section key={group.letter} className="mt-5 first:mt-2">
              <div className="mb-2 flex items-baseline gap-2 px-1">
                <span className="text-[36px] leading-none font-bold text-[var(--primary)]">
                  {group.letter}
                </span>
                <span className="text-[12px] text-[#A1A1A6]">
                  {group.entries.length}{" "}
                  {group.entries.length === 1 ? "entry" : "entries"}
                </span>
              </div>
              <ul className="overflow-hidden rounded-[12px] border border-[#E5E5EA] bg-white">
                {group.entries.map((entry, idx) => {
                  const correction = getCorrectionForWord(entry.headword);
                  const isFlagged =
                    (correction?.flags?.length ?? 0) > 0 ||
                    isUnverifiedEntry(entry, correction);
                  const english = entry.definitions[0]?.gloss ?? "";
                  return (
                    <li
                      key={entry.uid}
                      className={
                        idx < group.entries.length - 1
                          ? "border-b border-[#E5E5EA]"
                          : ""
                      }
                    >
                      <button
                        type="button"
                        onClick={() => onSelectEntry(entry.uid)}
                        className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left active:bg-[#F5F5F7]"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <span
                              lang={LANGUAGE.KRIOLU}
                              className="text-[17px] font-bold text-[#1C1C1E]"
                            >
                              {entry.headword}
                            </span>
                            {entry.pos ? (
                              <span className="text-[12px] text-[#A1A1A6] italic">
                                {entry.pos}
                              </span>
                            ) : null}
                            {isFlagged ? (
                              <span className="rounded-md bg-[oklch(0.82_0.16_85_/_0.16)] px-1.5 py-0.5 text-[10px] font-bold tracking-wide text-[var(--warning)] uppercase">
                                review
                              </span>
                            ) : null}
                          </div>
                          {english ? (
                            <p className="mt-0.5 truncate text-[14px] text-[#6E6E73]">
                              {english}
                            </p>
                          ) : null}
                        </div>
                        <svg
                          className="h-4 w-4 shrink-0 text-[#A1A1A6]"
                          viewBox="0 0 16 16"
                          fill="currentColor"
                          aria-hidden="true"
                        >
                          <path d="M6.22 4.22a.75.75 0 0 1 1.06 0l3.25 3.25a.75.75 0 0 1 0 1.06L7.28 11.78a.75.75 0 0 1-1.06-1.06L8.94 8 6.22 5.28a.75.75 0 0 1 0-1.06Z" />
                        </svg>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))
        )}

        {/* Pagination footer */}
        {pageCount > 1 ? (
          <div className="mt-6 flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setPage(Math.max(0, page - 1))}
              disabled={page === 0}
              className="inline-flex items-center justify-center rounded-full border border-[#E5E5EA] bg-white px-4 py-2 text-[13px] font-semibold text-[#1C1C1E] disabled:opacity-40"
            >
              ← Prev
            </button>
            <span className="text-[12px] text-[#6E6E73]">
              Page {page + 1} of {pageCount} · {formatNumber(totalCount)}{" "}
              results
            </span>
            <button
              type="button"
              onClick={() => setPage(Math.min(pageCount - 1, page + 1))}
              disabled={page >= pageCount - 1}
              className="inline-flex items-center justify-center rounded-full border border-[#E5E5EA] bg-white px-4 py-2 text-[13px] font-semibold text-[#1C1C1E] disabled:opacity-40"
            >
              Next →
            </button>
          </div>
        ) : null}
      </div>

      {/* FAB */}
      <button
        type="button"
        onClick={onOpenFab}
        aria-label="Suggest a fix"
        className="fixed right-5 bottom-6 z-40 inline-flex h-14 w-14 cursor-pointer items-center justify-center rounded-full bg-[var(--primary)] text-white"
        style={{ boxShadow: "0 8px 24px oklch(0.55 0.2 260 / 0.35)" }}
      >
        <svg
          className="h-6 w-6"
          viewBox="0 0 24 24"
          fill="currentColor"
          aria-hidden="true"
        >
          <path d="M11.25 5.75a.75.75 0 0 1 1.5 0v5.5h5.5a.75.75 0 0 1 0 1.5h-5.5v5.5a.75.75 0 0 1-1.5 0v-5.5h-5.5a.75.75 0 0 1 0-1.5h5.5v-5.5Z" />
        </svg>
      </button>
    </div>
  );
}
