"use client";

import type { PartOfSpeech, DialectTag } from "@papia/text-core";
import type { DictionaryFilters as Filters } from "@/hooks/useDictionaryEntries";
import { POS_OPTIONS } from "@/lib/dictionary-constants";

const DIALECT_OPTIONS: { value: DialectTag; label: string }[] = [
  { value: "santiago", label: "Santiago" },
  { value: "sao-vicente", label: "S. Vicente" },
  { value: "common", label: "Common" },
];

interface DictionaryFiltersProps {
  filters: Filters;
  onChange: (filters: Filters) => void;
}

export function DictionaryFilterRow({
  filters,
  onChange,
}: DictionaryFiltersProps) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <select
        value={filters.pos}
        onChange={(e) =>
          onChange({ ...filters, pos: e.target.value as PartOfSpeech | "" })
        }
        className="rounded border border-border bg-background-secondary px-2 py-1.5 text-[11px] focus:ring-1 focus:ring-ring focus:outline-none"
      >
        <option value="">All POS</option>
        {POS_OPTIONS.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>

      <select
        value={filters.dialect}
        onChange={(e) =>
          onChange({ ...filters, dialect: e.target.value as DialectTag | "" })
        }
        className="rounded border border-border bg-background-secondary px-2 py-1.5 text-[11px] focus:ring-1 focus:ring-ring focus:outline-none"
      >
        <option value="">All Dialects</option>
        {DIALECT_OPTIONS.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>

      <label className="flex cursor-pointer items-center gap-1.5 text-[11px] text-foreground-muted">
        <input
          type="checkbox"
          checked={filters.flagsOnly}
          onChange={(e) =>
            onChange({ ...filters, flagsOnly: e.target.checked })
          }
          className="rounded border-border"
        />
        Flagged only
      </label>
    </div>
  );
}
