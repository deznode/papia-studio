"use client";

import type { BundleMode } from "@papia/text-core";
import { useTranslations } from "next-intl";

interface ModeConvertMenuProps {
  currentMode: BundleMode;
  /**
   * Fires with the target mode immediately when the user picks a different
   * mode. The destructive bilingual→monolingual confirmation is owned by
   * the page-level `handleConvertMode` (see `editor/[id]/page.tsx`) so the
   * gate applies uniformly to both the desktop chip dropdown and the
   * mobile OverflowMenu (spec 050 mobile-parity follow-up, 2026-06-03).
   * Picking the current mode is a silent no-op (just `onClose`).
   */
  onConvert: (target: BundleMode) => void;
  /** Close the surrounding dropdown — fired after no-op / pick. */
  onClose: () => void;
}

/**
 * Spec 2026-06-03 D2 — dropdown contents for the editor header mode chip.
 * Renders two radio menu items. Picking the current mode closes silently;
 * picking the other mode delegates to `onConvert` and closes the dropdown.
 *
 * Note: as of the 2026-06-03 mobile-parity follow-up, this component does
 * NOT own the destructive `ConfirmDialog` anymore — the gate was lifted
 * into `handleConvertMode` in `editor/[id]/page.tsx` so the mobile
 * OverflowMenu's Convert action (which does not mount this menu) goes
 * through the same confirmation flow. See ADR cross-link in spec 050
 * mobile-audit.md §M4.
 */
export function ModeConvertMenu({
  currentMode,
  onConvert,
  onClose,
}: ModeConvertMenuProps) {
  const t = useTranslations("modeConvert");
  const pick = (target: BundleMode) => {
    if (target === currentMode) {
      onClose();
      return;
    }
    onConvert(target);
    onClose();
  };

  const itemClass =
    "flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-[12px] font-medium text-foreground transition-colors hover:bg-background-tertiary aria-checked:text-primary";

  return (
    <div role="menu" className="flex flex-col gap-0.5 p-1">
      <button
        type="button"
        role="menuitemradio"
        aria-checked={currentMode === "monolingual"}
        onClick={() => pick("monolingual")}
        className={itemClass}
      >
        <span className="w-4 text-[10px]">
          {currentMode === "monolingual" ? "✓" : ""}
        </span>
        {t("monolingual")}
      </button>
      <button
        type="button"
        role="menuitemradio"
        aria-checked={currentMode === "bilingual"}
        onClick={() => pick("bilingual")}
        className={itemClass}
      >
        <span className="w-4 text-[10px]">
          {currentMode === "bilingual" ? "✓" : ""}
        </span>
        {t("bilingual")}
      </button>
    </div>
  );
}
