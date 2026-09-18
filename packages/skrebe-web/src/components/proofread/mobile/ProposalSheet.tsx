/**
 * Spec 050 W5 T-26 — mobile `ProposalSheet`.
 *
 * `BottomSheet` wrapper around `ProposalCard` content. Snap defaults to 50%;
 * expands to 90% (snapTo=10) when a card is selected — driven by the
 * `selectedId` prop. The sheet header carries the count badge + Accept all /
 * Reject all CTAs (≥44px tap targets per FR-009 / T-27). The desktop kbd
 * hint footer (j/k/y/n) is intentionally omitted — mobile is tap-only and
 * NO "Continue on desktop" affordance is shown (FR-009).
 *
 * `onClose` is the non-destructive "hide the sheet" gesture — page wires it
 * to a panel-collapse so the proposal queue survives a backdrop tap.
 * `onRejectAll` is the destructive "discard the run" action and lives
 * behind the explicit "Reject all" header button + ConfirmDialog. (PR #123
 * review fix #6 — desktop's docked-rail ✕ also collapses; both surfaces
 * now share the same semantic.)
 */

"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";

import { BottomSheet } from "@/components/ui/BottomSheet";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { ProofreadRunCta } from "../ProofreadRunCta";
import { ProposalCard, type ProposalCardProps } from "../ProposalCard";
import type {
  ProofreadProposal,
  ProofreadProposalStatus,
} from "@/lib/proofread/types";

export interface ProposalSheetProps {
  open: boolean;
  onClose: () => void;
  proposals: ProofreadProposal[];
  getStatus(paragraphId: string): ProofreadProposalStatus | null;
  anchors: Record<string, string>;
  focusedId?: string | null;
  selectedId?: string | null;
  onAcceptAll: () => void;
  onRejectAll: () => void;
  onAccept?: ProposalCardProps["onAccept"];
  onIgnore?: ProposalCardProps["onIgnore"];
  onEditAndAccept?: ProposalCardProps["onEditAndAccept"];
  onRerun?: ProposalCardProps["onRerun"];
  onSelect?: ProposalCardProps["onSelect"];

  /**
   * PR #123 follow-up #14 — true once a proofread run has completed (any
   * mode). Distinguishes the "never ran" empty state (shows Run-CTA) from
   * the "ran, all clean" state ("All set" copy).
   */
  hasRun?: boolean;

  /** True while a request is in-flight; disables the Run-CTA. */
  isBusy?: boolean;

  /**
   * Called when the user taps the empty-state Run-CTA. Wired by the page
   * to the same whole-document handler as the desktop toolbar.
   */
  onRunWholeDocument?: () => void;
}

const TAP_TARGET = "min-h-[44px]";
const HEADER_BTN =
  "rounded-md px-3 text-[12px] font-semibold text-foreground-muted hover:bg-background-tertiary hover:text-foreground disabled:cursor-not-allowed disabled:opacity-50";

export function ProposalSheet({
  open,
  onClose,
  proposals,
  getStatus,
  anchors,
  focusedId,
  selectedId,
  onAcceptAll,
  onRejectAll,
  onAccept,
  onIgnore,
  onEditAndAccept,
  onRerun,
  onSelect,
  hasRun = false,
  isBusy = false,
  onRunWholeDocument,
}: ProposalSheetProps): React.ReactElement | null {
  const t = useTranslations("proofread");
  const [showRejectConfirm, setShowRejectConfirm] = useState(false);

  if (!open) return null;

  const visibleCount = proposals.length;
  // Expand to 90% (snapTo=10) when a card is selected; default 50%.
  const snapTo = selectedId ? 10 : 50;

  return (
    <>
      <BottomSheet
        open={open}
        onClose={onClose}
        title={t("sheet.title", { count: visibleCount })}
        snapTo={snapTo}
        actions={
          <div className="flex items-center gap-1">
            <button
              type="button"
              className={`${HEADER_BTN} ${TAP_TARGET}`}
              onClick={onAcceptAll}
              disabled={visibleCount === 0}
              aria-label={t("sheet.acceptAllAria")}
            >
              {t("acceptAll")}
            </button>
            <button
              type="button"
              className={`${HEADER_BTN} ${TAP_TARGET}`}
              onClick={() => setShowRejectConfirm(true)}
              disabled={visibleCount === 0}
              aria-label={t("sheet.rejectAllAria")}
            >
              {t("rejectAll")}
            </button>
          </div>
        }
      >
        <div
          className="flex flex-1 flex-col gap-3 overflow-y-auto px-3 py-3"
          data-proofread-sheet-body
        >
          {visibleCount === 0 && !hasRun && onRunWholeDocument ? (
            <ProofreadRunCta isBusy={isBusy} onRun={onRunWholeDocument} />
          ) : visibleCount === 0 ? (
            <div
              className="px-4 py-8 text-center text-[13px] text-foreground-muted italic"
              role="status"
            >
              {t("allSet")}
            </div>
          ) : (
            proposals.map((proposal) => (
              <ProposalCard
                key={proposal.paragraphId}
                proposal={proposal}
                anchor={anchors[proposal.paragraphId] ?? "#?"}
                status={getStatus(proposal.paragraphId)}
                isFocused={focusedId === proposal.paragraphId}
                isSelected={selectedId === proposal.paragraphId}
                onAccept={onAccept}
                onIgnore={onIgnore}
                onEditAndAccept={onEditAndAccept}
                onRerun={onRerun}
                onSelect={onSelect}
              />
            ))
          )}
        </div>
      </BottomSheet>

      {showRejectConfirm && (
        <ConfirmDialog
          title={t("rejectConfirm.title")}
          message={t("rejectConfirm.message")}
          confirmLabel={t("rejectAll")}
          variant="destructive"
          onConfirm={() => {
            setShowRejectConfirm(false);
            onRejectAll();
          }}
          onCancel={() => setShowRejectConfirm(false)}
        />
      )}
    </>
  );
}
