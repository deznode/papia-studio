"use client";

import { useTranslations } from "next-intl";
import {
  useCallback,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
} from "react";

interface ChipInputProps {
  value: string[];
  onChange: (next: string[]) => void;
  /** Shown when value is empty. */
  placeholder?: string;
  /** Shown when value already has chips. */
  draftPlaceholder?: string;
  /** Optional id wired to a parent `<label htmlFor>`. */
  inputId?: string;
  /** Optional ARIA flag for required fields. */
  ariaRequired?: boolean;
  /** Autofocus the input on mount. */
  autoFocus?: boolean;
}

/**
 * Generic chip input — Enter/comma commit, Backspace pop, blur commit, ✕ remove.
 *
 * Extracted from `CreateGlossaryPolicyModal:351-402` per Spec 052 W1/T-03.
 * Generic over string chips; the dictionary/glossary domain stays at the
 * call site. Commits are trimmed; duplicates are silently rejected.
 */
export function ChipInput({
  value,
  onChange,
  placeholder,
  draftPlaceholder,
  inputId,
  ariaRequired,
  autoFocus,
}: ChipInputProps) {
  const tUi = useTranslations("ui");
  const [draft, setDraft] = useState("");

  const commitChip = useCallback(() => {
    const next = draft.trim();
    if (next === "") return;
    if (value.includes(next)) {
      setDraft("");
      return;
    }
    onChange([...value, next]);
    setDraft("");
  }, [draft, value, onChange]);

  const removeChip = useCallback(
    (chip: string) => {
      onChange(value.filter((c) => c !== chip));
    },
    [value, onChange]
  );

  const handleKeyDown = useCallback(
    (event: ReactKeyboardEvent<HTMLInputElement>) => {
      if (event.key === "Enter" || event.key === ",") {
        event.preventDefault();
        commitChip();
        return;
      }
      if (event.key === "Backspace" && draft === "" && value.length > 0) {
        event.preventDefault();
        onChange(value.slice(0, -1));
      }
    },
    [draft, value, commitChip, onChange]
  );

  return (
    <div className="flex flex-wrap items-center gap-1.5 rounded-[5px] border border-border bg-background px-2 py-1.5">
      {value.map((chip) => (
        <span
          key={chip}
          className="inline-flex items-center gap-1.5 rounded-[4px] bg-primary-muted py-0.5 pr-1.5 pl-2.5 font-mono text-[13px] font-semibold text-primary"
        >
          {chip}
          <button
            type="button"
            onClick={() => removeChip(chip)}
            aria-label={tUi("removeItem", { item: chip })}
            className="inline-flex h-3.5 w-3.5 items-center justify-center rounded-[2px] opacity-70 hover:opacity-100"
          >
            <svg
              className="h-2.5 w-2.5"
              viewBox="0 0 12 12"
              fill="none"
              aria-hidden
            >
              <path
                d="M3 3l6 6M9 3l-6 6"
                stroke="currentColor"
                strokeWidth={1.5}
                strokeLinecap="round"
              />
            </svg>
          </button>
        </span>
      ))}
      <input
        id={inputId}
        type="text"
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onKeyDown={handleKeyDown}
        onBlur={commitChip}
        placeholder={
          value.length === 0
            ? (placeholder ?? tUi("addPlaceholder"))
            : (draftPlaceholder ?? tUi("addAnotherPlaceholder"))
        }
        aria-required={ariaRequired}
        autoFocus={autoFocus}
        className="order-last min-w-[80px] flex-1 border-0 bg-transparent font-mono text-[13px] text-foreground outline-none md:order-none"
      />
    </div>
  );
}
