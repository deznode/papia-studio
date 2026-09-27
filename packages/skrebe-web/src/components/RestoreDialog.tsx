"use client";

import { useId } from "react";
import { useTranslations } from "next-intl";
import { useLocaleFormat } from "@/hooks/useLocaleFormat";
import type { Version } from "@papia/text-core";
import { Modal } from "@/components/ui/Modal";

interface RestoreDialogProps {
  version: Version;
  onConfirm: () => void;
  onCancel: () => void;
}

/**
 * RestoreDialog - Lightweight confirmation overlay for version restore,
 * built on the shared <Modal> shell.
 */
export function RestoreDialog({
  version,
  onConfirm,
  onCancel,
}: RestoreDialogProps) {
  const titleId = useId();
  const t = useTranslations("restoreDialog");
  const tCommon = useTranslations("common");
  const tVersion = useTranslations("versionHistory");
  const { dateTime } = useLocaleFormat();

  const label = version.message ?? tVersion("autoSave");
  // `toLocaleString()` passes the bare `kea` tag to Intl, which Chromium
  // resolves to en-US; `useLocaleFormat` maps it through INTL_LOCALES.
  const timestamp = dateTime(version.timestamp);

  return (
    <Modal
      open
      onClose={onCancel}
      labelledBy={titleId}
      className="w-96 max-w-[90vw] rounded-lg border border-border bg-background p-6 shadow-xl"
    >
      <h3 id={titleId} className="text-sm font-bold text-foreground">
        {t("title")}
      </h3>

      <div className="mt-3 space-y-2">
        <div className="flex items-center gap-2">
          <div className="size-2 rounded-full bg-primary" />
          <span className="text-[13px] font-medium text-foreground">
            {label}
          </span>
        </div>
        <p className="text-[11px] text-foreground-muted">{timestamp}</p>
      </div>

      <p className="mt-4 text-[12px] leading-relaxed text-foreground-muted">
        {t("body")}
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
          className="rounded-md bg-primary px-4 py-1.5 text-[11px] font-bold text-primary-foreground shadow-sm transition-all hover:bg-primary-hover"
        >
          {t("restore")}
        </button>
      </div>
    </Modal>
  );
}
