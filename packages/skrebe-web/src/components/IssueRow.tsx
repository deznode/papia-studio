"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import type { Annotation, SuggestionCandidate } from "@papia/text-core";
import { SOURCE_LABELS, SOURCE_BADGE_CLASSES } from "@/lib/suggestion-source";

interface IssueRowProps {
  /** The annotation to display */
  annotation: Annotation;
  /** Click handler for navigation */
  onClick: () => void;
  /** Whether this row is currently active/selected */
  isActive?: boolean;
  /** Line number for display (optional) */
  lineNumber?: number;
  /** Suggestion candidates for this annotation */
  candidates?: SuggestionCandidate[];
  /** Whether AI suggestions are currently loading */
  isLoadingAI?: boolean;
  /** Whether AI suggestions have been fetched */
  hasFetchedAI?: boolean;
  /** Request AI suggestions for this annotation */
  onRequestAI?: () => void;
  /** Apply a candidate replacement */
  onApplyCandidate?: (candidate: SuggestionCandidate) => void;
  /** Dismiss/reject this annotation */
  onDismiss?: () => void;
  /** Add flagged word to user dictionary */
  onAddToWordList?: () => void;
  /**
   * Spec 050 T-18: run a single-paragraph proofread for the paragraph this
   * annotation belongs to. Only shown when `onProofreadParagraph` is set
   * (monolingual mount-site) — bilingual editors never surface this.
   */
  onProofreadParagraph?: () => void;
}

/**
 * Trailing row affordances (add-to-dictionary, proofread, dismiss). Hidden
 * until the row is hovered; `self-center` overrides the row's `items-start`,
 * which exists for the severity icon alone.
 */
const HOVER_ACTION =
  "hidden shrink-0 items-center self-center p-1 text-foreground-faint transition-colors group-hover:flex";

/**
 * Format rule_id into human-readable form
 * e.g., "ALUPEC_CALQUE_MAS" -> "Calque Mas"
 */
function formatRuleId(ruleId: string): string {
  // Remove prefix and split by underscore
  const parts = ruleId
    .replace(/^ALUPEC_|^PRESERVATION_|^GLOSSARY_/, "")
    .split("_");
  // Capitalize each part
  return parts.map((p) => p.charAt(0) + p.slice(1).toLowerCase()).join(" ");
}

/**
 * IssueRow - Single issue list item
 *
 * Displays severity dot, message, optional line number, and expandable
 * candidate suggestions. Click row to navigate; click chevron to expand.
 */
export function IssueRow({
  annotation,
  onClick,
  isActive = false,
  lineNumber,
  candidates = [],
  isLoadingAI = false,
  hasFetchedAI = false,
  onRequestAI,
  onApplyCandidate,
  onDismiss,
  onAddToWordList,
  onProofreadParagraph,
}: IssueRowProps) {
  const t = useTranslations("issues");
  const [isExpanded, setIsExpanded] = useState(false);
  const ruleLabel = formatRuleId(annotation.rule_id);

  // Spec 065 FR-003 — expansion is unconditional. It used to be gated on
  // `candidates.length > 0 || (!hasFetchedAI && onRequestAI)`, i.e. on there
  // being something to *suggest* — so the findings with the most to read (long
  // message, no candidates, AI already fetched) were exactly the ones with no
  // chevron. The panel's own affordances stay self-gated below.

  return (
    <div
      className={`border-b border-border/50 last:border-0 ${isActive ? "bg-primary/5" : ""}`}
    >
      {/* Main row — click navigates to issue */}
      <div
        role="button"
        tabIndex={0}
        onClick={onClick}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            onClick();
          }
        }}
        className={`group flex min-h-[52px] cursor-pointer items-start gap-3 px-4 py-2.5 transition-colors ${
          !isActive ? "hover:bg-background-secondary" : ""
        }`}
      >
        {/* Severity shape: circle=error, triangle=warning, square=info */}
        <div
          className="mt-0.5 shrink-0"
          aria-label={t("severityLabel", {
            severity: annotation.severity ?? "info",
          })}
        >
          <SeverityIcon severity={annotation.severity} />
        </div>

        {/* Message and rule name */}
        {/* Spec 065 FR-003 — `truncate` without a `title` meant advice you
            could not finish reading. Hover exposes it; the chevron expands it. */}
        <div className="flex min-w-0 flex-1 flex-col justify-center">
          <p
            className="truncate text-[13px] leading-snug font-medium text-foreground"
            title={annotation.message}
          >
            {annotation.message}
          </p>
          <p
            className="mt-1 truncate text-[11px] font-medium text-foreground-faint"
            title={ruleLabel}
          >
            {ruleLabel}
          </p>
        </div>

        {/* Candidate count badge */}
        {candidates.length > 0 && (
          <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center self-center rounded-full bg-primary/10 text-[10px] font-bold text-primary">
            {candidates.length}
          </span>
        )}

        {/* Line number pill */}
        {lineNumber !== undefined && (
          <span className="inline-flex shrink-0 items-center self-center rounded bg-background-tertiary px-1.5 py-0.5 font-mono text-[10px] text-foreground-muted transition-colors group-hover:bg-primary/10 group-hover:text-primary">
            {lineNumber === 0
              ? t("documentScope")
              : t("lineNumber", { line: lineNumber })}
          </span>
        )}

        {/* Add to dictionary button (visible on hover) */}
        {onAddToWordList && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onAddToWordList();
            }}
            className={`${HOVER_ACTION} hover:text-primary`}
            aria-label={t("addToDictionary")}
            title={t("addToDictionary")}
          >
            <svg
              className="h-3.5 w-3.5"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253"
              />
            </svg>
          </button>
        )}

        {/* Proofread paragraph CTA (visible on hover, monolingual-only — spec 050 T-18) */}
        {onProofreadParagraph && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onProofreadParagraph();
            }}
            className={`${HOVER_ACTION} hover:text-primary`}
            aria-label={t("proofreadParagraph")}
            title={t("proofreadParagraph")}
          >
            <span aria-hidden="true" className="text-[14px] leading-none">
              ✦
            </span>
          </button>
        )}

        {/* Dismiss button (visible on hover) */}
        {onDismiss && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onDismiss();
            }}
            className={`${HOVER_ACTION} hover:text-destructive`}
            aria-label={t("dismiss")}
          >
            <svg
              className="h-3.5 w-3.5"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M6 18L18 6M6 6l12 12"
              />
            </svg>
          </button>
        )}

        {/* Expand/collapse chevron */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setIsExpanded((prev) => !prev);
          }}
          aria-expanded={isExpanded}
          className="flex shrink-0 items-center self-center p-1 text-foreground-muted transition-colors hover:text-foreground"
          aria-label={isExpanded ? t("collapseFinding") : t("expandFinding")}
        >
          <svg
            className={`h-3.5 w-3.5 transition-transform ${isExpanded ? "rotate-180" : ""}`}
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M19 9l-7 7-7-7"
            />
          </svg>
        </button>
      </div>

      {/* Expanded detail: full message first, then any candidates */}
      {isExpanded && (
        <div className="bg-background-secondary/30 px-3 pt-1 pb-2">
          {/* Spec 065 FR-003 — the untruncated message. `title` covers pointer
              users; this is what makes the finding readable on touch and by
              keyboard, where there is no hover. */}
          <p className="px-1 py-1.5 text-[12.5px] leading-relaxed text-foreground">
            {annotation.message}
          </p>
          {candidates.length > 0 ? (
            <p className="px-1 pt-1 pb-0.5 text-[10px] font-bold tracking-wider text-foreground-faint uppercase">
              {t("suggestions")}
            </p>
          ) : null}
          {candidates.map((candidate, i) => (
            <div
              key={`${candidate.source}-${candidate.text}-${i}`}
              className="flex items-center gap-2 py-1"
            >
              <span
                className={`inline-flex shrink-0 items-center rounded px-1.5 py-0.5 text-[9px] font-bold uppercase ${SOURCE_BADGE_CLASSES[candidate.source]}`}
              >
                {SOURCE_LABELS[candidate.source]}
              </span>
              <span className="min-w-0 flex-1 truncate font-mono text-[12px] text-foreground">
                {candidate.text}
              </span>
              {annotation.type === "preservation" ? (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    void navigator.clipboard
                      .writeText(candidate.text)
                      .then(() => {
                        toast.success(t("copied", { text: candidate.text }));
                      });
                  }}
                  className="shrink-0 rounded px-2 py-0.5 text-[10px] font-medium text-foreground-muted transition-colors hover:bg-background-tertiary"
                >
                  {t("copy")}
                </button>
              ) : (
                onApplyCandidate && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onApplyCandidate(candidate);
                    }}
                    className="shrink-0 rounded px-2 py-0.5 text-[10px] font-medium text-primary transition-colors hover:bg-primary/10"
                  >
                    {t("apply")}
                  </button>
                )
              )}
            </div>
          ))}

          {/* Get AI suggestions button */}
          {!hasFetchedAI && !isLoadingAI && onRequestAI && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onRequestAI();
              }}
              className="mt-1 w-full rounded py-1.5 text-center text-[11px] font-medium text-primary transition-colors hover:bg-primary/10"
            >
              {t("getAiSuggestions")}
            </button>
          )}

          {/* Loading state */}
          {isLoadingAI && (
            <div className="flex items-center justify-center gap-2 py-1.5 text-[11px] text-foreground-muted">
              <svg className="h-3 w-3 animate-spin" viewBox="0 0 24 24">
                <circle
                  className="opacity-25"
                  cx="12"
                  cy="12"
                  r="10"
                  stroke="currentColor"
                  strokeWidth="4"
                  fill="none"
                />
                <path
                  className="opacity-75"
                  fill="currentColor"
                  d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                />
              </svg>
              {t("loadingSuggestions")}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/**
 * Severity shape icons for accessibility:
 * - error: filled circle (red)
 * - warning: filled triangle (amber)
 * - info: filled square (blue)
 */
function SeverityIcon({ severity }: { severity: Annotation["severity"] }) {
  switch (severity) {
    case "error":
      return (
        <svg className="h-2.5 w-2.5" viewBox="0 0 10 10" aria-hidden="true">
          <circle cx="5" cy="5" r="5" className="fill-destructive" />
        </svg>
      );
    case "warning":
      return (
        <svg className="h-2.5 w-2.5" viewBox="0 0 10 10" aria-hidden="true">
          <polygon points="5,0 10,10 0,10" className="fill-warning" />
        </svg>
      );
    case "info":
      return (
        <svg className="h-2.5 w-2.5" viewBox="0 0 10 10" aria-hidden="true">
          <rect x="0" y="0" width="10" height="10" className="fill-primary" />
        </svg>
      );
  }
}
