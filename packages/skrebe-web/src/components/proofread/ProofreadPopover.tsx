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
import { useTranslations } from "next-intl";

import type { ActiveProposal } from "@/lib/editor/proofread-overlay";

export interface ProofreadPopoverProps {
  /**
   * The currently-active inline proposal. `null` when no overlay is mounted.
   */
  proposal: ActiveProposal | null;
  /**
   * Absolute coords (relative to the editor container) for the popover
   * anchor — the page passes the *line bottom* (for default below-anchoring)
   * and the *line top* (for above-anchoring when the diff line lives in the
   * bottom 30% of the viewport). Both are computed via
   * `editorView.coordsAtPos(...)`. `null` → render nothing (the overlay is
   * hidden or off-viewport).
   *
   * The `placement` field (T-28) lets the caller request `"above"` when the
   * diff line is in the bottom 30% of the viewport; the popover then anchors
   * its bottom edge to `anchorRect.top` instead of dropping below. The
   * default is `"below"` for backward compatibility with W4 callers.
   *
   * `viewportWidth` (optional) lets the popover clamp `left` to keep it
   * fully visible on mobile (FR-009). When omitted the popover uses the
   * caller-supplied `left` verbatim (desktop / SSR-safe).
   */
  anchorRect: {
    top: number;
    left: number;
    placement?: "below" | "above";
    viewportWidth?: number;
  } | null;
  onAcceptAll(): void;
  onReject(): void;
}

const RATIONALE_TRUNCATE_AT = 200;
const HORIZONTAL_MARGIN = 8;
const POPOVER_MAX_WIDTH = 520;
const POPOVER_GAP = 12;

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
  const t = useTranslations("proofread");
  const titleId = useId();
  if (!proposal || !anchorRect) return null;

  const changeCount = proposal.hunks.length;
  const countLabel =
    changeCount === 0
      ? t("popover.allSet")
      : t("popover.changeCount", { count: changeCount });

  // Defense in depth: chips are pre-truncated to 3 at the call-site, but
  // re-clip here so this component is self-sufficient if reused.
  const chips = proposal.ruleChips.slice(0, 3);

  // Spec 050 W5 T-28: clamp `left` so the popover never overflows the
  // viewport horizontally. When `viewportWidth` isn't provided (legacy /
  // SSR-safe), the caller's `left` is honoured verbatim.
  const clampedLeft =
    typeof anchorRect.viewportWidth === "number"
      ? Math.max(
          HORIZONTAL_MARGIN,
          Math.min(
            anchorRect.left,
            anchorRect.viewportWidth - POPOVER_MAX_WIDTH - HORIZONTAL_MARGIN
          )
        )
      : anchorRect.left;

  // Spec 050 W5 T-28: when the page detects the diff line is in the bottom
  // 30% of the viewport, it passes `placement: "above"` + `top = lineTop`,
  // and the popover flips so its bottom edge sits `POPOVER_GAP` above the
  // line. CSS transform avoids a synchronous measure of our own height.
  const isAbove = anchorRect.placement === "above";
  const styleTop = anchorRect.top;
  const transform = isAbove
    ? `translateY(calc(-100% - ${POPOVER_GAP}px))`
    : undefined;
  const marginTop = isAbove ? 0 : POPOVER_GAP;

  return (
    <div
      role="dialog"
      aria-labelledby={titleId}
      data-testid="proofread-popover"
      data-placement={isAbove ? "above" : "below"}
      className="fixed z-30 max-w-[520px] rounded-lg border bg-popover text-popover-foreground shadow-md"
      style={{
        top: styleTop,
        left: clampedLeft,
        marginTop,
        transform,
        padding: "12px 14px",
        animation: "proofread-popover-in 150ms ease",
      }}
    >
      <header className="mb-2 flex items-center gap-2">
        <span id={titleId} className="sr-only">
          {t("popover.title", { paragraph: proposal.paragraphId })}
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
        {/*
         * T-28: primary CTAs carry `min-h-[44px] md:min-h-0` so mobile users
         * get ≥44px tap targets (FR-009 + spec 048 mobile audit pattern).
         */}
        <button
          type="button"
          onClick={onAcceptAll}
          disabled={changeCount === 0}
          className="min-h-[44px] rounded-md px-3 py-1.5 text-[13px] font-semibold focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background focus-visible:outline-none md:min-h-0"
          style={{
            background: "var(--primary)",
            color: "var(--primary-foreground)",
            cursor: changeCount === 0 ? "default" : "pointer",
            opacity: changeCount === 0 ? 0.6 : 1,
          }}
          data-testid="proofread-popover-accept-all"
        >
          {t("acceptAll")}
        </button>
        <button
          type="button"
          onClick={onReject}
          className="min-h-[44px] rounded-md px-3 py-1.5 text-[13px] font-semibold focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background focus-visible:outline-none md:min-h-0"
          style={{
            background: "transparent",
            color: "var(--foreground)",
            border: "1px solid var(--border)",
            cursor: "pointer",
          }}
          data-testid="proofread-popover-reject"
        >
          {t("popover.reject")}
        </button>
        <span
          className="ml-auto hidden text-[11px] md:inline"
          style={{ color: "var(--foreground-faint)" }}
        >
          {t("popover.hoverHint")}
        </span>
      </div>
    </div>
  );
}
