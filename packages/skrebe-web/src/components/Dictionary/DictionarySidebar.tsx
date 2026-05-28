"use client";

import type { DictMeta, PartOfSpeech } from "@papia/text-core";
import {
  DATASET_DOT_TOKEN,
  SIDEBAR_FLAG_ROWS,
  SIDEBAR_LETTERS,
  SIDEBAR_POS_ROWS,
} from "@/lib/dictionary-constants";
import type {
  DictionaryFacets,
  DictionaryFilters,
  FlagFilter,
} from "@/hooks/useDictionaryEntries";

interface DictionarySidebarProps {
  providers: DictMeta[];
  activeProvider: string;
  onSelectProvider: (id: string) => void;
  filters: DictionaryFilters;
  setFilters: (filters: DictionaryFilters) => void;
  flagFilter: FlagFilter;
  setFlagFilter: (filter: FlagFilter) => void;
  facets: DictionaryFacets;
}

// Static class maps so Tailwind's JIT can discover them statically.
const DOT_BG: Record<string, string> = {
  primary: "bg-primary",
  accent: "bg-accent",
  success: "bg-success",
  warning: "bg-warning",
  destructive: "bg-destructive",
};

function Eyebrow({ children }: { children: React.ReactNode }) {
  return (
    <p className="mb-2 text-[10px] font-bold tracking-[0.18em] text-foreground-faint uppercase">
      {children}
    </p>
  );
}

interface NavRowProps {
  active: boolean;
  onClick: () => void;
  dotClass?: string;
  label: string;
  count?: number;
}

function NavRow({ active, onClick, dotClass, label, count }: NavRowProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex w-full items-center gap-2 rounded-[5px] px-2.5 py-1.5 text-left text-[13px] transition-colors ${
        active
          ? "bg-background font-semibold text-foreground shadow-[0_0_0_1px_var(--border-muted)]"
          : "font-medium text-foreground-muted hover:bg-background"
      }`}
    >
      {dotClass ? (
        <span
          className={`inline-block h-1.5 w-1.5 rounded-full ${dotClass}`}
          aria-hidden
        />
      ) : null}
      <span className="flex-1 truncate">{label}</span>
      {count !== undefined ? (
        <span className="font-mono text-[11px] text-foreground-faint">
          {count.toLocaleString()}
        </span>
      ) : null}
    </button>
  );
}

export function DictionarySidebar({
  providers,
  activeProvider,
  onSelectProvider,
  filters,
  setFilters,
  flagFilter,
  setFlagFilter,
  facets,
}: DictionarySidebarProps) {
  const togglePos = (value: PartOfSpeech) => {
    setFilters({ ...filters, pos: filters.pos === value ? "" : value });
  };

  const toggleLetter = (letter: string) => {
    const lower = letter.toLowerCase();
    setFilters({ ...filters, letter: filters.letter === lower ? "" : lower });
  };

  const toggleFlag = (key: keyof FlagFilter) => {
    setFlagFilter({ ...flagFilter, [key]: !flagFilter[key] });
  };

  return (
    <div className="flex h-full flex-col gap-[22px] px-[14px] py-[18px]">
      {/* Datasets */}
      <section>
        <Eyebrow>Datasets</Eyebrow>
        <div className="flex flex-col gap-0.5">
          {providers.map((p) => {
            const dot =
              DOT_BG[DATASET_DOT_TOKEN[p.id] ?? "primary"] ?? "bg-primary";
            return (
              <NavRow
                key={p.id}
                active={p.id === activeProvider}
                onClick={() => onSelectProvider(p.id)}
                dotClass={dot}
                label={p.name}
                count={p.entryCount}
              />
            );
          })}
        </div>
      </section>

      {/* Flags */}
      <section>
        <Eyebrow>Flags</Eyebrow>
        <div className="flex flex-col gap-0.5">
          {SIDEBAR_FLAG_ROWS.map(({ key, label, dotToken }) => {
            const checked = flagFilter[key];
            const dot = DOT_BG[dotToken] ?? "bg-warning";
            const count =
              key === "review"
                ? facets.flagCounts.needsReview
                : key === "ocr"
                  ? facets.flagCounts.ocrArtifact
                  : facets.flagCounts.nonAlupec;
            return (
              <label
                key={key}
                className={`flex cursor-pointer items-center gap-2 rounded-[5px] px-2.5 py-1.5 text-[13px] transition-colors ${
                  checked
                    ? "bg-background font-semibold text-foreground shadow-[0_0_0_1px_var(--border-muted)]"
                    : "font-medium text-foreground-muted hover:bg-background"
                }`}
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => toggleFlag(key)}
                  className="h-3.5 w-3.5 rounded-[3px] border-border-muted accent-primary"
                />
                <span
                  className={`inline-block h-1.5 w-1.5 rounded-full ${dot}`}
                  aria-hidden
                />
                <span className="flex-1 truncate">{label}</span>
                <span className="font-mono text-[11px] text-foreground-faint">
                  {count.toLocaleString()}
                </span>
              </label>
            );
          })}
        </div>
      </section>

      {/* Part of speech */}
      <section>
        <Eyebrow>Part of speech</Eyebrow>
        <div className="flex flex-col gap-0.5">
          {SIDEBAR_POS_ROWS.map(({ value, label }) => (
            <NavRow
              key={value}
              active={filters.pos === value}
              onClick={() => togglePos(value)}
              label={label}
              count={facets.posCounts[value] ?? 0}
            />
          ))}
        </div>
      </section>

      {/* Jump to letter */}
      <section>
        <Eyebrow>Jump to letter</Eyebrow>
        <div className="grid grid-cols-7 gap-1">
          {SIDEBAR_LETTERS.map((letter) => {
            const lower = letter.toLowerCase();
            const available = facets.letters.has(lower);
            const isActive = filters.letter === lower;
            return (
              <button
                key={letter}
                type="button"
                disabled={!available}
                aria-disabled={!available}
                onClick={() => toggleLetter(letter)}
                className={`aspect-square rounded-[4px] text-[11px] font-bold transition-colors ${
                  isActive
                    ? "bg-primary text-primary-foreground"
                    : available
                      ? "text-foreground-muted hover:bg-background"
                      : "pointer-events-none text-foreground-faint opacity-40"
                }`}
              >
                {letter}
              </button>
            );
          })}
        </div>
      </section>

      {/* Tip card */}
      <aside className="mt-auto rounded-md border border-border p-3 text-[11.5px] leading-snug text-foreground-muted">
        <p>
          Press <kbd className="font-mono">/</kbd> to search,{" "}
          <kbd className="font-mono">⌘S</kbd> to save, and{" "}
          <kbd className="font-mono">X</kbd> to multi-select.
        </p>
      </aside>
    </div>
  );
}
