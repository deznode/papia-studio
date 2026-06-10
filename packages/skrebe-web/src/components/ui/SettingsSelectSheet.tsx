"use client";

import { useEffect, useId, type ReactNode } from "react";
import { Check } from "lucide-react";
import { useBodyScrollLock } from "@/hooks/useBodyScrollLock";
import { cn } from "@/lib/utils";

export interface SelectSheetOption {
  value: string;
  label: string;
}

interface SettingsSelectSheetProps {
  open: boolean;
  title: string;
  options: readonly SelectSheetOption[];
  value: string;
  onSelect: (value: string) => void;
  onClose: () => void;
}

/**
 * Bottom-sheet option picker for mobile Selects (handoff "Bottom-sheet picker").
 * Scrim (tap to dismiss) + bottom-anchored sheet with a grab handle, uppercase
 * title, scrollable option list (selected = primary + trailing check), and a
 * full-width Cancel button. Selecting an option applies it and closes.
 */
export function SettingsSelectSheet({
  open,
  title,
  options,
  value,
  onSelect,
  onClose,
}: SettingsSelectSheetProps): ReactNode {
  const titleId = useId();
  useBodyScrollLock(open);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50">
      <div
        className="absolute inset-0 bg-[oklch(0_0_0/0.45)]"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="absolute right-0 bottom-0 left-0 flex max-h-[78%] flex-col rounded-t-[22px] bg-background shadow-[0_-8px_30px_oklch(0_0_0/0.18)]"
      >
        <div className="flex justify-center py-3">
          <div className="h-[5px] w-10 rounded-full bg-foreground-faint/40" />
        </div>
        <p
          id={titleId}
          className="px-5 pb-2 text-[11px] font-bold tracking-[0.2em] text-foreground-faint uppercase"
        >
          {title}
        </p>
        <ul role="listbox" className="flex-1 overflow-y-auto px-2 pb-2">
          {options.map((opt) => {
            const selected = opt.value === value;
            return (
              <li key={opt.value} role="presentation">
                <button
                  type="button"
                  role="option"
                  aria-selected={selected}
                  onClick={() => {
                    onSelect(opt.value);
                    onClose();
                  }}
                  className={cn(
                    "flex w-full items-center justify-between rounded-lg px-3 py-3 text-left text-base",
                    selected ? "font-semibold text-primary" : "text-foreground"
                  )}
                >
                  <span>{opt.label}</span>
                  {selected && (
                    <Check className="h-[19px] w-[19px] text-primary" />
                  )}
                </button>
              </li>
            );
          })}
        </ul>
        <div className="p-3">
          <button
            type="button"
            onClick={onClose}
            className="w-full rounded-xl bg-background-tertiary py-3 text-base font-semibold text-foreground"
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}
