"use client";

import { useId } from "react";
import { useTranslations } from "next-intl";
import { Modal } from "./Modal";

interface ConfirmDialogProps {
  title: string;
  message: string;
  confirmLabel?: string;
  variant?: "default" | "destructive";
  onConfirm: () => void;
  onCancel: () => void;
}

/**
 * ConfirmDialog - Generic confirmation overlay built on the <Modal> shell.
 * Fixed overlay with backdrop blur, centered card, cancel/confirm buttons.
 */
export function ConfirmDialog({
  title,
  message,
  confirmLabel,
  variant = "default",
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const tCommon = useTranslations("common");
  const tUi = useTranslations("ui");
  const titleId = useId();

  const confirmClasses =
    variant === "destructive"
      ? "bg-destructive text-destructive-foreground hover:opacity-90"
      : "bg-primary text-primary-foreground hover:bg-primary-hover";

  return (
    <Modal
      open
      onClose={onCancel}
      labelledBy={titleId}
      className="w-96 max-w-[90vw] rounded-lg border border-border bg-background p-6 shadow-xl"
    >
      <h3 id={titleId} className="text-sm font-bold text-foreground">
        {title}
      </h3>

      <p className="mt-3 text-[12px] leading-relaxed text-foreground-muted">
        {message}
      </p>

      <div className="mt-5 flex items-center justify-end gap-2">
        <button
          onClick={onCancel}
          className="rounded-md border border-border px-3 py-1.5 text-[11px] font-bold text-foreground-muted transition-all hover:bg-background-tertiary hover:text-foreground"
        >
          {tCommon("cancel")}
        </button>
        <button
          onClick={onConfirm}
          className={`rounded-md px-4 py-1.5 text-[11px] font-bold shadow-sm transition-all ${confirmClasses}`}
        >
          {confirmLabel ?? tUi("confirm")}
        </button>
      </div>
    </Modal>
  );
}
