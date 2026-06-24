"use client";

import type { ReactNode } from "react";
import {
  X,
  TriangleAlert,
  Sparkles,
  ListChecks,
  Bookmark,
  BookOpen,
  Database,
} from "lucide-react";
import {
  companionsOf,
  PANEL_LABELS,
  COMPANION_REASONS,
  type PanelKey,
} from "@/lib/editor/panel-companions";

const ICONS: Record<PanelKey, ReactNode> = {
  issues: <TriangleAlert className="h-[18px] w-[18px]" aria-hidden="true" />,
  proofread: <Sparkles className="h-[18px] w-[18px]" aria-hidden="true" />,
  reviewlog: <ListChecks className="h-[18px] w-[18px]" aria-hidden="true" />,
  glossary: <Bookmark className="h-[18px] w-[18px]" aria-hidden="true" />,
  wordlist: <BookOpen className="h-[18px] w-[18px]" aria-hidden="true" />,
  tm: <Database className="h-[18px] w-[18px]" aria-hidden="true" />,
  history: null,
};

interface OpenBesideChooserProps {
  primary: PanelKey;
  onPick: (companion: PanelKey) => void;
  onClose: () => void;
}

/**
 * Option C "Open beside" chooser (design handoff Feature C, step 3). Rendered
 * in the secondary slot when no companion is chosen yet. Offers only the
 * compatible companions of `primary` (one Action + one Reference rule).
 */
export function OpenBesideChooser({
  primary,
  onPick,
  onClose,
}: OpenBesideChooserProps) {
  const companions = companionsOf(primary);

  return (
    <div className="flex h-full w-full flex-col overflow-hidden bg-background">
      <div className="flex h-9 shrink-0 items-center justify-between border-b border-border px-4">
        <span className="text-[10px] font-bold tracking-[0.14em] text-foreground-faint uppercase">
          OPEN BESIDE
        </span>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          title="Close"
          className="rounded p-1 text-foreground-muted transition-colors hover:bg-background-secondary hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-3">
        <p className="mb-3 px-1 text-[12.5px] leading-relaxed text-foreground-muted">
          Pair{" "}
          <span className="font-semibold text-foreground">
            {PANEL_LABELS[primary]}
          </span>{" "}
          with a reference panel — only panels that work alongside it are
          offered.
        </p>
        <div className="flex flex-col gap-2">
          {companions.map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => onPick(key)}
              className="flex items-center gap-[11px] rounded-[10px] border border-border bg-card p-3 text-left transition-colors hover:border-[oklch(from_var(--primary)_l_c_h_/_0.4)] hover:bg-background-secondary focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            >
              <span className="flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-lg bg-[var(--primary-muted)] text-primary">
                {ICONS[key]}
              </span>
              <span className="flex min-w-0 flex-col">
                <span className="text-[14px] font-semibold text-foreground">
                  {PANEL_LABELS[key]}
                </span>
                <span className="text-[12.5px] text-foreground-muted">
                  {COMPANION_REASONS[key]}
                </span>
              </span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
