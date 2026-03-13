'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import type { PartOfSpeech } from '@papia/text-core';
import type { CorrectionFlag } from '@/lib/storage/db';
import { useDictionaryEntries } from '@/hooks/useDictionaryEntries';
import { WordCorrectionService } from '@/lib/storage/word-corrections';
import { DictionarySourceSelector } from './DictionarySourceSelector';
import { DictionaryFilterRow } from './DictionaryFilters';
import { DictionaryEntryRow } from './DictionaryEntryRow';
import { DictionaryExport } from './DictionaryExport';

export function DictionaryPage() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const searchInputRef = useRef<HTMLInputElement>(null);

  const {
    entries,
    totalCount,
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
  } = useDictionaryEntries();

  const [expandedWord, setExpandedWord] = useState<string | null>(null);

  // Deep link from URL params
  useEffect(() => {
    const word = searchParams.get('word');
    const source = searchParams.get('source');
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
      if (e.key === '/' && !e.metaKey && !e.ctrlKey) {
        const target = e.target as HTMLElement;
        if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT') return;
        e.preventDefault();
        searchInputRef.current?.focus();
      }
      if (e.key === 'Escape') {
        setExpandedWord(null);
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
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
      },
    ) => {
      const existing = await WordCorrectionService.getByWord(activeProvider, originalWord);

      if (existing) {
        await WordCorrectionService.update(existing.id, {
          corrections: {
            ...(data.word !== undefined && { word: data.word }),
            ...(data.english !== undefined && { english: data.english }),
            ...(data.pos !== undefined && { pos: data.pos }),
          },
          flags: data.flags as CorrectionFlag[],
          notes: data.notes,
        });
      } else {
        await WordCorrectionService.create({
          sourceId: activeProvider,
          originalWord,
          corrections: {
            ...(data.word !== undefined && { word: data.word }),
            ...(data.english !== undefined && { english: data.english }),
            ...(data.pos !== undefined && { pos: data.pos }),
          },
          flags: data.flags as CorrectionFlag[],
          notes: data.notes,
        });
      }

      setExpandedWord(null);
    },
    [activeProvider],
  );

  return (
    <div className="max-w-4xl mx-auto px-6 py-8">
      {/* Header */}
      <div className="mb-6">
        <h1 className="text-lg font-bold text-foreground">Dictionary Browser</h1>
        <p className="text-[12px] text-foreground-muted mt-1">
          Browse, search, and correct ALUPEC dictionary entries
        </p>
      </div>

      {/* Sticky controls */}
      <div className="sticky top-0 z-10 bg-background pb-4 space-y-3">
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
          className="w-full px-3 py-2 text-[12px] bg-background-secondary border border-border rounded-md focus:outline-none focus:ring-2 focus:ring-ring placeholder:text-foreground-faint"
        />

        {/* Filters */}
        <div className="flex items-center justify-between">
          <DictionaryFilterRow filters={filters} onChange={setFilters} />
          <span className="text-[10px] font-medium text-foreground-faint">
            {totalCount.toLocaleString()} entries
          </span>
        </div>
      </div>

      {/* Entry list */}
      <div className="border border-border rounded-lg overflow-hidden bg-background">
        {entries.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 px-6 text-center">
            <p className="text-sm font-medium text-foreground-muted">No entries found</p>
            <p className="text-[11px] text-foreground-faint mt-1">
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
                      : originalWord.toLowerCase(),
                  )
                }
                onSave={(data) => handleSave(originalWord, data)}
              />
            );
          })
        )}
      </div>

      {/* Pagination */}
      {pageCount > 1 && (
        <div className="flex items-center justify-center gap-2 mt-4">
          <button
            onClick={() => setPage(Math.max(0, page - 1))}
            disabled={page === 0}
            className="px-3 py-1.5 text-[11px] font-medium bg-background-secondary text-foreground-muted hover:text-foreground rounded transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
          >
            Previous
          </button>
          <span className="text-[11px] text-foreground-muted">
            Page {page + 1} of {pageCount}
          </span>
          <button
            onClick={() => setPage(Math.min(pageCount - 1, page + 1))}
            disabled={page >= pageCount - 1}
            className="px-3 py-1.5 text-[11px] font-medium bg-background-secondary text-foreground-muted hover:text-foreground rounded transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
          >
            Next
          </button>
        </div>
      )}
    </div>
  );
}
