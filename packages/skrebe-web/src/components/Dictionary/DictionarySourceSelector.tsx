"use client";

import type { DictMeta } from "@papia/text-core";

interface DictionarySourceSelectorProps {
  providers: DictMeta[];
  activeProvider: string;
  onSelect: (id: string) => void;
}

export function DictionarySourceSelector({
  providers,
  activeProvider,
  onSelect,
}: DictionarySourceSelectorProps) {
  return (
    <div className="flex items-center gap-2">
      {providers.map((p) => (
        <button
          key={p.id}
          onClick={() => onSelect(p.id)}
          title={p.attribution}
          className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
            activeProvider === p.id
              ? "bg-primary text-primary-foreground"
              : "bg-background-secondary text-foreground-muted hover:bg-background-tertiary hover:text-foreground"
          }`}
        >
          <span className="font-bold">{p.name}</span>
          <span className="text-[11px] opacity-80">
            {p.entryCount.toLocaleString()}
          </span>
        </button>
      ))}
    </div>
  );
}
