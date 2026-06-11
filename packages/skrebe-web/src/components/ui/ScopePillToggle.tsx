"use client";

import type { ReactNode } from "react";

export interface ScopePillOption<T extends string> {
  value: T;
  label: string;
  icon: ReactNode;
}

interface ScopePillToggleProps<T extends string> {
  value: T;
  onChange: (next: T) => void;
  options: ScopePillOption<T>[];
  /** Optional ARIA group label. */
  ariaLabel?: string;
}

/**
 * Generic two-option pill toggle (icon + label per option).
 *
 * Extracted from `GlossaryEntryForm:124-172` per Spec 052 W1/T-05.
 * Used by `<GlossaryEntryModal>` for `global`/`bundle` and by
 * `ImportScopeDialog` for `all`/`selected` — kept domain-agnostic so it
 * can serve both call sites.
 */
export function ScopePillToggle<T extends string>({
  value,
  onChange,
  options,
  ariaLabel,
}: ScopePillToggleProps<T>) {
  return (
    <div
      role="group"
      aria-label={ariaLabel}
      className="flex h-8 w-full items-center rounded-lg bg-background-tertiary p-1"
    >
      {options.map((opt) => {
        const active = value === opt.value;
        return (
          <button
            key={opt.value}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(opt.value)}
            className={`flex h-full grow items-center justify-center gap-1.5 rounded-md px-2 text-[11px] font-semibold transition-all ${
              active
                ? "bg-background text-primary shadow-sm"
                : "text-foreground-muted hover:text-foreground"
            }`}
          >
            <span
              aria-hidden
              className="inline-flex h-3.5 w-3.5 items-center justify-center"
            >
              {opt.icon}
            </span>
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}
