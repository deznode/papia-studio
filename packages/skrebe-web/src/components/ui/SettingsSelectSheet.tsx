"use client";

import {
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from "react";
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
 *
 * Accessibility: a proper `listbox`/`option` pair (the role lives on the `<li>`,
 * not on a nested button, to avoid a role conflict). On open, focus moves to the
 * selected option; Arrow/Home/End roves focus, Enter/Space selects, Escape and a
 * lightweight Tab trap keep focus inside the sheet.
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
  const dialogRef = useRef<HTMLDivElement>(null);
  const optionRefs = useRef<(HTMLLIElement | null)[]>([]);
  const selectedIndex = Math.max(
    0,
    options.findIndex((o) => o.value === value)
  );
  const [activeIndex, setActiveIndex] = useState(selectedIndex);
  const [prevOpen, setPrevOpen] = useState(open);
  useBodyScrollLock(open);

  // Reset the active option to the current selection each time the sheet opens
  // (adjust-during-render, not an effect — avoids a cascading re-render).
  if (open !== prevOpen) {
    setPrevOpen(open);
    if (open) setActiveIndex(selectedIndex);
  }

  // Move focus onto the selected option when the sheet opens.
  useEffect(() => {
    if (open) optionRefs.current[selectedIndex]?.focus();
  }, [open, selectedIndex]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: globalThis.KeyboardEvent): void => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  const focusOption = (index: number): void => {
    const clamped = Math.max(0, Math.min(index, options.length - 1));
    setActiveIndex(clamped);
    optionRefs.current[clamped]?.focus();
  };

  const onListKeyDown = (e: KeyboardEvent<HTMLUListElement>): void => {
    switch (e.key) {
      case "ArrowDown":
        e.preventDefault();
        focusOption(activeIndex + 1);
        break;
      case "ArrowUp":
        e.preventDefault();
        focusOption(activeIndex - 1);
        break;
      case "Home":
        e.preventDefault();
        focusOption(0);
        break;
      case "End":
        e.preventDefault();
        focusOption(options.length - 1);
        break;
      case "Enter":
      case " ": {
        e.preventDefault();
        const opt = options[activeIndex];
        if (opt) {
          onSelect(opt.value);
          onClose();
        }
        break;
      }
    }
  };

  // Minimal focus trap: keep Tab within the sheet's focusable stops.
  const onDialogKeyDown = (e: KeyboardEvent<HTMLDivElement>): void => {
    if (e.key !== "Tab" || !dialogRef.current) return;
    const focusable = dialogRef.current.querySelectorAll<HTMLElement>(
      '[tabindex="0"], button:not([disabled])'
    );
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (!first || !last) return;
    const activeEl = document.activeElement;
    if (e.shiftKey && activeEl === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && activeEl === last) {
      e.preventDefault();
      first.focus();
    }
  };

  return (
    <div className="fixed inset-0 z-50">
      <div
        className="absolute inset-0 bg-[oklch(0_0_0/0.45)]"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onKeyDown={onDialogKeyDown}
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
        <ul
          role="listbox"
          aria-labelledby={titleId}
          onKeyDown={onListKeyDown}
          className="flex-1 overflow-y-auto px-2 pb-2"
        >
          {options.map((opt, i) => {
            const selected = opt.value === value;
            return (
              <li
                key={opt.value}
                ref={(el) => {
                  optionRefs.current[i] = el;
                }}
                role="option"
                aria-selected={selected}
                tabIndex={i === activeIndex ? 0 : -1}
                onClick={() => {
                  onSelect(opt.value);
                  onClose();
                }}
                className={cn(
                  "flex w-full cursor-pointer items-center justify-between rounded-lg px-3 py-3 text-left text-base focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none focus-visible:ring-inset",
                  selected ? "font-semibold text-primary" : "text-foreground"
                )}
              >
                <span>{opt.label}</span>
                {selected && (
                  <Check className="h-[19px] w-[19px] text-primary" />
                )}
              </li>
            );
          })}
        </ul>
        <div className="p-3">
          <button
            type="button"
            onClick={onClose}
            className="w-full rounded-xl bg-background-tertiary py-3 text-base font-semibold text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background focus-visible:outline-none"
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}
