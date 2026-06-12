"use client";

import { useCallback, useState } from "react";
import { clampPanelWidth, PANEL_WIDTH_DEFAULT } from "@/lib/editor/panel-width";

export const PANEL_WIDTH_STORAGE_KEY = "skrebe.panelWidth";

function readInitialWidth(): number {
  if (typeof window === "undefined") return PANEL_WIDTH_DEFAULT;
  const raw = window.localStorage.getItem(PANEL_WIDTH_STORAGE_KEY);
  if (raw === null) return PANEL_WIDTH_DEFAULT;
  return clampPanelWidth(Number.parseFloat(raw));
}

/**
 * Workspace preference (per-device, follows the person across drafts) for the
 * resizable editor panel width. Synchronous localStorage read avoids a
 * load-time width flash during drag (design handoff Feature A persistence).
 */
export function usePanelWidth() {
  const [width, setWidthState] = useState<number>(readInitialWidth);

  const setWidth = useCallback((next: number) => {
    const clamped = clampPanelWidth(next);
    setWidthState(clamped);
    if (typeof window !== "undefined") {
      window.localStorage.setItem(PANEL_WIDTH_STORAGE_KEY, String(clamped));
    }
  }, []);

  return { width, setWidth };
}
