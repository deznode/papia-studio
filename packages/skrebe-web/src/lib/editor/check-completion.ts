import type { RightPanel } from "@/types";
import { isPanelVisible, type SecondaryState } from "@/lib/editor/dual-pane";

/**
 * What the editor should do when a quality-check run finishes (UX-007 / `P1-4`).
 *
 * Kept as a pure function because the decision has one non-obvious input that
 * an inline branch keeps losing: **checks are not only user-initiated**.
 * `useAnnotations` auto-runs `runChecks` on a 300ms debounce over source and
 * target (`autoRun` defaults to `true`), so a naive "open Issues when findings
 * exist" fires while the user is typing. Only a run the user explicitly asked
 * for may take over the screen.
 *
 * The review's observation this closes: clicking "Check my Kriolu" produced a
 * badge on the button, a badge on an unlabeled rail icon, and a squiggly
 * underline — no panel. The product's core differentiator was one click away
 * and invisible.
 */
export type CheckCompletionOutcome =
  /** Dock the Issues panel — an explicit run found something worth seeing. */
  | "open-issues"
  /** Tell the user the document is clean; silence reads as "nothing happened". */
  | "confirm-clean"
  /** Do nothing. */
  | "none";

export interface CheckCompletionInput {
  /** Did the user ask for this run, or was it the debounced auto-run? */
  explicit: boolean;
  /** `CheckSummary.total`; `null` before the first summary resolves. */
  totalFindings: number | null;
  /** The docked primary panel (`"none"` when the region is closed). */
  activePanel: RightPanel;
  /** The dual-pane secondary slot: a panel, the chooser, or nothing. */
  secondaryPanel: SecondaryState;
  /**
   * The user closed the Issues panel since the page loaded. In-memory and
   * per-tab by design — a reload is a fresh start. AC: "the auto-open does not
   * fight me".
   */
  suppressed: boolean;
}

export function resolveCheckCompletion({
  explicit,
  totalFindings,
  activePanel,
  secondaryPanel,
  suppressed,
}: CheckCompletionInput): CheckCompletionOutcome {
  if (!explicit) return "none";
  if (!totalFindings) return "confirm-clean";
  // Both slots count — a panel docked beside another is already on screen.
  if (isPanelVisible("issues", activePanel, secondaryPanel)) return "none";
  if (suppressed) return "none";
  return "open-issues";
}
