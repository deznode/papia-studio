"use client";

import type { ReactNode } from "react";
import { useTranslations } from "next-intl";

interface ModalHeaderProps {
  eyebrow: string;
  title: string;
  /** Optional 30px leading icon block (hidden below `md:`). */
  icon?: ReactNode;
  onClose: () => void;
  /** Id wired to the parent dialog's `aria-labelledby`. */
  titleId: string;
}

/**
 * Shared modal header: eyebrow + title + close button.
 *
 * Extracted from `AddWordModal` and `CreateGlossaryPolicyModal` per
 * Spec 052 W1/T-01. Stateless — the eyebrow string and optional leading
 * icon are entirely caller-controlled. The leading icon block is hidden
 * below the `md:` breakpoint per FR-006 (mobile eyebrow drops the icon).
 */
export function ModalHeader({
  eyebrow,
  title,
  icon,
  onClose,
  titleId,
}: ModalHeaderProps) {
  const tUi = useTranslations("ui");
  return (
    <header className="flex shrink-0 items-start justify-between gap-3 border-b border-border px-[22px] py-[18px]">
      <div className="flex items-center gap-2.5">
        {icon ? (
          <span
            aria-hidden
            className="hidden h-[30px] w-[30px] place-items-center rounded-[7px] bg-primary-muted text-primary md:grid"
          >
            {icon}
          </span>
        ) : null}
        <div>
          <p className="text-[10.5px] font-bold tracking-[0.18em] text-foreground-muted uppercase">
            {eyebrow}
          </p>
          <h2
            id={titleId}
            className="mt-1 text-[18px] font-bold tracking-[-0.01em] text-foreground"
          >
            {title}
          </h2>
        </div>
      </div>
      <button
        type="button"
        onClick={onClose}
        aria-label={tUi("close")}
        className="grid h-11 w-11 place-items-center rounded-md border border-border text-foreground-muted hover:text-foreground md:h-7 md:w-7"
      >
        <svg className="h-3 w-3" viewBox="0 0 12 12" fill="none" aria-hidden>
          <path
            d="M3 3l6 6M9 3l-6 6"
            stroke="currentColor"
            strokeWidth={1.5}
            strokeLinecap="round"
          />
        </svg>
      </button>
    </header>
  );
}
