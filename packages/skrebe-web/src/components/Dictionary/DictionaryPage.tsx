'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { ArrowLeft, Settings } from 'lucide-react';
import type { PartOfSpeech } from '@papia/text-core';
import type { CorrectionFlag } from '@/lib/storage/db';
import { useDictionaryEntries } from '@/hooks/useDictionaryEntries';
import { WordCorrectionService } from '@/lib/storage/word-corrections';
import { DictionarySourceSelector } from './DictionarySourceSelector';
import { DictionaryFilterRow } from './DictionaryFilters';
import { DictionaryEntryRow } from './DictionaryEntryRow';
import { DictionaryExport } from './DictionaryExport';
import { DictionaryPagination } from './DictionaryPagination';

const LETTERS = 'ABDEFGHIJKLMNOPRSTUVXZ'.split('');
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
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="sticky top-0 z-20 h-14 border-b border-border bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
        <div className="mx-auto flex h-14 max-w-4xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="flex items-center gap-1.5 p-1.5 hover:bg-background-tertiary rounded-md text-foreground-muted hover:text-foreground transition-colors"
              title="Back to Skrebe"
            >
              <ArrowLeft className="w-4 h-4" />
              <span className="text-xs font-medium hidden sm:inline">Back</span>
            </Link>
            <div className="h-4 w-px bg-border" />
            <h1 className="text-sm font-bold text-foreground">Dictionary</h1>
          </div>
          <Link
            href="/settings"
            className="flex items-center gap-1.5 p-1.5 hover:bg-background-tertiary rounded-md text-foreground-muted hover:text-foreground transition-colors"
            title="Settings"
          >
            <Settings className="w-4 h-4" />
          </Link>
        </div>
      </header>

      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-4">
      {/* Sticky controls */}
      <div className="sticky top-14 z-10 bg-background pb-4 space-y-3">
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
          <div className="flex items-center gap-2">
            <span className="text-[10px] font-medium text-foreground-faint">
              {totalCount === 0
                ? 'No entries'
                : `Showing ${(page * pageSize + 1).toLocaleString()}–${Math.min((page + 1) * pageSize, totalCount).toLocaleString()} of ${totalCount.toLocaleString()}`}
            </span>
            <select
              value={pageSize}
              onChange={(e) => setPageSize(Number(e.target.value))}
              className="text-[10px] bg-background-secondary border border-border rounded px-1 py-0.5 text-foreground-muted"
              aria-label="Entries per page"
            >
              {PAGE_SIZES.map((s) => (
                <option key={s} value={s}>{s} / page</option>
              ))}
            </select>
          </div>
        </div>

        {/* A-Z letter filter */}
        <div className="flex flex-wrap gap-1">
          <button
            onClick={() => setFilters({ ...filters, letter: '' })}
            className={`px-2 py-0.5 rounded text-[10px] font-bold transition-colors ${
              filters.letter === ''
                ? 'bg-primary text-primary-foreground'
                : 'bg-background-secondary text-foreground-muted hover:text-foreground hover:bg-background-tertiary'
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
                  letter: filters.letter === l.toLowerCase() ? '' : l.toLowerCase(),
                })
              }
              className={`min-w-[24px] px-1 py-0.5 rounded text-[10px] font-bold transition-colors ${
                filters.letter === l.toLowerCase()
                  ? 'bg-primary text-primary-foreground'
                  : 'bg-background-secondary text-foreground-muted hover:text-foreground hover:bg-background-tertiary'
              }`}
            >
              {l}
            </button>
          ))}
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
      <DictionaryPagination page={page} pageCount={pageCount} onPageChange={setPage} />
      </div>
    </div>
  );
}
