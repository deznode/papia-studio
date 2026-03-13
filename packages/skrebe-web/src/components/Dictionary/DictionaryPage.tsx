"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { useSearchParams } from "next/navigation";
import { PageHeader } from "@/components/PageHeader";
import { UserMenu } from "@/components/UserMenu";
import type { PartOfSpeech } from "@papia/text-core";
import type { CorrectionFlag } from "@/lib/storage/db";
import { useDictionaryEntries } from "@/hooks/useDictionaryEntries";
import { WordCorrectionService } from "@/lib/storage/word-corrections";
import { DictionarySourceSelector } from "./DictionarySourceSelector";
import { DictionaryFilterRow } from "./DictionaryFilters";
import { DictionaryEntryRow } from "./DictionaryEntryRow";
import { DictionaryExport } from "./DictionaryExport";
import { DictionaryPagination } from "./DictionaryPagination";

const LETTERS = "ABDEFGHIJKLMNOPRSTUVXZ".split("");
const PAGE_SIZES = [10, 15, 25, 50, 100];

export function DictionaryPage() {
  const searchParams = useSearchParams();
  const searchInputRef = useRef<HTMLInputElement>(null);

  const {
    entries,
    totalCount,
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
  } = useDictionaryEntries();

  const [expandedWord, setExpandedWord] = useState<string | null>(null);

  // Deep link from URL params
  useEffect(() => {
    const word = searchParams.get("word");
    const source = searchParams.get("source");
    if (source) setActiveProvider(source);
    if (word) {
      setFilters({ ...filters, search: word });
      setExpandedWord(word.toLowerCase());
    }
    // Only on mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Keyboard shortcuts
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === "/" && !e.metaKey && !e.ctrlKey) {
        const target = e.target as HTMLElement;
        if (
          target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT"
        )
          return;
        e.preventDefault();
        searchInputRef.current?.focus();
      }
      if (e.key === "Escape") {
        setExpandedWord(null);
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);

  const handleSave = useCallback(
    async (
      originalWord: string,
      data: {
        word?: string;
        english?: string;
        pos?: PartOfSpeech;
        flags: string[];
        notes?: string;
      }
    ) => {
      const corrections = {
        ...(data.word !== undefined && { word: data.word }),
        ...(data.english !== undefined && { english: data.english }),
        ...(data.pos !== undefined && { pos: data.pos }),
      };
      const flags = data.flags as CorrectionFlag[];

      const existing = await WordCorrectionService.getByWord(
        activeProvider,
        originalWord
      );

      if (existing) {
        await WordCorrectionService.update(existing.id, {
          corrections,
          flags,
          notes: data.notes,
        });
      } else {
        await WordCorrectionService.create({
          sourceId: activeProvider,
          originalWord,
          corrections,
          flags,
          notes: data.notes,
        });
      }

      setExpandedWord(null);
    },
    [activeProvider]
  );

  return (
    <div className="min-h-screen bg-background">
      <PageHeader
        title="Dictionary"
        actions={<UserMenu isCollapsed={true} popoverDirection="down" />}
      />

      <div className="mx-auto max-w-4xl px-4 py-4 sm:px-6">
        {/* Sticky controls */}
        <div className="sticky top-14 z-10 space-y-3 bg-background pb-4">
          {/* Source selector + export */}
          <div className="flex items-center justify-between">
            <DictionarySourceSelector
              providers={providers}
              activeProvider={activeProvider}
              onSelect={setActiveProvider}
            />
            <DictionaryExport
              sourceId={activeProvider}
              correctionCount={corrections.length}
            />
          </div>

          {/* Search */}
          <input
            ref={searchInputRef}
            type="text"
            placeholder="Search words or definitions... (press / to focus)"
            value={filters.search}
            onChange={(e) => setFilters({ ...filters, search: e.target.value })}
            className="w-full rounded-md border border-border bg-background-secondary px-3 py-2 text-[12px] placeholder:text-foreground-faint focus:ring-2 focus:ring-ring focus:outline-none"
          />

          {/* Filters */}
          <div className="flex items-center justify-between">
            <DictionaryFilterRow filters={filters} onChange={setFilters} />
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-medium text-foreground-faint">
                {totalCount === 0
                  ? "No entries"
                  : `Showing ${(page * pageSize + 1).toLocaleString()}–${Math.min((page + 1) * pageSize, totalCount).toLocaleString()} of ${totalCount.toLocaleString()}`}
              </span>
              <select
                value={pageSize}
                onChange={(e) => setPageSize(Number(e.target.value))}
                className="rounded border border-border bg-background-secondary px-1 py-0.5 text-[10px] text-foreground-muted"
                aria-label="Entries per page"
              >
                {PAGE_SIZES.map((s) => (
                  <option key={s} value={s}>
                    {s} / page
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* A-Z letter filter */}
          <div className="flex flex-wrap gap-1">
            <button
              onClick={() => setFilters({ ...filters, letter: "" })}
              className={`rounded px-2 py-0.5 text-[10px] font-bold transition-colors ${
                filters.letter === ""
                  ? "bg-primary text-primary-foreground"
                  : "bg-background-secondary text-foreground-muted hover:bg-background-tertiary hover:text-foreground"
              }`}
            >
              All
            </button>
            {LETTERS.map((l) => (
              <button
                key={l}
                onClick={() =>
                  setFilters({
                    ...filters,
                    letter:
                      filters.letter === l.toLowerCase() ? "" : l.toLowerCase(),
                  })
                }
                className={`min-w-[24px] rounded px-1 py-0.5 text-[10px] font-bold transition-colors ${
                  filters.letter === l.toLowerCase()
                    ? "bg-primary text-primary-foreground"
                    : "bg-background-secondary text-foreground-muted hover:bg-background-tertiary hover:text-foreground"
                }`}
              >
                {l}
              </button>
            ))}
          </div>
        </div>

        {/* Entry list */}
        <div className="overflow-hidden rounded-lg border border-border bg-background">
          {entries.length === 0 ? (
            <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
              <p className="text-sm font-medium text-foreground-muted">
                No entries found
              </p>
              <p className="mt-1 text-[11px] text-foreground-faint">
                Try adjusting your search or filters
              </p>
            </div>
          ) : (
            entries.map((entry) => {
              // Find the original headword for correction lookup
              // (entry.headword may be the corrected version)
              const correction = getCorrectionForWord(entry.headword);
              const originalWord = correction?.originalWord ?? entry.headword;
              return (
                <DictionaryEntryRow
                  key={`${entry.sourceId}-${originalWord}`}
                  entry={entry}
                  correction={correction}
                  isExpanded={expandedWord === originalWord.toLowerCase()}
                  onToggle={() =>
                    setExpandedWord(
                      expandedWord === originalWord.toLowerCase()
                        ? null
                        : originalWord.toLowerCase()
                    )
                  }
                  onSave={(data) => handleSave(originalWord, data)}
                />
              );
            })
          )}
        </div>

        {/* Pagination */}
        <DictionaryPagination
          page={page}
          pageCount={pageCount}
          onPageChange={setPage}
        />
      </div>
    </div>
  );
}
