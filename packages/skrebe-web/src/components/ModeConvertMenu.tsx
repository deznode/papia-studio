"use client";

import { useState } from "react";
import type { BundleMode } from "@papia/text-core";
import { ConfirmDialog } from "./ui/ConfirmDialog";

interface ModeConvertMenuProps {
  currentMode: BundleMode;
  /**
   * Fires with the target mode once the user has confirmed the conversion
   * (or immediately if non-destructive). Caller mutates `bundle.mode` and
   * removes `bundle.source` for `bilingual → monolingual`.
   */
  onConvert: (target: BundleMode) => void;
  /** Close the surrounding dropdown — fired after no-op / commit / cancel. */
  onClose: () => void;
}

/**
 * Spec 2026-06-03 D2 — dropdown contents for the editor header mode chip.
 * Renders two radio menu items. Picking the current mode closes silently.
 * Picking the other mode either commits directly (mono→bilingual,
 * non-destructive) or opens a ConfirmDialog (bilingual→mono, drops
 * `bundle.source`).
 */
export function ModeConvertMenu({
  currentMode,
  onConvert,
  onClose,
}: ModeConvertMenuProps) {
  const [pendingDestructive, setPendingDestructive] = useState(false);

  const pick = (target: BundleMode) => {
    if (target === currentMode) {
      onClose();
      return;
    }
    if (target === "monolingual") {
      // Destructive: source pane content will be dropped. Confirm first.
      setPendingDestructive(true);
      return;
    }
    // mono → bilingual: just add empty source pane.
    onConvert("bilingual");
    onClose();
  };

  const itemClass =
    "flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-[12px] font-medium text-foreground transition-colors hover:bg-background-tertiary aria-checked:text-primary";

  return (
    <>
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
          Monolingual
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
          Bilingual
        </button>
      </div>

      {pendingDestructive && (
        <ConfirmDialog
          title="Convert to monolingual?"
          message="Source pane content will be permanently deleted. This cannot be undone."
          confirmLabel="Convert to monolingual"
          variant="destructive"
          onConfirm={() => {
            setPendingDestructive(false);
            onConvert("monolingual");
            onClose();
          }}
          onCancel={() => {
            setPendingDestructive(false);
          }}
        />
      )}
    </>
  );
}
