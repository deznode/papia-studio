"use client";

import type { CorrectionFlag } from "@/lib/storage/db";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { FLAG_DOT_TOKEN } from "@/lib/dictionary-constants";

/**
 * Flag-picker bottom sheet — mobile parity with the desktop `EntryDetail`
 * flag chips. Each row toggles a single `CorrectionFlag`; selection persists
 * immediately via `onToggle` (the parent writes a `WordCorrection`), so there
 * is no explicit Save button — closing the sheet just dismisses it.
 *
 * Mirrors the desktop `FLAG_ORDER` set (OCR artifact · Non-ALUPEC · Needs
 * review); `migrated-from-userwords` is internal and intentionally absent.
 */
const FLAG_ROWS: ReadonlyArray<{ value: CorrectionFlag; label: string }> = [
  { value: "ocr-artifact", label: "OCR artifact" },
  { value: "non-alupec", label: "Non-ALUPEC" },
  { value: "needs-review", label: "Needs review" },
];

const DOT_BG: Record<string, string> = {
  primary: "bg-[var(--primary)]",
  accent: "bg-[var(--accent)]",
  success: "bg-[var(--success)]",
  warning: "bg-[var(--warning)]",
  destructive: "bg-[var(--destructive)]",
};

export interface MobileFlagSheetProps {
  open: boolean;
  onClose: () => void;
  /** Headword shown in the sheet title for context. */
  headword: string;
  /** Currently-set flags (from the live `WordCorrection`). */
  selectedFlags: CorrectionFlag[];
  /** Toggle a single flag — the parent persists and the live query re-emits. */
  onToggle: (flag: CorrectionFlag) => void;
}

export function MobileFlagSheet({
  open,
  onClose,
  headword,
  selectedFlags,
  onToggle,
}: MobileFlagSheetProps) {
  const selected = new Set(selectedFlags);

  return (
    <BottomSheet open={open} onClose={onClose} title={`Flag “${headword}”`}>
      <div className="px-4 pt-1 pb-6">
        <p className="px-1 pb-3 text-[13px] text-[#6E6E73]">
          Mark this entry for review. Flags appear in the dictionary filters.
        </p>
        <ul className="overflow-hidden rounded-[12px] border border-[#E5E5EA] bg-white">
          {FLAG_ROWS.map(({ value, label }) => {
            const checked = selected.has(value);
            const dot =
              DOT_BG[FLAG_DOT_TOKEN[value] ?? "warning"] ??
              "bg-[var(--warning)]";
            return (
              <li
                key={value}
                className="border-b border-[#E5E5EA] last:border-b-0"
              >
                <button
                  type="button"
                  role="checkbox"
                  aria-checked={checked}
                  onClick={() => onToggle(value)}
                  className="flex h-[52px] w-full items-center gap-3 px-4 text-left"
                >
                  <span
                    className={`inline-block h-2 w-2 shrink-0 rounded-full ${dot}`}
                    aria-hidden="true"
                  />
                  <span className="flex-1 text-[15px] text-[#1C1C1E]">
                    {label}
                  </span>
                  {checked ? (
                    <svg
                      className="h-5 w-5 text-[var(--primary)]"
                      viewBox="0 0 20 20"
                      fill="currentColor"
                      aria-hidden="true"
                    >
                      <path
                        fillRule="evenodd"
                        d="M16.7 5.3a1 1 0 0 1 0 1.4l-7.5 7.5a1 1 0 0 1-1.4 0l-3.5-3.5a1 1 0 1 1 1.4-1.4l2.8 2.79 6.8-6.79a1 1 0 0 1 1.4 0Z"
                        clipRule="evenodd"
                      />
                    </svg>
                  ) : (
                    <span className="h-5 w-5 rounded-full border border-[#C7C7CC]" />
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </BottomSheet>
  );
}
