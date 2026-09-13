"use client";

import { useTranslations } from "next-intl";
import { useCallback, useState } from "react";
import type { GlossaryEntry, GlossaryPolicy } from "@papia/text-core";
import type {
  EffectiveGlossaryEntry,
  EntryOrigin,
} from "@/hooks/useEffectiveGlossary";
import { Plus } from "lucide-react";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import {
  PanelCloseButton,
  PanelHeader,
  PanelIconButton,
} from "@/components/ui/PanelHeader";
import { PanelFooter } from "@/components/ui/PanelFooter";
import { PanelSplitButton } from "@/components/PanelSplitButton";
import { useLocaleFormat } from "@/hooks/useLocaleFormat";

interface GlossaryPanelProps {
  glossary: (GlossaryEntry | EffectiveGlossaryEntry)[];
  isExpanded: boolean;
  onToggleExpanded: () => void;
  onAdd: () => void;
  onEdit: (entry: GlossaryEntry) => void;
  onDelete: (entryId: string) => void;
  onImport: () => void;
  onExport: () => void;
  isImporting?: boolean;
  /** When true, hides panel chrome (header) for use inside a BottomSheet */
  embedded?: boolean;
  /** Option C: show the split affordance in the header (left of Add/close). */
  canSplit?: boolean;
  /** Option C: a secondary (panel or chooser) is currently open → active state. */
  isSplitOpen?: boolean;
  /** Option C: toggle the secondary slot (open chooser / close secondary). */
  onToggleSplit?: () => void;
}

/** Chip colours only — the label resolves from `glossaryPolicy.<policy>`. */
const POLICY_STYLES: Record<GlossaryPolicy, { bg: string; text: string }> = {
  must: { bg: "bg-destructive/10", text: "text-destructive" },
  should: { bg: "bg-warning/10", text: "text-warning" },
  avoid: { bg: "bg-foreground-faint/10", text: "text-foreground-muted" },
  prefer: { bg: "bg-primary/10", text: "text-primary" },
};

export function GlossaryPanel({
  glossary,
  isExpanded,
  onToggleExpanded,
  onAdd,
  onEdit,
  onDelete,
  onImport,
  onExport,
  isImporting = false,
  embedded = false,
  canSplit,
  isSplitOpen,
  onToggleSplit,
}: GlossaryPanelProps) {
  const tPanels = useTranslations("panels");
  const t = useTranslations("glossaryPanel");
  const tCommon = useTranslations("common");
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [presetOverridePrompt, setPresetOverridePrompt] = useState<{
    entry: GlossaryEntry;
    presetName: string;
  } | null>(null);

  const Wrapper = embedded ? "div" : "aside";

  const handleRowEdit = useCallback(
    (entry: GlossaryEntry | EffectiveGlossaryEntry) => {
      if (
        "_origin" in entry &&
        entry._origin.kind === "preset" &&
        // If a bundle override with this id already exists, skip the prompt
        !glossary.some(
          (e) =>
            e.id === entry.id && "_origin" in e && e._origin.kind === "bundle"
        )
      ) {
        setPresetOverridePrompt({
          entry,
          presetName: entry._origin.presetName,
        });
        return;
      }
      onEdit(entry);
    },
    [glossary, onEdit]
  );

  return (
    <Wrapper
      className={
        embedded
          ? "flex flex-1 flex-col overflow-hidden bg-background"
          : `flex shrink-0 flex-col overflow-hidden border-l border-border bg-background ${
              isExpanded ? "w-full flex-1" : "hidden"
            }`
      }
    >
      {/* Header — hidden when embedded (BottomSheet provides title + actions) */}
      {!embedded && (
        <PanelHeader title={tPanels("glossary")} count={glossary.length}>
          {canSplit && onToggleSplit && (
            <PanelSplitButton
              isActive={!!isSplitOpen}
              onClick={onToggleSplit}
            />
          )}
          <PanelIconButton onClick={onAdd} label={t("addEntry")}>
            <Plus className="h-4 w-4" aria-hidden="true" />
          </PanelIconButton>
          <PanelCloseButton
            onClick={onToggleExpanded}
            label={tPanels("collapse", { panel: tPanels("glossary") })}
          />
        </PanelHeader>
      )}

      {/* Entry list or empty state */}
      <div className="flex-1 overflow-y-auto">
        {glossary.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center px-6 py-12 text-center">
            <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-background-tertiary">
              <svg
                className="h-5 w-5 text-foreground-muted"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253"
                />
              </svg>
            </div>
            <p className="text-sm font-medium text-foreground-muted">
              {t("emptyTitle")}
            </p>
            <p className="mt-1 mb-4 text-[11px] text-foreground-faint">
              {t("emptyBody")}
            </p>
            <button
              onClick={onAdd}
              className="rounded-md bg-primary px-3 py-1.5 text-[11px] font-bold text-primary-foreground shadow-sm transition-all hover:bg-primary-hover"
            >
              {t("addFirst")}
            </button>
          </div>
        ) : (
          glossary.map((entry) => (
            <GlossaryRow
              key={entry.id}
              entry={entry}
              isHovered={hoveredId === entry.id}
              onMouseEnter={() => setHoveredId(entry.id)}
              onMouseLeave={() => setHoveredId(null)}
              onEdit={() => handleRowEdit(entry)}
              onDelete={() => onDelete(entry.id)}
              embedded={embedded}
            />
          ))
        )}
      </div>

      {/* Footer */}
      <PanelFooter label={t("entryCount", { count: glossary.length })}>
        <div className="flex items-center gap-2">
          <button
            onClick={onImport}
            disabled={isImporting}
            className="text-[10.5px] font-medium text-foreground-faint transition-colors hover:text-foreground disabled:cursor-not-allowed disabled:opacity-50"
            title={t("importTitle")}
          >
            {isImporting ? tCommon("importing") : tCommon("import")}
          </button>
          <span className="text-foreground-faint">|</span>
          <button
            onClick={onExport}
            className="text-[10.5px] font-medium text-foreground-faint transition-colors hover:text-foreground"
            title={t("exportTitle")}
          >
            {tCommon("export")}
          </button>
        </div>
      </PanelFooter>

      {presetOverridePrompt && (
        <ConfirmDialog
          title={t("overrideTitle")}
          message={t("overrideMessage", {
            name: presetOverridePrompt.presetName,
          })}
          confirmLabel={t("overrideConfirm")}
          onConfirm={() => {
            const { entry } = presetOverridePrompt;
            setPresetOverridePrompt(null);
            onEdit(entry);
          }}
          onCancel={() => setPresetOverridePrompt(null)}
        />
      )}
    </Wrapper>
  );
}

/**
 * Individual glossary entry row with hover actions
 */
function GlossaryRow({
  entry,
  isHovered,
  onMouseEnter,
  onMouseLeave,
  onEdit,
  onDelete,
  embedded = false,
}: {
  entry: GlossaryEntry | EffectiveGlossaryEntry;
  isHovered: boolean;
  onMouseEnter: () => void;
  onMouseLeave: () => void;
  onEdit: () => void;
  onDelete: () => void;
  embedded?: boolean;
}) {
  const t = useTranslations("glossaryPanel");
  const tPolicy = useTranslations("glossaryPolicy");
  const format = useLocaleFormat();
  const policy = POLICY_STYLES[entry.policy];
  const origin: EntryOrigin =
    "_origin" in entry ? entry._origin : { kind: "bundle" };

  const installedAt = (ms: number) =>
    format.dateTime(ms, { year: "numeric", month: "short", day: "numeric" });

  return (
    <div
      className={`cursor-pointer border-b border-border px-4 py-2.5 transition-colors ${
        isHovered ? "bg-background-secondary" : ""
      }`}
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
      onClick={onEdit}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          {/* Source term */}
          <div className="flex items-center gap-2">
            <span className="truncate text-[12px] font-bold text-foreground">
              {entry.source || t("anySource")}
            </span>
            <span
              className={`rounded px-1.5 py-0.5 text-[9px] font-bold ${policy.bg} ${policy.text}`}
            >
              {tPolicy(entry.policy)}
            </span>
            {origin.kind === "global" && (
              <span className="rounded border border-primary/15 bg-primary/8 px-1.5 py-0.5 text-[9px] font-medium text-primary">
                {t("originGlobal")}
              </span>
            )}
            {origin.kind === "preset" && (
              <span
                className="rounded border border-foreground-faint/15 bg-foreground-faint/8 px-1.5 py-0.5 text-[9px] font-medium text-foreground-muted"
                title={t("presetTooltip", {
                  name: origin.presetName,
                  version: origin.installedVersion,
                  date: installedAt(origin.installedAt),
                })}
              >
                {origin.presetName.length > 20
                  ? `${origin.presetName.slice(0, 19)}…`
                  : origin.presetName}
              </span>
            )}
          </div>
          {/* Targets */}
          <div className="mt-1 flex flex-wrap gap-1">
            {entry.targets.map((t, i) => (
              <span
                key={i}
                className={`rounded px-1.5 py-0.5 text-[11px] ${
                  i === 0
                    ? "bg-primary/10 font-medium text-primary"
                    : "bg-background-tertiary text-foreground-muted"
                }`}
              >
                {t}
              </span>
            ))}
          </div>
          {/* Notes */}
          {entry.notes && (
            <p className="mt-1 truncate text-[10px] text-foreground-faint">
              {entry.notes}
            </p>
          )}
        </div>

        {/* Hover actions — always visible when embedded (mobile touch) */}
        {(isHovered || embedded) && (
          <div className="flex shrink-0 items-center gap-1">
            <button
              onClick={(e) => {
                e.stopPropagation();
                onEdit();
              }}
              className="rounded p-1 text-foreground-muted transition-colors hover:bg-background-tertiary hover:text-foreground"
              title={t("editEntry")}
            >
              <svg
                className="h-3.5 w-3.5"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"
                />
              </svg>
            </button>
            <button
              onClick={(e) => {
                e.stopPropagation();
                onDelete();
              }}
              className="rounded p-1 text-foreground-muted transition-colors hover:bg-destructive/10 hover:text-destructive"
              title={t("deleteEntry")}
            >
              <svg
                className="h-3.5 w-3.5"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                />
              </svg>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
