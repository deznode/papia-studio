/**
 * ProposalCard — single proposal in the proofread rail (T-12).
 *
 * Visual contract: `.claude-design/skrebe-proofread/design_handoff_proofread_mode/proofread.css`
 * `.pcard*` rules + screenshot `03-review-rail.png`. All colors are
 * derived from semantic CSS tokens (`--card`, `--primary`, etc.) so the
 * card reacts to light/dark theme automatically.
 *
 * Reuses `<InlineDiff />` for the body (per T-12 acceptance and the
 * reuse-matrix); diff segments are computed client-side via `fast-diff`
 * (already used by version history). Status comes from `useProofread`'s
 * derived `getStatus(id)`; the card itself stays presentational and
 * dispatches via the callbacks the rail wires.
 */

"use client";

import { useMemo, useState } from "react";
import diff from "fast-diff";
import { useTranslations } from "next-intl";

import { InlineDiff } from "@/components/InlineDiff";
import type { DiffSegment } from "@papia/skrebe-editor";
import { chipsFromProposal } from "@/lib/proofread/rule-labels";
import { useChipLabeler } from "@/hooks/useChipLabeler";
import type {
  ProofreadProposal,
  ProofreadProposalStatus,
} from "@/lib/proofread/types";

export interface ProposalCardProps {
  proposal: ProofreadProposal;
  /** 1-based paragraph anchor (e.g., `#1`). */
  anchor: string;
  /**
   * View-state from the reducer — undefined or `pending` renders the
   * default footer; `outdated` swaps to the `↻ Re-run` single-button
   * footer; `applied` / `ignored` fade the card and surface no actions.
   */
  status?: ProofreadProposalStatus | null;
  /** Whether this card has keyboard focus (j/k navigation target). */
  isFocused?: boolean;
  /** Whether the user has clicked this card (highlights paragraph in editor). */
  isSelected?: boolean;
  onSelect?: (id: string) => void;
  onAccept?: (id: string) => void;
  onIgnore?: (id: string) => void;
  onEditAndAccept?: (id: string, after: string) => void;
  onRerun?: (id: string) => void;
}

export function ProposalCard({
  proposal,
  anchor,
  status,
  isFocused = false,
  isSelected = false,
  onSelect,
  onAccept,
  onIgnore,
  onEditAndAccept,
  onRerun,
}: ProposalCardProps): React.ReactElement {
  const t = useTranslations("proofread.card");
  const tCommon = useTranslations("common");
  const chipLabel = useChipLabeler();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(proposal.after);

  const outdated = status === "outdated";
  const applied = status === "applied";
  const ignored = status === "ignored";

  const segments = useMemo<DiffSegment[]>(
    () => diff(proposal.before, proposal.after) as DiffSegment[],
    [proposal.before, proposal.after]
  );

  // Refactor W2: chips come from the shared `chipsFromProposal` helper —
  // rule-ID-derived labels first, then category labels, deduped, junk IDs
  // dropped, clamped to 3 (proofread.css `.pcard-head` cap). Labels are
  // authored title-case so the rendered span no longer needs `uppercase`.
  const chips = chipsFromProposal(proposal, chipLabel);

  const containerClass = [
    "bg-card border border-border rounded-lg p-3.5 shadow-sm",
    "transition-all duration-150 ease-in-out cursor-pointer",
    "hover:border-primary/30",
    isFocused &&
      "border-primary ring-2 ring-primary/15 ring-offset-2 ring-offset-background",
    isSelected && !isFocused && "border-primary/50",
    outdated && "opacity-55",
    applied && "opacity-60",
    ignored && "opacity-50",
  ]
    .filter(Boolean)
    .join(" ");

  function handleSelect(): void {
    onSelect?.(proposal.paragraphId);
  }

  function startEdit(event: React.MouseEvent): void {
    event.stopPropagation();
    setDraft(proposal.after);
    setEditing(true);
  }

  function cancelEdit(event: React.MouseEvent): void {
    event.stopPropagation();
    setEditing(false);
  }

  function commitEdit(event: React.MouseEvent): void {
    event.stopPropagation();
    onEditAndAccept?.(proposal.paragraphId, draft);
    setEditing(false);
  }

  return (
    <div
      className={containerClass}
      role="article"
      aria-label={t("ariaLabel", { anchor })}
      aria-current={isFocused ? "true" : undefined}
      data-status={status ?? "pending"}
      onClick={handleSelect}
    >
      <div className="mb-2.5 flex items-center gap-2">
        <span className="font-mono text-[11px] font-semibold text-foreground-faint">
          {anchor}
        </span>
        {chips.map((chip) => (
          <span
            key={chip}
            className="inline-flex items-center rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-bold tracking-wider text-primary"
          >
            {chip}
          </span>
        ))}
        {outdated && (
          <span className="ml-auto text-[11px] font-bold text-foreground-muted">
            🔒 {t("outdated")}
          </span>
        )}
      </div>

      {editing ? (
        <textarea
          className="w-full rounded-md border border-border bg-background p-2 font-sans text-[14px] leading-snug text-foreground focus:border-primary focus:ring-2 focus:ring-primary/15 focus:outline-none"
          value={draft}
          rows={Math.max(3, draft.split("\n").length)}
          autoFocus
          onClick={(event) => event.stopPropagation()}
          onChange={(event) => setDraft(event.target.value)}
          aria-label={t("editRevision", { anchor })}
        />
      ) : (
        <div className="text-[14px] leading-relaxed text-foreground">
          <InlineDiff segments={segments} />
        </div>
      )}

      {!editing && proposal.rationale && (
        <p className="mt-2 text-[12px] leading-snug text-foreground-muted">
          {proposal.rationale}
        </p>
      )}

      <div
        className="mt-2.5 flex flex-wrap items-center gap-1"
        onClick={(event) => event.stopPropagation()}
      >
        {/*
         * Spec 050 W5 T-27: mobile tap-target audit. All CTAs carry
         * `min-h-[44px] md:min-h-0` so on mobile (`viewport < md`) the
         * button height is ≥44px while desktop stays at the W3 baseline.
         */}
        {outdated ? (
          <button
            type="button"
            className="min-h-[44px] rounded-md border border-border bg-background px-2.5 py-1.5 text-[12px] font-semibold text-foreground hover:bg-background-tertiary md:min-h-0"
            onClick={() => onRerun?.(proposal.paragraphId)}
          >
            ↻ {t("rerun")}
          </button>
        ) : editing ? (
          <>
            <button
              type="button"
              className="min-h-[44px] rounded-md border border-transparent bg-primary px-2.5 py-1.5 text-[12px] font-semibold text-primary-foreground hover:bg-primary-hover md:min-h-0"
              onClick={commitEdit}
            >
              {t("saveAndAccept")}
            </button>
            <button
              type="button"
              className="min-h-[44px] rounded-md border border-transparent bg-transparent px-2.5 py-1.5 text-[12px] font-semibold text-foreground-muted hover:bg-background-tertiary hover:text-foreground md:min-h-0"
              onClick={cancelEdit}
            >
              {tCommon("cancel")}
            </button>
          </>
        ) : applied || ignored ? null : (
          <>
            <button
              type="button"
              className="min-h-[44px] rounded-md border border-transparent bg-primary px-2.5 py-1.5 text-[12px] font-semibold text-primary-foreground hover:bg-primary-hover md:min-h-0"
              onClick={() => onAccept?.(proposal.paragraphId)}
            >
              {t("accept")}
            </button>
            <button
              type="button"
              className="min-h-[44px] rounded-md border border-transparent bg-transparent px-2.5 py-1.5 text-[12px] font-semibold text-foreground-muted hover:bg-background-tertiary hover:text-foreground md:min-h-0"
              onClick={() => onIgnore?.(proposal.paragraphId)}
            >
              {t("ignore")}
            </button>
            <button
              type="button"
              className="min-h-[44px] rounded-md border border-transparent bg-transparent px-2.5 py-1.5 text-[12px] font-semibold text-foreground-muted hover:bg-background-tertiary hover:text-foreground md:min-h-0"
              onClick={startEdit}
              aria-label={t("editAriaLabel")}
            >
              {t("edit")}
            </button>
          </>
        )}
      </div>
    </div>
  );
}
