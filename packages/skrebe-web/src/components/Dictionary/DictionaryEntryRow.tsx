'use client';

import type { DictEntry, PartOfSpeech } from '@papia/text-core';
import type { WordCorrection } from '@/lib/storage/db';

const POS_LABELS: Record<string, string> = {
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

const DIALECT_COLORS: Record<string, { bg: string; text: string }> = {
  santiago: { bg: 'bg-warning/10', text: 'text-warning' },
  'sao-vicente': { bg: 'bg-primary/10', text: 'text-primary' },
  common: { bg: 'bg-foreground-faint/10', text: 'text-foreground-muted' },
};

interface DictionaryEntryRowProps {
  entry: DictEntry;
  correction?: WordCorrection;
  isExpanded: boolean;
  onToggle: () => void;
  onSave: (corrections: {
    word?: string;
    english?: string;
    pos?: PartOfSpeech;
    flags: string[];
    notes?: string;
  }) => void;
}

export function DictionaryEntryRow({
  entry,
  correction,
  isExpanded,
  onToggle,
  onSave,
}: DictionaryEntryRowProps) {
  const definition = entry.definitions[0];
  const posLabel = entry.pos ? POS_LABELS[entry.pos] ?? entry.pos : null;
  const dialectTag = entry.dialects[0] ?? 'common';
  const dialectColor = DIALECT_COLORS[dialectTag] ?? DIALECT_COLORS.common;
  const hasCorrection = correction && Object.keys(correction.corrections).length > 0;
  const hasFlags = correction && correction.flags.length > 0;

  return (
    <div className="border-b border-border">
      <div
        className="group px-4 py-1.5 cursor-pointer transition-colors hover:bg-background-secondary"
        onClick={onToggle}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-[12px] font-bold text-foreground truncate">
                {entry.headword}
              </span>
              {posLabel && (
                <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-background-tertiary text-foreground-muted">
                  {posLabel}
                </span>
              )}
              <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${dialectColor.bg} ${dialectColor.text}`}>
                {dialectTag}
              </span>
              <span
                title={entry.sourceId === 'peace-corps' ? 'Peace Corps Cape Verde' : entry.sourceId}
                className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-success/10 text-success"
              >
                {entry.sourceId === 'peace-corps' ? 'PC' : entry.sourceId}
              </span>
              {hasCorrection && (
                <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-primary/10 text-primary">
                  Edited
                </span>
              )}
              {hasFlags && correction.flags.map((flag) => (
                <span key={flag} className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-warning/10 text-warning">
                  {flag}
                </span>
              ))}
            </div>
            {definition && (
              <p className="mt-1 text-[11px] text-foreground-muted truncate">
                {definition.gloss}
              </p>
            )}
          </div>
          <div className="flex items-center shrink-0">
            <svg
              className={`w-4 h-4 text-foreground-faint transition-transform ${isExpanded ? 'rotate-180' : ''}`}
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
            </svg>
          </div>
        </div>
      </div>
      {isExpanded && (
        <DictionaryEditForm
          entry={entry}
          correction={correction}
          onSave={onSave}
          onCancel={onToggle}
        />
      )}
    </div>
  );
}

// --- Inline Edit Form ---

import { useState } from 'react';
import type { CorrectionFlag } from '@/lib/storage/db';

const POS_OPTIONS: { value: PartOfSpeech; label: string }[] = [
  { value: 'noun', label: 'Noun' },
  { value: 'verb', label: 'Verb' },
  { value: 'adj', label: 'Adjective' },
  { value: 'adv', label: 'Adverb' },
  { value: 'prep', label: 'Preposition' },
  { value: 'conj', label: 'Conjunction' },
  { value: 'pron', label: 'Pronoun' },
  { value: 'intj', label: 'Interjection' },
  { value: 'art', label: 'Article' },
];

const FLAG_OPTIONS: { value: CorrectionFlag; label: string }[] = [
  { value: 'ocr-artifact', label: 'OCR Artifact' },
  { value: 'non-alupec', label: 'Non-ALUPEC' },
  { value: 'needs-review', label: 'Needs Review' },
];

function DictionaryEditForm({
  entry,
  correction,
  onSave,
  onCancel,
}: {
  entry: DictEntry;
  correction?: WordCorrection;
  onSave: (data: {
    word?: string;
    english?: string;
    pos?: PartOfSpeech;
    flags: string[];
    notes?: string;
  }) => void;
  onCancel: () => void;
}) {
  const [word, setWord] = useState(correction?.corrections.word ?? entry.headword);
  const [english, setEnglish] = useState(
    correction?.corrections.english ?? entry.definitions[0]?.gloss ?? '',
  );
  const [pos, setPos] = useState<string>(
    correction?.corrections.pos ?? entry.pos ?? '',
  );
  const [flags, setFlags] = useState<Set<string>>(
    new Set(correction?.flags ?? []),
  );
  const [notes, setNotes] = useState(correction?.notes ?? '');

  const toggleFlag = (flag: string) => {
    setFlags((prev) => {
      const next = new Set(prev);
      if (next.has(flag)) next.delete(flag);
      else next.add(flag);
      return next;
    });
  };

  const handleSave = () => {
    onSave({
      word: word !== entry.headword ? word : undefined,
      english: english !== (entry.definitions[0]?.gloss ?? '') ? english : undefined,
      pos: pos && pos !== (entry.pos ?? '') ? (pos as PartOfSpeech) : undefined,
      flags: Array.from(flags),
      notes: notes || undefined,
    });
  };

  return (
    <div className="px-4 pb-4 pt-2 bg-background-secondary/50 space-y-3">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="block text-[10px] font-bold uppercase tracking-wider text-foreground-faint mb-1">
            Word
          </label>
          <input
            type="text"
            value={word}
            onChange={(e) => setWord(e.target.value)}
            className="w-full px-2 py-1.5 text-[11px] bg-background border border-border rounded focus:outline-none focus:ring-1 focus:ring-ring"
          />
        </div>
        <div>
          <label className="block text-[10px] font-bold uppercase tracking-wider text-foreground-faint mb-1">
            English
          </label>
          <input
            type="text"
            value={english}
            onChange={(e) => setEnglish(e.target.value)}
            className="w-full px-2 py-1.5 text-[11px] bg-background border border-border rounded focus:outline-none focus:ring-1 focus:ring-ring"
          />
        </div>
      </div>

      <div>
        <label className="block text-[10px] font-bold uppercase tracking-wider text-foreground-faint mb-1">
          Part of Speech
        </label>
        <select
          value={pos}
          onChange={(e) => setPos(e.target.value)}
          className="px-2 py-1.5 text-[11px] bg-background border border-border rounded focus:outline-none focus:ring-1 focus:ring-ring"
        >
          <option value="">Unknown</option>
          {POS_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>{o.label}</option>
          ))}
        </select>
      </div>

      <div>
        <label className="block text-[10px] font-bold uppercase tracking-wider text-foreground-faint mb-1">
          Flags
        </label>
        <div className="flex items-center gap-2 flex-wrap">
          {FLAG_OPTIONS.map((f) => (
            <label key={f.value} className="flex items-center gap-1.5 text-[11px] text-foreground-muted cursor-pointer">
              <input
                type="checkbox"
                checked={flags.has(f.value)}
                onChange={() => toggleFlag(f.value)}
                className="rounded border-border"
              />
              {f.label}
            </label>
          ))}
        </div>
      </div>

      <div>
        <label className="block text-[10px] font-bold uppercase tracking-wider text-foreground-faint mb-1">
          Notes
        </label>
        <textarea
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          rows={2}
          className="w-full px-2 py-1.5 text-[11px] bg-background border border-border rounded focus:outline-none focus:ring-1 focus:ring-ring resize-none"
          placeholder="Optional notes about this correction..."
        />
      </div>

      <div className="flex items-center gap-2 pt-1">
        <button
          onClick={handleSave}
          className="px-3 py-1.5 text-[11px] font-bold bg-primary text-primary-foreground hover:bg-primary-hover rounded-md transition-all shadow-sm"
        >
          Save Correction
        </button>
        <button
          onClick={onCancel}
          className="px-3 py-1.5 text-[11px] font-medium text-foreground-muted hover:text-foreground transition-colors"
        >
          Cancel
        </button>
      </div>
    </div>
  );
}
