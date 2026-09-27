"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import {
  PAPIA_GLOSSARY_VERSION,
  PAPIA_TM_VERSION,
  type ProjectGlossary,
  type ProjectTM,
} from "@papia/text-core";
import {
  PROJECT_GLOSSARY_FILENAME,
  PROJECT_TM_FILENAME,
} from "@/lib/storage/project-config";
import type { StorageAdapter } from "@/lib/storage/adapter";

interface ProjectPanelProps {
  adapter: Pick<StorageAdapter, "writeFile">;
  glossary: ProjectGlossary | null;
  tm: ProjectTM | null;
  /**
   * Trigger a re-read of project-config files after a starter file is written.
   * Wired to `useProjectConfig().reload` at the page level.
   */
  onReload: () => Promise<void>;
  /** Optional: open the in-app glossary browser dialog. */
  onOpenGlossary?: () => void;
  /** Optional: open the in-app TM browser dialog. */
  onOpenTM?: () => void;
}

const STARTER_GLOSSARY: ProjectGlossary = {
  version: PAPIA_GLOSSARY_VERSION,
  entries: [],
};

const STARTER_TM: ProjectTM = {
  version: PAPIA_TM_VERSION,
  entries: [],
};

function entryCount(count: number): string {
  return `${count} ${count === 1 ? "entry" : "entries"}`;
}

export function ProjectPanel({
  adapter,
  glossary,
  tm,
  onReload,
  onOpenGlossary,
  onOpenTM,
}: ProjectPanelProps) {
  const t = useTranslations("sidebar");
  const tNav = useTranslations("appNav");
  const [busy, setBusy] = useState<"glossary" | "tm" | null>(null);

  const handleAddGlossary = async () => {
    if (busy) return;
    setBusy("glossary");
    try {
      await adapter.writeFile(
        PROJECT_GLOSSARY_FILENAME,
        `${JSON.stringify(STARTER_GLOSSARY, null, 2)}\n`
      );
      await onReload();
    } finally {
      setBusy(null);
    }
  };

  const handleAddTM = async () => {
    if (busy) return;
    setBusy("tm");
    try {
      await adapter.writeFile(
        PROJECT_TM_FILENAME,
        `${JSON.stringify(STARTER_TM, null, 2)}\n`
      );
      await onReload();
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="border-t border-border px-3 py-3">
      <h3 className="mb-2 px-2 text-[10px] font-bold tracking-[0.15em] text-foreground-faint uppercase">
        {t("project")}
      </h3>

      {/* Glossary row */}
      {glossary === null ? (
        <button
          type="button"
          aria-label={t("addGlossary")}
          disabled={busy !== null}
          onClick={handleAddGlossary}
          className="flex w-full items-center gap-2.5 rounded-md px-2 py-1.5 text-xs font-medium text-foreground-muted hover:bg-background-tertiary hover:text-foreground disabled:cursor-not-allowed disabled:opacity-50"
        >
          <span aria-hidden="true" className="text-foreground-faint">
            +
          </span>
          <span>{t("addGlossary")}</span>
        </button>
      ) : (
        <button
          type="button"
          aria-label={t("openGlossary")}
          onClick={onOpenGlossary}
          disabled={!onOpenGlossary}
          className="flex w-full items-center justify-between rounded-md px-2 py-1.5 text-xs font-medium text-foreground-muted hover:bg-background-tertiary hover:text-foreground disabled:cursor-default"
        >
          <span>{tNav("glossary")}</span>
          <span className="text-foreground-faint">
            {entryCount(glossary.entries.length)}
          </span>
        </button>
      )}

      {/* TM row */}
      {tm === null ? (
        <button
          type="button"
          aria-label={t("addTm")}
          disabled={busy !== null}
          onClick={handleAddTM}
          className="flex w-full items-center gap-2.5 rounded-md px-2 py-1.5 text-xs font-medium text-foreground-muted hover:bg-background-tertiary hover:text-foreground disabled:cursor-not-allowed disabled:opacity-50"
        >
          <span aria-hidden="true" className="text-foreground-faint">
            +
          </span>
          <span>{t("addTm")}</span>
        </button>
      ) : (
        <button
          type="button"
          aria-label={t("openTm")}
          onClick={onOpenTM}
          disabled={!onOpenTM}
          className="flex w-full items-center justify-between rounded-md px-2 py-1.5 text-xs font-medium text-foreground-muted hover:bg-background-tertiary hover:text-foreground disabled:cursor-default"
        >
          <span>{t("tm")}</span>
          <span className="text-foreground-faint">
            {entryCount(tm.entries.length)}
          </span>
        </button>
      )}
    </div>
  );
}
