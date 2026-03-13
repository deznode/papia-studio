'use client';

import type { PartOfSpeech, DialectTag } from '@papia/text-core';
import type { DictionaryFilters as Filters } from '@/hooks/useDictionaryEntries';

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

const DIALECT_OPTIONS: { value: DialectTag; label: string }[] = [
  { value: 'santiago', label: 'Santiago' },
  { value: 'sao-vicente', label: 'S. Vicente' },
  { value: 'common', label: 'Common' },
];

interface DictionaryFiltersProps {
  filters: Filters;
  onChange: (filters: Filters) => void;
}

export function DictionaryFilterRow({ filters, onChange }: DictionaryFiltersProps) {
  return (
    <div className="flex items-center gap-2 flex-wrap">
      <select
        value={filters.pos}
        onChange={(e) => onChange({ ...filters, pos: e.target.value as PartOfSpeech | '' })}
        className="px-2 py-1.5 text-[11px] bg-background-secondary border border-border rounded focus:outline-none focus:ring-1 focus:ring-ring"
      >
        <option value="">All POS</option>
        {POS_OPTIONS.map((o) => (
          <option key={o.value} value={o.value}>{o.label}</option>
        ))}
      </select>

      <select
        value={filters.dialect}
        onChange={(e) => onChange({ ...filters, dialect: e.target.value as DialectTag | '' })}
        className="px-2 py-1.5 text-[11px] bg-background-secondary border border-border rounded focus:outline-none focus:ring-1 focus:ring-ring"
      >
        <option value="">All Dialects</option>
        {DIALECT_OPTIONS.map((o) => (
          <option key={o.value} value={o.value}>{o.label}</option>
        ))}
      </select>

      <label className="flex items-center gap-1.5 text-[11px] text-foreground-muted cursor-pointer">
        <input
          type="checkbox"
          checked={filters.flagsOnly}
          onChange={(e) => onChange({ ...filters, flagsOnly: e.target.checked })}
          className="rounded border-border"
        />
        Flagged only
      </label>
    </div>
  );
}
