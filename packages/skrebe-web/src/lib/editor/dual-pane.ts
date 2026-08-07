import type { RightPanel } from "@/types";
import {
  canBeSecondary,
  companionsOf,
  type PanelKey,
} from "@/lib/editor/panel-companions";

/** Secondary slot: a panel, the chooser placeholder, or nothing. */
export type SecondaryState = PanelKey | "__choose" | null;

/** True when the secondary slot holds a real panel (not the chooser / empty). */
export function isPanelKey(value: SecondaryState): value is PanelKey {
  return value !== null && value !== "__choose";
}

/**
 * Is `panel` on screen in either slot?
 *
 * The single question every "reveal this panel" path must ask first. Checking
 * only the primary is what let an auto-open promote a panel that was already
 * docked as the secondary, rendering it twice side by side — the secondary
 * still held it because the primary was set without reconciling.
 */
export function isPanelVisible(
  panel: PanelKey,
  primary: RightPanel,
  secondary: SecondaryState
): boolean {
  return primary === panel || secondary === panel;
}

/** Split button toggle: open the chooser, or close whatever is beside. */
export function toggleSplit(secondary: SecondaryState): SecondaryState {
  return secondary === null ? "__choose" : null;
}

/**
 * When the primary changes (strip click), keep the secondary only if it still
 * forms a valid pair with the new primary; otherwise drop it. The chooser
 * placeholder survives as long as the new primary still has companions to offer.
 */
export function reconcileSecondary(
  newPrimary: RightPanel,
  secondary: SecondaryState
): SecondaryState {
  if (secondary === null || newPrimary === "none") return null;
  const primary = newPrimary as PanelKey;
  if (secondary === "__choose") {
    return companionsOf(primary).length > 0 ? "__choose" : null;
  }
  return canBeSecondary(primary, secondary) ? secondary : null;
}

/**
 * Closing the primary promotes a real secondary panel into the primary slot
 * (handoff step 6). A chooser/empty secondary just closes the whole region.
 */
export function promoteOnPrimaryClose(secondary: SecondaryState): {
  primary: RightPanel;
  secondary: null;
} {
  if (isPanelKey(secondary)) return { primary: secondary, secondary: null };
  return { primary: "none", secondary: null };
}
