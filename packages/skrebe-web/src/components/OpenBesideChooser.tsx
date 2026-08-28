"use client";

import type { ReactNode } from "react";
import {
  TriangleAlert,
  Sparkles,
  ListChecks,
  Bookmark,
  BookOpen,
  Database,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { PanelCloseButton, PanelHeader } from "@/components/ui/PanelHeader";
import { companionsOf, type PanelKey } from "@/lib/editor/panel-companions";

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
  const t = useTranslations("panels");
  const companions = companionsOf(primary);

  return (
    <div className="flex h-full w-full flex-col overflow-hidden bg-background">
      <PanelHeader title={t("chooser.title")}>
        <PanelCloseButton onClick={onClose} label={t("close")} />
      </PanelHeader>

      <div className="flex-1 overflow-y-auto p-3">
        <p className="mb-3 px-1 text-[12.5px] leading-relaxed text-foreground-muted">
          {/* Rich text rather than a three-part concatenation: the emphasised
              panel name sits mid-sentence, and word order around it is not
              guaranteed to survive translation. */}
          {t.rich("chooser.intro", {
            panel: t(primary),
            name: (chunks) => (
              <span className="font-semibold text-foreground">{chunks}</span>
            ),
          })}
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
                  {t(key)}
                </span>
                <span className="text-[12.5px] text-foreground-muted">
                  {t(`reasons.${key}`)}
                </span>
              </span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
