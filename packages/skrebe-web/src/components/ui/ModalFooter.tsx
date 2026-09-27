"use client";

import { useTranslations } from "next-intl";

interface ModalFooterProps {
  /** e.g. `"⌘ ⏎ to save"`. Hidden below `md:`. */
  kbdHint: string;
  primaryLabel: string;
  onCancel: () => void;
  /**
   * Optional fallback for environments where the footer is rendered outside
   * an enclosing `<form>`. When omitted, the submit button is `type="submit"`
   * and relies on the parent form's `onSubmit` — the canonical wire. Passing
   * `onSubmit` here switches the button to `type="button"` so the click is
   * the only path that fires the callback (no double-invocation).
   */
  onSubmit?: () => void;
  submitting?: boolean;
  disabled?: boolean;
}

/**
 * Shared modal footer: ⌘⏎ kbd hint + Cancel + Submit.
 *
 * Extracted from `AddWordModal:289-312` and `CreateGlossaryPolicyModal:507-530`
 * per Spec 052 W1/T-02. Stateless. Parent form owns the ⌘⏎ key wiring; this
 * component just renders the hint affordance.
 *
 * - `kbdHint` is hidden below `md:` per FR-006.
 * - Cancel + Submit buttons are ≥44px tall on mobile, shrink on `md:`.
 * - When `submitting` is true, the primary label swaps to `"<primaryLabel>…"`
 *   and the button stays disabled.
 */
export function ModalFooter({
  kbdHint,
  primaryLabel,
  onCancel,
  onSubmit,
  submitting = false,
  disabled = false,
}: ModalFooterProps) {
  const tCommon = useTranslations("common");
  const isDisabled = disabled || submitting;
  return (
    <footer className="flex shrink-0 items-center justify-between gap-3 border-t border-border bg-background-secondary px-[22px] py-3.5">
      <span className="hidden text-[11.5px] text-foreground-faint md:inline-flex">
        <kbd className="rounded border border-border bg-background-tertiary px-1 py-px font-mono text-[10px] text-foreground-muted">
          {kbdHint}
        </kbd>
      </span>
      <div className="flex flex-1 items-center justify-end gap-2">
        <button
          type="button"
          onClick={onCancel}
          className="min-h-11 rounded-md border border-border bg-transparent px-3 py-1.5 text-[12.5px] font-medium text-foreground-muted hover:text-foreground md:min-h-0"
        >
          {tCommon("cancel")}
        </button>
        <button
          type={onSubmit ? "button" : "submit"}
          onClick={onSubmit}
          disabled={isDisabled}
          className="min-h-11 rounded-md bg-primary px-3 py-1.5 text-[12.5px] font-semibold text-primary-foreground transition-colors hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-50 md:min-h-0"
        >
          {submitting ? `${primaryLabel}…` : primaryLabel}
        </button>
      </div>
    </footer>
  );
}
