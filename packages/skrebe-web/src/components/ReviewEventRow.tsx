"use client";

import type { ReviewEvent } from "@papia/text-core";
import { useTranslations } from "next-intl";
import { useLocaleFormat } from "@/hooks/useLocaleFormat";

interface ReviewEventRowProps {
  event: ReviewEvent;
}

/**
 * Spec 059 — proofread accept/ignore emit `ReviewEvent`s with this payload
 * shape (see `lib/proofread/correction-stats.ts`). `event.segmentId` on
 * these is a `paragraphId` (`hash:offset`), not a real `Segment.id`, so it
 * must not render through the generic "segment" label/pill below.
 */
function isReviewCorrectionData(
  data: Record<string, unknown>
): data is { kind: "review-correction"; before: string; after: string } {
  return (
    data.kind === "review-correction" &&
    typeof data.before === "string" &&
    typeof data.after === "string"
  );
}

/** Color mapping for event type dots */
const DOT_COLORS: Record<ReviewEvent["type"], string> = {
  approved: "bg-success",
  generated: "bg-primary",
  edited: "bg-warning",
  rejected: "bg-destructive",
  created: "bg-foreground-faint",
  accepted: "bg-foreground-faint",
};

/** Left border accent colors per event type */
const ACCENT_CLASSES: Record<ReviewEvent["type"], string> = {
  approved: "border-l-2 border-l-success",
  generated: "border-l-2 border-l-primary",
  edited: "border-l-2 border-l-warning",
  rejected: "border-l-2 border-l-destructive",
  created: "border-l-2 border-l-foreground-faint",
  accepted: "border-l-2 border-l-foreground-faint",
};

/**
 * Primary one-line description.
 *
 * Takes the translator rather than reading a module-scope record: a `const`
 * holding these strings would be evaluated once per process and freeze the
 * first-seen locale for every later request (spec 070 FR-003).
 */
function getPrimaryDescription(
  event: ReviewEvent,
  t: (key: string, values?: Record<string, string>) => string
): string {
  const data = event.data ?? {};
  if (isReviewCorrectionData(data)) {
    return event.type === "approved"
      ? t("correctionAccepted")
      : t("correctionRejected");
  }
  switch (event.type) {
    case "created":
      return t("documentCreated");
    case "generated":
      return data.model
        ? t("generatedVia", { model: String(data.model) })
        : t("translationGenerated");
    case "accepted":
      return t("appliedFix");
    case "rejected":
      return data.ruleId
        ? t("dismissedRule", { rule: String(data.ruleId) })
        : t("dismissedSuggestion");
    case "edited":
      return t("segmentEdited");
    case "approved":
      return t("segmentApproved");
    default:
      return event.type;
  }
}

/** Secondary detail line — returns null when nothing extra to show */
function getSecondaryDetail(event: ReviewEvent): string | null {
  const data = event.data ?? {};
  if (isReviewCorrectionData(data)) {
    return `${data.before} → ${data.after}`;
  }
  if (event.type === "accepted" && data.original && data.replacement) {
    return `${data.original} → ${data.replacement}`;
  }
  return null;
}

export function ReviewEventRow({ event }: ReviewEventRowProps) {
  const t = useTranslations("reviewEvent");
  const format = useLocaleFormat();
  const secondaryDetail = getSecondaryDetail(event);
  // `segmentId` on a review-correction event is a `paragraphId`, not a real
  // `Segment.id` — never render it through the segment pill/copy affordance.
  const showSegmentPill =
    Boolean(event.segmentId) && !isReviewCorrectionData(event.data ?? {});

  return (
    <div
      className={`group flex min-h-10 items-start gap-3 border-b border-border/50 px-4 transition-colors last:border-0 hover:bg-background-secondary ${ACCENT_CLASSES[event.type]}`}
    >
      {/* Type-colored dot */}
      <div className="mt-3.5 shrink-0">
        <div className={`size-2 rounded-full ${DOT_COLORS[event.type]}`} />
      </div>

      {/* Main content column */}
      <div className="flex min-w-0 flex-1 flex-col justify-center py-2.5">
        {/* Type badge + primary description */}
        <div className="flex items-baseline gap-1.5 leading-tight">
          <span className="shrink-0 text-[9px] font-bold tracking-wider text-foreground-faint uppercase">
            {t(`types.${event.type}`)}
          </span>
          <p className="truncate text-[12px] font-medium text-foreground">
            {getPrimaryDescription(event, t)}
          </p>
        </div>

        {/* Secondary detail: original → replacement for accepted events */}
        {secondaryDetail && (
          <p className="mt-0.5 truncate font-mono text-[11px] text-foreground-muted">
            {secondaryDetail}
          </p>
        )}

        {/* Timestamp + segment pill */}
        <div className="mt-0.5 flex items-center gap-1.5">
          <span className="text-[10px] text-foreground-faint">
            {/* Intl.RelativeTimeFormat over the kea → pt-CV chain, replacing
                the hand-built "m ago" / "h ago" / "d ago" suffix table that
                could only ever produce English (T-09). */}
            {format.relativeTime(event.timestamp)}
          </span>
          {showSegmentPill && (
            <span className="rounded bg-background-tertiary px-1.5 py-0.5 font-mono text-[10px] leading-none text-foreground-muted">
              #{event.segmentId!.slice(0, 6)}
            </span>
          )}
        </div>
      </div>

      {/* Hover-revealed copy action */}
      {showSegmentPill && (
        <button
          type="button"
          onClick={() => navigator.clipboard.writeText(event.segmentId!)}
          className="hidden shrink-0 items-center self-center p-1 text-foreground-faint transition-colors group-hover:flex hover:text-foreground-muted"
          aria-label={t("copySegmentId")}
          title={t("copySegmentId")}
        >
          <svg
            className="h-3 w-3"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z"
            />
          </svg>
        </button>
      )}
    </div>
  );
}
