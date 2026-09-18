/**
 * ProofreadRunCta — shared empty-state CTA mounted inside the desktop
 * ProposalRail body and the mobile ProposalSheet body when the user opens
 * the Proofread panel before any run has fired.
 *
 * PR #123 follow-up #14: prior behavior gated the mobile sheet on
 * `pendingIds.length > 0`, so tapping the bottom-tab Proofread icon was a
 * no-op when nothing had been queued yet. The panel now opens on
 * `activeRightPanel === "proofread"` and surfaces this CTA so the tap
 * actually starts work — mirroring how Glossary / Dictionary / History
 * always open and host their own actions.
 */

"use client";

import { Sparkles } from "lucide-react";
import { useTranslations } from "next-intl";

export interface ProofreadRunCtaProps {
  isBusy: boolean;
  onRun: () => void;
}

export function ProofreadRunCta({
  isBusy,
  onRun,
}: ProofreadRunCtaProps): React.ReactElement {
  const t = useTranslations("proofread.runCta");
  return (
    <div
      className="flex flex-col items-center gap-3 px-4 py-10 text-center"
      data-proofread-run-cta
    >
      <Sparkles className="h-6 w-6 text-foreground-faint" aria-hidden="true" />
      <p className="max-w-[26ch] text-[13px] text-foreground-muted">
        {t("body")}
      </p>
      <button
        type="button"
        onClick={onRun}
        disabled={isBusy}
        className="min-h-[44px] rounded-md bg-primary px-3 py-1.5 text-[13px] font-semibold text-primary-foreground hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-50 md:min-h-0"
      >
        {isBusy ? t("running") : t("run")}
      </button>
    </div>
  );
}
