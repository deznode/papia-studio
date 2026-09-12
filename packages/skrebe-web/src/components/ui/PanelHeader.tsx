"use client";

import type { ReactNode } from "react";
import { X } from "lucide-react";

/**
 * Shared dock chrome for the right-rail panels.
 *
 * Extracted from the six panels (Glossary, Issues, Review Log, Translation
 * Memory, Version History, Dictionary) plus the Proofread rail and the
 * Open-beside chooser, which each carried a verbatim copy. Following the
 * `ModalHeader` / `ModalFooter` precedent (spec 052 W1/T-01): one place that
 * says what a panel header *is*, so a density pass is one edit and not eight —
 * the last one left two rails a header-height short.
 */

interface PanelHeaderProps {
  /** Eyebrow label. Uppercased by CSS, so pass it in natural case. */
  title: string;
  /** Neutral count pill; omitted at 0. Ignored when `badge` is supplied. */
  count?: number;
  /** Accessible name for the count pill, when the bare number isn't enough. */
  countLabel?: string;
  /** Replaces the default count pill (Issues uses a severity-coloured one). */
  badge?: ReactNode;
  /** Action buttons, rendered right-aligned in source order. */
  children?: ReactNode;
}

export function PanelHeader({
  title,
  count,
  countLabel,
  badge,
  children,
}: PanelHeaderProps) {
  return (
    <div className="flex h-11 shrink-0 items-center justify-between border-b border-border px-4">
      <div className="flex items-center gap-2.5">
        <span className="text-[10.5px] font-bold tracking-wider text-foreground-faint uppercase">
          {title}
        </span>
        {badge ??
          (count !== undefined && count > 0 && (
            <span
              aria-label={countLabel}
              className="inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-foreground/15 px-1 text-[10px] font-bold text-foreground"
            >
              {count}
            </span>
          ))}
      </div>
      <div className="flex items-center gap-1">{children}</div>
    </div>
  );
}

interface PanelIconButtonProps {
  onClick: () => void;
  /** Used for both the tooltip and the accessible name. */
  label: string;
  children: ReactNode;
}

/** An icon action inside a `PanelHeader`. Sized to the h-11 header. */
export function PanelIconButton({
  onClick,
  label,
  children,
}: PanelIconButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={label}
      aria-label={label}
      className="rounded-md p-1.5 text-foreground-muted transition-colors hover:bg-background-secondary hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
    >
      {children}
    </button>
  );
}

/**
 * The collapse affordance every panel header ends with.
 *
 * `label` is **required**. It used to default to the English literal
 * "Collapse panel", which `PanelIconButton` puts on both `title` and
 * `aria-label` — so five of seven call sites silently shipped an English
 * tooltip and accessible name to every locale. A required prop turns that
 * into a compile error instead of a rendering defect.
 */
export function PanelCloseButton({
  onClick,
  label,
}: {
  onClick: () => void;
  label: string;
}) {
  return (
    <PanelIconButton onClick={onClick} label={label}>
      <X className="h-4 w-4" aria-hidden="true" />
    </PanelIconButton>
  );
}
