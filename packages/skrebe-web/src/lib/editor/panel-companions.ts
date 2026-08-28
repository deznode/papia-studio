import type { CheckSummary } from "@papia/text-core";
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
export const REFERENCE_PANELS = ["wordlist", "glossary", "tm"] as const;

/** Actions that may open as a secondary beside a reference panel. */
const SECONDARY_ACTION_PANELS = ["issues", "proofread"] as const;

type ActionPanel = (typeof ACTION_PANELS)[number];
type ReferencePanel = (typeof REFERENCE_PANELS)[number];

function isAction(panel: PanelKey): panel is ActionPanel {
  return (ACTION_PANELS as readonly PanelKey[]).includes(panel);
}
function isReference(panel: PanelKey): panel is ReferencePanel {
  return (REFERENCE_PANELS as readonly PanelKey[]).includes(panel);
}

/** Panels that may sit beside `primary`. Empty for solo (`history`) panels. */
export function companionsOf(primary: PanelKey): PanelKey[] {
  if (isAction(primary)) return [...REFERENCE_PANELS];
  if (isReference(primary)) return [...SECONDARY_ACTION_PANELS];
  return []; // history
}

/** Directional: whether `candidate` may open as the secondary beside `primary`. */
export function canBeSecondary(
  primary: PanelKey,
  candidate: PanelKey
): boolean {
  return companionsOf(primary).includes(candidate);
}

/**
 * Every panel key, in strip order. Iterate this rather than hand-listing keys.
 *
 * Display names used to live here as a `PANEL_LABELS` record. They moved to the
 * catalog in spec 070 T-08: this is a plain module, so a module-scope `const`
 * holding a translated string would be evaluated once per process and freeze
 * the first-seen locale for every subsequent request (FR-003).
 *
 * `PanelKey` doubles as the catalog key — `panels.issues`, `panels.tm`, and so
 * on — so consumers resolve a label with `useTranslations("panels")` and
 * `t(key)`, with no lookup table in between. Keeping the key and the catalog
 * key identical is what makes the missing-label failure a parity-test failure
 * (`__tests__/messages-parity.test.ts`) rather than a render-time throw.
 */
export const PANEL_KEYS = [
  "proofread",
  "issues",
  "history",
  "reviewlog",
  "glossary",
  "wordlist",
  "tm",
] as const satisfies readonly PanelKey[];

/** Severity scale shared by every issue-count surface. */
export type BadgeSeverity = "error" | "warning" | "info" | "success";

/**
 * Map a check summary onto a badge severity. This is the single input every
 * issue-count surface reads — the docked panel header, the desktop activity
 * strip, and the mobile tab bar — so a document cannot show one colour in the
 * strip and a different one in the panel it opens.
 */
export function getBadgeSeverity(summary: CheckSummary | null): BadgeSeverity {
  if (!summary || summary.total === 0) return "success";
  if (summary.errors > 0) return "error";
  if (summary.warnings > 0) return "warning";
  return "info";
}

/**
 * Solid count-pill colours for the strip and tab bar, keyed by severity. These
 * are deliberately solid rather than the `/10` tints `IssuesBadge` uses in the
 * panel header: the strip pill is a ~15px dot that needs full contrast to read
 * at all. The treatment differs; the severity input does not.
 */
const ISSUES_BADGE_STYLES: Record<BadgeSeverity, string> = {
  error: "bg-destructive text-destructive-foreground",
  warning: "bg-warning text-warning-foreground",
  info: "bg-primary text-primary-foreground",
  // A zero count renders no badge at all, so this is a fallback only.
  success: "bg-foreground/15 text-foreground",
};

/**
 * Count-pill colours for a panel's badge, shared by the desktop activity strip
 * and the mobile tab bar so the two can't drift. Only the two panels whose
 * counts carry urgency are tinted — everything else reads as a neutral tally.
 *
 * `issues` is severity-driven and must be resolved through `panelBadgeStyle()`;
 * the value here is the no-summary fallback.
 */
export const PANEL_BADGE_STYLES: Record<PanelKey, string> = {
  issues: ISSUES_BADGE_STYLES.warning,
  proofread: "bg-primary text-primary-foreground",
  history: "bg-foreground/15 text-foreground",
  glossary: "bg-foreground/15 text-foreground",
  wordlist: "bg-foreground/15 text-foreground",
  reviewlog: "bg-foreground/15 text-foreground",
  tm: "bg-foreground/15 text-foreground",
};

/**
 * Resolve a panel's badge classes. Only `issues` varies by severity — every
 * other panel's count is a neutral tally with no urgency to convey.
 */
export function panelBadgeStyle(
  panel: PanelKey,
  issuesSeverity?: BadgeSeverity
): string {
  if (panel === "issues" && issuesSeverity) {
    return ISSUES_BADGE_STYLES[issuesSeverity];
  }
  return PANEL_BADGE_STYLES[panel];
}

/**
 * The one-line "why pair this" reasons shown in the chooser (handoff step 3)
 * moved to `panels.reasons.*` in spec 070 T-08, for the same reason as the
 * labels above.
 *
 * `history` deliberately has **no** catalog entry. It used to carry an empty
 * string here with a comment explaining that a solo panel is never offered as a
 * companion; omitting the key instead makes that invariant structural — asking
 * for `panels.reasons.history` is now a missing-message error rather than a
 * silently blank line in the UI. `companionsOf("history")` returns `[]`, so
 * nothing reaches for it.
 */
