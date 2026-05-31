"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

export interface MiniToggleProps {
  /** Controlled checked state. */
  checked: boolean;
  onChange: (next: boolean) => void;
  /** Tooltip + a11y label. Always required — there's no visible label. */
  title: string;
  disabled?: boolean;
  className?: string;
  id?: string;
}

/**
 * 26×15 pill switch used for per-collection translation-context toggles (FR-005).
 * Smaller than the global `Switch` (44×24) — fits inline next to a sidebar row.
 *
 * Rendered as `<button role="switch">` so we keep full control over visuals and
 * Space/Enter both activate via the native button semantics.
 */
export const MiniToggle = React.forwardRef<HTMLButtonElement, MiniToggleProps>(
  function MiniToggle(
    { checked, onChange, title, disabled = false, className, id },
    ref
  ) {
    return (
      <button
        ref={ref}
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={title}
        title={title}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={cn(
          "relative inline-flex h-[15px] w-[26px] shrink-0 cursor-pointer items-center rounded-full transition-colors duration-150",
          "focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background focus-visible:outline-none",
          "disabled:cursor-not-allowed disabled:opacity-50",
          checked
            ? "bg-primary"
            : "border border-border bg-background-tertiary",
          className
        )}
      >
        <span
          aria-hidden="true"
          className={cn(
            "pointer-events-none inline-block h-[11px] w-[11px] transform rounded-full bg-white shadow transition-transform duration-150",
            checked ? "translate-x-[13px]" : "translate-x-[2px]"
          )}
        />
      </button>
    );
  }
);
