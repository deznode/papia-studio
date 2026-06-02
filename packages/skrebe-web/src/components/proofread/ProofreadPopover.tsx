/**
 * Spec 050 T-20 — floating popover for the per-paragraph inline overlay.
 *
 * Renders below the diff line via an explicit `anchorRect` prop (the page
 * computes `editorView.coordsAtPos(proposal.startOffset + firstHunk.beforeStart)`
 * and translates to absolute coords). The popover is presentational only —
 * Accept all / Reject delegate to the bridge (page.tsx) which dispatches the
 * matching `proofread-overlay` effects.
 *
 * NOT in this component (confessed in wave-4-context.md):
 * - Per-change hover mini-toolbar (✓ / ✕ centered above each focused span).
 *   The CM6 decoration system supports widget per-hunk but adding a hover
 *   mini-toolbar layer that integrates with React state is a polish concern
 *   deferred to W6.
 */

"use client";

import { useId } from "react";

import type { ActiveProposal } from "@/lib/editor/proofread-overlay";

export interface ProofreadPopoverProps {
  /**
   * The currently-active inline proposal. `null` when no overlay is mounted.
   */
  proposal: ActiveProposal | null;
  /**
   * Absolute coords (relative to the document) for the popover top-left.
   * The page measures these via `editorView.coordsAtPos(...)`. `null`
   * → render nothing (the overlay is hidden or off-viewport).
   */
  anchorRect: { top: number; left: number } | null;
  onAcceptAll(): void;
  onReject(): void;
}

const RATIONALE_TRUNCATE_AT = 200;

function truncateRationale(text: string): string {
  if (text.length <= RATIONALE_TRUNCATE_AT) return text;
  return text.slice(0, RATIONALE_TRUNCATE_AT - 1).trimEnd() + "…";
}

export function ProofreadPopover({
  proposal,
  anchorRect,
  onAcceptAll,
  onReject,
}: ProofreadPopoverProps) {
  const titleId = useId();
  if (!proposal || !anchorRect) return null;

  const changeCount = proposal.hunks.length;
  const countLabel =
    changeCount === 0
      ? "All set"
      : `${changeCount} change${changeCount === 1 ? "" : "s"}`;

  // Defense in depth: chips are pre-truncated to 3 at the call-site, but
  // re-clip here so this component is self-sufficient if reused.
  const chips = proposal.ruleChips.slice(0, 3);

  return (
    <div
      role="dialog"
      aria-labelledby={titleId}
      data-testid="proofread-popover"
      className="absolute z-30 max-w-[520px] rounded-lg border bg-popover text-popover-foreground shadow-md"
      style={{
        top: anchorRect.top,
        left: anchorRect.left,
        marginTop: 12,
        padding: "12px 14px",
        animation: "proofread-popover-in 150ms ease",
      }}
    >
      <header className="mb-2 flex items-center gap-2">
        <span id={titleId} className="sr-only">
          Proofread proposal for paragraph {proposal.paragraphId}
        </span>
        {chips.length > 0 && (
          <div className="inline-flex flex-wrap gap-1">
            {chips.map((chip, i) => (
              <span
                key={`${chip}-${i}`}
                className="rounded-full px-[7px] py-[2px] text-[10px] font-bold tracking-[0.02em]"
                style={{
                  background: "oklch(from var(--primary) l c h / 0.10)",
                  color: "var(--primary)",
                }}
              >
                {chip}
              </span>
            ))}
          </div>
        )}
        <span
          className="ml-auto text-[11px] font-semibold"
          style={{ color: "var(--foreground-faint)" }}
        >
          {countLabel}
        </span>
      </header>

      {proposal.rationale && (
        <p
          className="mb-3 text-[13px] leading-[1.5]"
          style={{ color: "var(--foreground-muted)" }}
        >
          {truncateRationale(proposal.rationale)}
        </p>
      )}

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onAcceptAll}
          disabled={changeCount === 0}
          className="rounded-md px-3 py-1.5 text-[13px] font-semibold"
          style={{
            background: "var(--primary)",
            color: "var(--primary-foreground)",
            cursor: changeCount === 0 ? "default" : "pointer",
            opacity: changeCount === 0 ? 0.6 : 1,
          }}
          data-testid="proofread-popover-accept-all"
        >
          Accept all
        </button>
        <button
          type="button"
          onClick={onReject}
          className="rounded-md px-3 py-1.5 text-[13px] font-semibold"
          style={{
            background: "transparent",
            color: "var(--foreground)",
            border: "1px solid var(--border)",
            cursor: "pointer",
          }}
          data-testid="proofread-popover-reject"
        >
          Reject
        </button>
        <span
          className="ml-auto text-[11px]"
          style={{ color: "var(--foreground-faint)" }}
        >
          Hover a change for ✓ / ✕
        </span>
      </div>
    </div>
  );
}
