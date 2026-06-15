import type { RightPanel } from "@/types";

/** Every dockable panel (the strip icons), excluding the "none"/closed state. */
export type PanelKey = Exclude<RightPanel, "none">;

/**
 * Option C pairing rules (design handoff "Feature C"). A valid dual-pane is
 * exactly one Action panel (you change the draft) + one Reference panel (you
 * consult it), in either primary/secondary role. `history` is solo.
 *
 * `reviewlog` is action-classified (pairs with references as primary) but is
 * not offered as a secondary companion for reference panels — it is a log/audit
 * surface that is always the focus panel, never the supporting one.
 */
export const ACTION_PANELS = ["issues", "proofread", "reviewlog"] as const;
export const REFERENCE_PANELS = ["wordlist", "glossary"] as const;

/** Actions that may open as a secondary beside a reference panel. */
const SECONDARY_ACTION_PANELS = ["issues", "proofread"] as const;

type ActionPanel = (typeof ACTION_PANELS)[number];
type ReferencePanel = (typeof REFERENCE_PANELS)[number];

// Fast-path Sets backing the type guards below.
const ACTION_SET = new Set<PanelKey>(ACTION_PANELS);
const REFERENCE_SET = new Set<PanelKey>(REFERENCE_PANELS);

function isAction(panel: PanelKey): panel is ActionPanel {
  return ACTION_SET.has(panel);
}
function isReference(panel: PanelKey): panel is ReferencePanel {
  return REFERENCE_SET.has(panel);
}

/** Panels that may sit beside `primary`. Empty for solo (`history`) panels. */
export function companionsOf(primary: PanelKey): PanelKey[] {
  if (isAction(primary)) return [...REFERENCE_PANELS];
  if (isReference(primary)) return [...SECONDARY_ACTION_PANELS];
  return []; // history
}

/**
 * Symmetric, role-agnostic pairing check: true when {a, b} could form a legal
 * Action+Reference dual-pane in EITHER primary/secondary arrangement (a !== b).
 * For a DIRECTIONAL "can X open as the secondary beside primary Y" check, use
 * `canBeSecondary` instead — e.g. `reviewlog` may pair with `wordlist` (as the
 * primary) but is never offered as a secondary, so the two helpers intentionally
 * differ for that case.
 */
export function isValidPair(a: PanelKey, b: PanelKey): boolean {
  if (a === b) return false;
  return (isAction(a) && isReference(b)) || (isReference(a) && isAction(b));
}

/** Directional: whether `candidate` may open as the secondary beside `primary`. */
export function canBeSecondary(
  primary: PanelKey,
  candidate: PanelKey
): boolean {
  return companionsOf(primary).includes(candidate);
}

/** Display names (the strip's Dictionary panel key is `wordlist`). */
export const PANEL_LABELS: Record<PanelKey, string> = {
  issues: "Issues",
  proofread: "Proofread",
  history: "History",
  glossary: "Glossary",
  wordlist: "Dictionary",
  reviewlog: "Review Log",
};

/** One-line "why pair this" reasons shown in the chooser (handoff step 3). */
export const COMPANION_REASONS: Record<PanelKey, string> = {
  wordlist: "Look up the right word",
  glossary: "Keep terms consistent",
  issues: "See what to fix",
  proofread: "Apply spelling fixes",
  reviewlog: "Track accepted changes",
  history: "", // solo panel — never offered, no reason shown
};
