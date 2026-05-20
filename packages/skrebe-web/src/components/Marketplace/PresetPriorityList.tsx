/**
 * PresetPriorityList — explicit override UI for FR-008b
 * (spec-043 T-23).
 *
 * Renders the currently-installed presets as a reorderable list (top =
 * highest priority). Writes the resulting order into
 * `settingsService.presetPriorityOrder`, which `useEffectiveGlossary`
 * watches via `useLiveQuery` — so reorders propagate to the editor
 * without a manual refresh.
 *
 * Hidden when fewer than two presets are installed (there is no
 * priority to express with a single preset).
 *
 * Interaction model:
 *   - Desktop: HTML5 native drag-and-drop on the drag handle. No
 *     external library; native works fine for a small static list.
 *   - Mobile: up / down arrow buttons. Drag-and-drop is brittle on
 *     touch — buttons are robust and fully keyboard-accessible.
 */

"use client";

import { useCallback, useMemo, useState, type DragEvent } from "react";
import { ArrowDown, ArrowUp, GripVertical, RotateCcw } from "lucide-react";
import type { InstalledPreset } from "@papia/text-core";
import { useIsMobile } from "@/hooks/useIsMobile";
import { useInstalledPresets } from "@/hooks/useInstalledPresets";
import { usePresetPriorityOrder } from "@/hooks/usePresetPriorityOrder";
import { settingsService } from "@/services/settingsService";

/**
 * Returns the displayed (top-to-bottom = highest-priority-first) order
 * of installed presets. When `priorityOrder` is non-empty, the explicit
 * order leads; any unlisted preset trails in `installedAt` asc so the
 * surface is stable when a brand-new install joins a priority list.
 *
 * When `priorityOrder` is empty, we display newest-installed-first to
 * match the implicit last-installed-wins merge precedence — the row at
 * the top is the preset that would currently win conflicts.
 *
 * Exported for unit testing.
 */
export function displayOrder(
  installed: InstalledPreset[],
  priorityOrder: string[]
): InstalledPreset[] {
  if (priorityOrder.length === 0) {
    return [...installed].sort((a, b) => b.installedAt - a.installedAt);
  }
  const byId = new Map(installed.map((p) => [p.id, p]));
  const listed: InstalledPreset[] = [];
  for (const id of priorityOrder) {
    const p = byId.get(id);
    if (p) {
      listed.push(p);
      byId.delete(id);
    }
  }
  const unlisted = Array.from(byId.values()).sort(
    (a, b) => a.installedAt - b.installedAt
  );
  return [...listed, ...unlisted];
}

export function PresetPriorityList(): React.ReactNode {
  const { installed, isLoading } = useInstalledPresets();
  const priorityOrder = usePresetPriorityOrder();
  const isMobile = useIsMobile();
  const [dragId, setDragId] = useState<string | null>(null);

  const rows = useMemo(
    () => displayOrder(installed, priorityOrder),
    [installed, priorityOrder]
  );

  const persistOrder = useCallback(async (next: InstalledPreset[]) => {
    await settingsService.setPresetPriorityOrder(next.map((p) => p.id));
  }, []);

  const moveBy = useCallback(
    async (id: string, delta: -1 | 1) => {
      const idx = rows.findIndex((p) => p.id === id);
      if (idx === -1) return;
      const target = idx + delta;
      if (target < 0 || target >= rows.length) return;
      const next = [...rows];
      const [picked] = next.splice(idx, 1);
      if (!picked) return;
      next.splice(target, 0, picked);
      await persistOrder(next);
    },
    [rows, persistOrder]
  );

  const handleDragStart = useCallback(
    (e: DragEvent<HTMLLIElement>, id: string) => {
      e.dataTransfer.effectAllowed = "move";
      e.dataTransfer.setData("text/plain", id);
      setDragId(id);
    },
    []
  );

  const handleDragOver = useCallback((e: DragEvent<HTMLLIElement>) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
  }, []);

  const handleDrop = useCallback(
    async (e: DragEvent<HTMLLIElement>, overId: string) => {
      e.preventDefault();
      const fromId = e.dataTransfer.getData("text/plain") || dragId;
      setDragId(null);
      if (!fromId || fromId === overId) return;
      const fromIdx = rows.findIndex((p) => p.id === fromId);
      const toIdx = rows.findIndex((p) => p.id === overId);
      if (fromIdx === -1 || toIdx === -1) return;
      const next = [...rows];
      const [picked] = next.splice(fromIdx, 1);
      if (!picked) return;
      next.splice(toIdx, 0, picked);
      await persistOrder(next);
    },
    [dragId, rows, persistOrder]
  );

  const handleReset = useCallback(async () => {
    await settingsService.setPresetPriorityOrder([]);
  }, []);

  if (isLoading) return null;
  if (installed.length < 2) return null;

  return (
    <section aria-labelledby="preset-priority-heading" className="space-y-2">
      <div className="flex items-center justify-between gap-3">
        <h3
          id="preset-priority-heading"
          className="text-sm font-semibold text-foreground"
        >
          Preset priority
        </h3>
        {priorityOrder.length > 0 && (
          <button
            type="button"
            onClick={() => void handleReset()}
            className="inline-flex items-center gap-1 text-xs font-medium text-foreground-muted transition-colors hover:text-foreground"
          >
            <RotateCcw className="h-3 w-3" aria-hidden="true" />
            Reset to install order
          </button>
        )}
      </div>
      <p className="text-xs text-foreground-muted">
        Top of the list wins when two presets define the same term. Drag
        {isMobile ? " or use the arrows" : ""} to reorder.
      </p>

      <ul className="divide-y divide-border rounded-md border border-border bg-background">
        {rows.map((preset, idx) => (
          <li
            key={preset.id}
            draggable={!isMobile}
            onDragStart={
              !isMobile ? (e) => handleDragStart(e, preset.id) : undefined
            }
            onDragOver={!isMobile ? handleDragOver : undefined}
            onDrop={
              !isMobile ? (e) => void handleDrop(e, preset.id) : undefined
            }
            className={`flex items-center gap-2 px-3 py-2 ${dragId === preset.id ? "opacity-60" : ""}`}
          >
            {isMobile ? (
              <div className="flex shrink-0 flex-col">
                <button
                  type="button"
                  aria-label={`Move ${preset.manifest.name} up`}
                  disabled={idx === 0}
                  onClick={() => void moveBy(preset.id, -1)}
                  className="rounded p-1 text-foreground-muted hover:bg-background-secondary hover:text-foreground disabled:cursor-not-allowed disabled:opacity-30"
                >
                  <ArrowUp className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  aria-label={`Move ${preset.manifest.name} down`}
                  disabled={idx === rows.length - 1}
                  onClick={() => void moveBy(preset.id, 1)}
                  className="rounded p-1 text-foreground-muted hover:bg-background-secondary hover:text-foreground disabled:cursor-not-allowed disabled:opacity-30"
                >
                  <ArrowDown className="h-4 w-4" />
                </button>
              </div>
            ) : (
              <GripVertical
                className="h-4 w-4 shrink-0 cursor-grab text-foreground-faint"
                aria-hidden="true"
              />
            )}
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-foreground">
                {preset.manifest.name}
              </p>
              <p className="text-[11px] text-foreground-muted">
                v{preset.installedVersion} · {preset.entries.length} entr
                {preset.entries.length === 1 ? "y" : "ies"}
              </p>
            </div>
            <span className="shrink-0 font-mono text-[10px] text-foreground-faint">
              #{idx + 1}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
