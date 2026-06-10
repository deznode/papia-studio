"use client";

import { useState, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import { useIsMobile } from "@/hooks/useIsMobile";
import {
  SettingsSelectSheet,
  type SelectSheetOption,
} from "./SettingsSelectSheet";
import { cn } from "@/lib/utils";

interface ResponsiveSelectProps {
  value: string;
  options: readonly SelectSheetOption[];
  onChange: (value: string) => void;
  ariaLabel: string;
  /** Uppercase title shown on the mobile picker sheet. */
  sheetTitle?: string;
  disabled?: boolean;
  id?: string;
}

/**
 * Settings Select (handoff "Select" spec). Desktop: a real <select> (keyboard +
 * AT parity) styled with a border + chevron. Mobile: a button that opens the
 * `SettingsSelectSheet` picker. Disabled state dims to `--foreground-faint`.
 */
export function ResponsiveSelect({
  value,
  options,
  onChange,
  ariaLabel,
  sheetTitle,
  disabled = false,
  id,
}: ResponsiveSelectProps): ReactNode {
  // Match the settings shell's mobile breakpoint (SettingsPage uses 960) so the
  // drill-in shell always pairs with the bottom-sheet picker, never the desktop
  // native <select>, in the 768–959px band.
  const isMobile = useIsMobile(960);
  const [sheetOpen, setSheetOpen] = useState(false);
  const current = options.find((o) => o.value === value);

  if (!isMobile) {
    return (
      <div className="relative inline-flex items-center">
        <select
          id={id}
          value={value}
          disabled={disabled}
          aria-label={ariaLabel}
          onChange={(e) => onChange(e.target.value)}
          className={cn(
            "h-9 min-w-[158px] appearance-none rounded-lg border border-border bg-background pr-9 pl-3 text-sm focus:ring-2 focus:ring-ring focus:outline-none",
            disabled && "cursor-not-allowed text-foreground-faint opacity-60"
          )}
        >
          {options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
        <ChevronDown className="pointer-events-none absolute right-3 h-4 w-4 text-foreground-faint" />
      </div>
    );
  }

  return (
    <>
      <button
        type="button"
        id={id}
        disabled={disabled}
        aria-label={ariaLabel}
        onClick={() => setSheetOpen(true)}
        className={cn(
          "flex w-full items-center justify-between rounded-lg border border-border bg-background px-3 py-2 text-sm focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
          disabled && "cursor-not-allowed text-foreground-faint opacity-60"
        )}
      >
        <span>{current?.label ?? ""}</span>
        <ChevronDown className="h-4 w-4 text-foreground-faint" />
      </button>
      <SettingsSelectSheet
        open={sheetOpen}
        title={sheetTitle ?? ariaLabel}
        options={options}
        value={value}
        onSelect={onChange}
        onClose={() => setSheetOpen(false)}
      />
    </>
  );
}
