'use client';

import { useState, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import type { UserWord, WordCorrection } from '@/lib/storage/db';
import type { PartOfSpeech, Dialect, DictEntry } from '@papia/text-core';
import { createDefaultRegistry } from '@papia/text-core';

type PanelTab = 'my-words' | 'browse';

interface WordListPanelProps {
  words: UserWord[];
  corrections?: WordCorrection[];
  isExpanded: boolean;
  onToggleExpanded: () => void;
  onAdd: () => void;
  onEdit: (word: UserWord) => void;
  onDelete: (wordId: string) => void;
  onImport: () => void;
  onExport: () => void;
  isImporting?: boolean;
  /** When true, hides panel chrome (header) for use inside a BottomSheet */
  embedded?: boolean;
}

const POS_LABELS: Record<PartOfSpeech, string> = {
  noun: 'n',
  verb: 'v',
  adj: 'adj',
  adv: 'adv',
  prep: 'prep',
  conj: 'conj',
  pron: 'pron',
  intj: 'intj',
  art: 'art',
  other: '?',
  unknown: '?',
};

const DIALECT_STYLES: Record<Dialect, { bg: string; text: string; label: string }> = {
  badiu: { bg: 'bg-warning/10', text: 'text-warning', label: 'Badiu' },
  sanpajudu: { bg: 'bg-primary/10', text: 'text-primary', label: 'Sanpajudu' },
  common: { bg: 'bg-foreground-faint/10', text: 'text-foreground-muted', label: 'Common' },
};

const registry = createDefaultRegistry();

export function WordListPanel({
  words,
  corrections = [],
  isExpanded,
  onToggleExpanded,
  onAdd,
  onEdit,
  onDelete,
  onImport,
  onExport,
  isImporting = false,
  embedded = false,
}: WordListPanelProps) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<PanelTab>('my-words');
  const [searchQuery, setSearchQuery] = useState('');

  // Filter words by search query (My Words tab)
  const filteredWords = searchQuery
    ? words.filter(
        (w) =>
          w.word.toLowerCase().includes(searchQuery.toLowerCase()) ||
          w.english?.toLowerCase().includes(searchQuery.toLowerCase())
      )
    : words;

  // Browse tab: dictionary entries from registry
  const browseEntries = useMemo(() => {
    if (activeTab !== 'browse') return [];
    if (searchQuery) {
      return registry.search(searchQuery, { limit: 50 });
    }
    const provider = registry.getProvider('peace-corps');
    return provider ? provider.listEntries(0, 50) : [];
  }, [activeTab, searchQuery]);

  // Build correction lookup for browse tab
  const correctionSet = useMemo(() => {
    const set = new Set<string>();
    for (const c of corrections) {
      set.add(c.originalWord.toLowerCase());
    }
    return set;
  }, [corrections]);

  const Wrapper = embedded ? 'div' : 'aside';

  return (
    <Wrapper
      className={embedded
        ? 'flex flex-col flex-1 bg-background overflow-hidden'
        : `flex flex-col border-l border-border bg-background shrink-0 transition-all duration-200 ${
            isExpanded ? 'w-80' : 'w-0 border-l-0'
          } overflow-hidden`
      }
    >
      {/* Header — hidden when embedded (BottomSheet provides title + actions) */}
      {!embedded && (
      <div className="flex items-center justify-between h-9 px-4 border-b border-border shrink-0">
        <div className="flex items-center gap-2">
          <span className="text-[10px] font-bold uppercase tracking-wider text-foreground-faint">
            Dictionary
          </span>
          {words.length > 0 && (
            <span className="inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full bg-foreground-faint/15 text-[10px] font-bold text-foreground-muted">
              {words.length}
            </span>
          )}
        </div>
        <div className="flex items-center gap-1">
          <button
            onClick={onAdd}
            className="p-1 text-foreground-muted hover:text-foreground hover:bg-background-secondary rounded transition-colors"
            title="Add word (Cmd+K)"
            aria-label="Add word"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
            </svg>
          </button>
          <button
            onClick={onToggleExpanded}
            className="p-1 text-foreground-muted hover:text-foreground hover:bg-background-secondary rounded transition-colors"
            title="Collapse panel"
            aria-label="Collapse panel"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
      </div>
      )}

      {/* Tab Toggle */}
      <div className="flex border-b border-border shrink-0">
        <button
          onClick={() => setActiveTab('my-words')}
          className={`flex-1 py-1.5 text-[10px] font-bold uppercase tracking-wider transition-colors ${
            activeTab === 'my-words'
              ? 'text-foreground border-b-2 border-primary'
              : 'text-foreground-faint hover:text-foreground-muted'
          }`}
        >
          My Words
        </button>
        <button
          onClick={() => setActiveTab('browse')}
          className={`flex-1 py-1.5 text-[10px] font-bold uppercase tracking-wider transition-colors ${
            activeTab === 'browse'
              ? 'text-foreground border-b-2 border-primary'
              : 'text-foreground-faint hover:text-foreground-muted'
          }`}
        >
          Browse
        </button>
      </div>

      {/* Search */}
      <div className="px-4 py-2 border-b border-border">
        <input
          type="text"
          placeholder={activeTab === 'my-words' ? 'Search words...' : 'Search dictionary...'}
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="w-full px-2 py-1.5 text-[11px] bg-background-secondary border border-border rounded focus:outline-none focus:ring-1 focus:ring-ring placeholder:text-foreground-faint"
        />
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto">
        {activeTab === 'my-words' ? (
          /* My Words Tab */
          words.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center py-12 px-6 text-center">
              <div className="w-10 h-10 rounded-full bg-background-tertiary flex items-center justify-center mb-3">
                <svg className="w-5 h-5 text-foreground-muted" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 5h12M9 3v2m1.048 9.5A18.022 18.022 0 016.412 9m6.088 9h7M11 21l5-10 5 10M12.751 5C11.783 10.77 8.07 15.61 3 18.129" />
                </svg>
              </div>
              <p className="text-sm font-medium text-foreground-muted">No custom words</p>
              <p className="text-[11px] text-foreground-faint mt-1 mb-4">
                Add words to extend the dictionary
              </p>
              <button
                onClick={onAdd}
                className="px-3 py-1.5 text-[11px] font-bold bg-primary text-primary-foreground hover:bg-primary-hover rounded-md transition-all shadow-sm"
              >
                Add First Word
              </button>
            </div>
          ) : filteredWords.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center py-8 px-6 text-center">
              <p className="text-[11px] text-foreground-muted">No words match &quot;{searchQuery}&quot;</p>
            </div>
          ) : (
            filteredWords.map((word) => (
              <WordRow
                key={word.id}
                word={word}
                onEdit={() => onEdit(word)}
                onDelete={() => onDelete(word.id)}
              />
            ))
          )
        ) : (
          /* Browse Tab */
          browseEntries.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center py-8 px-6 text-center">
              <p className="text-[11px] text-foreground-muted">
                {searchQuery ? `No entries match "${searchQuery}"` : 'No entries available'}
              </p>
            </div>
          ) : (
            browseEntries.map((entry) => (
              <BrowseRow
                key={`${entry.sourceId}-${entry.headword}`}
                entry={entry}
                hasCorrection={correctionSet.has(entry.headword.toLowerCase())}
                onClick={() => router.push(`/dictionary?word=${encodeURIComponent(entry.headword)}`)}
              />
            ))
          )
        )}
      </div>

      {/* Footer */}
      <div className="h-10 px-4 border-t border-border flex items-center justify-between bg-background-secondary/50 shrink-0">
        <span className="text-[10px] font-medium text-foreground-faint">
          {activeTab === 'my-words'
            ? (filteredWords.length !== words.length
              ? `${filteredWords.length} of ${words.length}`
              : `${words.length} word${words.length !== 1 ? 's' : ''}`)
            : `${browseEntries.length} entries`}
        </span>
        {activeTab === 'my-words' && (
        <div className="flex items-center gap-2">
          <button
            onClick={onImport}
            disabled={isImporting}
            className="text-[10px] font-medium text-foreground-faint hover:text-foreground transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            title="Import dictionary"
          >
            {isImporting ? 'Importing...' : 'Import'}
          </button>
          <span className="text-foreground-faint">|</span>
          <button
            onClick={onExport}
            className="text-[10px] font-medium text-foreground-faint hover:text-foreground transition-colors"
            title="Export dictionary"
          >
            Export
          </button>
        </div>
        )}
      </div>
    </Wrapper>
  );
}

function WordRow({
  word,
  onEdit,
  onDelete,
}: {
  word: UserWord;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const dialectStyle = word.dialect ? DIALECT_STYLES[word.dialect] : DIALECT_STYLES.common;

  return (
    <div
      className="group px-4 py-2.5 border-b border-border cursor-pointer transition-colors hover:bg-background-secondary"
      onClick={onEdit}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span className="text-[12px] font-bold text-foreground truncate">
              {word.word}
            </span>
            {word.pos && (
              <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-background-tertiary text-foreground-muted">
                {POS_LABELS[word.pos] ?? word.pos}
              </span>
            )}
            <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${dialectStyle.bg} ${dialectStyle.text}`}>
              {dialectStyle.label}
            </span>
          </div>
          {word.english && (
            <p className="mt-1 text-[11px] text-foreground-muted truncate">
              {word.english}
            </p>
          )}
          {word.notes && (
            <p className="mt-0.5 text-[10px] text-foreground-faint truncate italic">{word.notes}</p>
          )}
        </div>

        <div className="flex items-center gap-1 shrink-0 opacity-100 md:opacity-0 md:group-hover:opacity-100 transition-opacity">
          <button
            onClick={(e) => { e.stopPropagation(); onEdit(); }}
            className="p-1 text-foreground-muted hover:text-foreground hover:bg-background-tertiary rounded transition-colors"
            title="Edit word"
            aria-label="Edit word"
          >
            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
            </svg>
          </button>
          <button
            onClick={(e) => { e.stopPropagation(); onDelete(); }}
            className="p-1 text-foreground-muted hover:text-destructive hover:bg-destructive/10 rounded transition-colors"
            title="Delete word"
            aria-label="Delete word"
          >
            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
            </svg>
          </button>
        </div>
      </div>
    </div>
  );
}

/** Read-only row for the Browse tab */
function BrowseRow({
  entry,
  hasCorrection,
  onClick,
}: {
  entry: DictEntry;
  hasCorrection: boolean;
  onClick: () => void;
}) {
  const posLabel = entry.pos ? (POS_LABELS[entry.pos] ?? entry.pos) : null;
  const dialectTag = entry.dialects[0] ?? 'common';
  const dialectKey = dialectTag === 'santiago' ? 'badiu' : dialectTag === 'sao-vicente' ? 'sanpajudu' : 'common';
  const dialectStyle = DIALECT_STYLES[dialectKey as Dialect] ?? DIALECT_STYLES.common;
  const definition = entry.definitions[0];

  return (
    <div
      className="px-4 py-2.5 border-b border-border cursor-pointer transition-colors hover:bg-background-secondary"
      onClick={onClick}
    >
      <div className="min-w-0">
        <div className="flex items-center gap-2">
          <span className="text-[12px] font-bold text-foreground truncate">
            {entry.headword}
          </span>
          {posLabel && (
            <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-background-tertiary text-foreground-muted">
              {posLabel}
            </span>
          )}
          <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${dialectStyle.bg} ${dialectStyle.text}`}>
            {dialectStyle.label}
          </span>
          <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-success/10 text-success">
            {entry.sourceId === 'peace-corps' ? 'PC' : entry.sourceId}
          </span>
          {hasCorrection && (
            <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-primary/10 text-primary">
              Edited
            </span>
          )}
        </div>
        {definition && (
          <p className="mt-1 text-[11px] text-foreground-muted truncate">
            {definition.gloss}
          </p>
        )}
      </div>
    </div>
  );
}