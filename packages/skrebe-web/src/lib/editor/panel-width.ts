/**
 * Pure geometry helpers for the resizable editor panel dock (design handoff
 * Feature A). The primary panel sits on the RIGHT edge, so its width grows as
 * the pointer moves left: newWidth = startWidth + (startX − currentX).
 */
export const PANEL_WIDTH_MIN = 280;
export const PANEL_WIDTH_MAX = 480;
export const PANEL_WIDTH_DEFAULT = 420;

/** Clamp to [MIN, MAX]; NaN falls back to the default (±Infinity clamps to bounds). */
export function clampPanelWidth(width: number): number {
  if (Number.isNaN(width)) return PANEL_WIDTH_DEFAULT;
  return Math.max(PANEL_WIDTH_MIN, Math.min(PANEL_WIDTH_MAX, width));
}

/** Width implied by a drag from `startX` (at `startWidth`) to `currentX`. */
export function nextWidthFromDrag(
  startWidth: number,
  startX: number,
  currentX: number
): number {
  return clampPanelWidth(startWidth + (startX - currentX));
}
