"use client";

import type { ReactNode } from "react";

/**
 * Fixed-320px secondary column for Option C dual-pane. Sits between the
 * resizable primary PanelDock and the activity strip. Thin by design — the
 * editor page chooses whether to render the chooser or the selected secondary
 * panel inside it.
 */
export function SecondaryPanelDock({ children }: { children: ReactNode }) {
  return (
    <div
      data-testid="secondary-panel-dock"
      className="flex shrink-0 flex-col overflow-hidden border-l border-border bg-background"
      style={{ width: 320 }}
    >
      {children}
    </div>
  );
}
