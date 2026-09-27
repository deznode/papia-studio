"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import type { FileNode, StorageAdapter } from "@/lib/storage/adapter";
import {
  classifySections,
  type Section,
  type SectionConfig,
} from "@/lib/project/section-classifier";
import { FileTreeSection } from "./FileTreeSection";

interface FileTreeProps {
  adapter: StorageAdapter;
  activeFilePath: string | null;
  onSelectFile: (path: string) => void;
  /** Wave 3 wires this from `papia.config.json`; defaults to convention sections. */
  sectionConfig?: SectionConfig[];
  /**
   * Optional sentinel; bumping it forces a re-fetch of `listFiles()` even
   * when `adapter` and `sectionConfig` are reference-stable. Used by
   * page-level rename / create / delete flows to keep the tree in sync
   * without waiting for the window-focus listener to fire.
   */
  refreshKey?: number;
}

type LoadState =
  | { kind: "loading" }
  | { kind: "ready"; sections: Section[] }
  | { kind: "error"; message: string };

export function FileTree({
  adapter,
  activeFilePath,
  onSelectFile,
  sectionConfig,
  refreshKey,
}: FileTreeProps) {
  const [state, setState] = useState<LoadState>({ kind: "loading" });
  const [refreshTick, setRefreshTick] = useState(0);

  const refresh = useCallback(() => {
    setRefreshTick((n) => n + 1);
  }, []);

  useEffect(() => {
    let cancelled = false;
    adapter
      .listFiles()
      .then((files: FileNode[]) => {
        if (cancelled) return;
        const sections = classifySections(files, sectionConfig);
        setState({ kind: "ready", sections });
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        const message = err instanceof Error ? err.message : String(err);
        setState({ kind: "error", message });
      });
    return () => {
      cancelled = true;
    };
  }, [adapter, sectionConfig, refreshTick, refreshKey]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const onFocus = () => refresh();
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, [refresh]);

  const empty = useMemo(
    () => state.kind === "ready" && state.sections.length === 0,
    [state]
  );

  return (
    <div className="no-scrollbar flex-1 overflow-y-auto py-2">
      {state.kind === "loading" && <FileTreeSkeleton />}
      {state.kind === "error" && (
        <FileTreeError message={state.message} onRetry={refresh} />
      )}
      {state.kind === "ready" && empty && <FileTreeEmpty />}
      {state.kind === "ready" &&
        state.sections.map((section) => (
          <FileTreeSection
            key={section.title}
            title={section.title}
            files={section.files}
            activeFilePath={activeFilePath}
            onSelectFile={onSelectFile}
          />
        ))}
    </div>
  );
}

function FileTreeSkeleton() {
  return (
    <div className="px-3" data-testid="file-tree-skeleton">
      {[0, 1, 2].map((i) => (
        <div
          key={i}
          className="mx-2 my-1 h-5 animate-pulse rounded bg-background-tertiary"
        />
      ))}
    </div>
  );
}

function FileTreeError({
  message,
  onRetry,
}: {
  message: string;
  onRetry: () => void;
}) {
  const t = useTranslations("sidebar");

  return (
    <div className="px-5 py-4 text-xs text-foreground-muted" role="alert">
      <p className="mb-2">{t("loadFilesFailed", { message })}</p>
      <button
        onClick={onRetry}
        className="rounded-md border border-border px-2 py-1 text-xs font-medium transition-colors hover:bg-background-tertiary"
      >
        {t("retry")}
      </button>
    </div>
  );
}

function FileTreeEmpty() {
  const t = useTranslations("sidebar");

  return (
    <p className="px-5 py-4 text-xs text-foreground-faint">
      {t("noMarkdownFiles")}
    </p>
  );
}
