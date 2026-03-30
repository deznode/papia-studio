"use client";

type BadgeSeverity = "error" | "warning" | "info" | "success";

interface IssuesBadgeProps {
  /** Number of issues to display */
  count: number;
  /** Severity determines the badge color scheme */
  severity: BadgeSeverity;
  /** Optional class name for additional styling */
  className?: string;
}

/**
 * IssuesBadge - Pill badge showing issue count with severity-based coloring
 *
 * Used in IssuesPanel header and "Check my Kriolu" button to show counts.
 */
export function IssuesBadge({
  count,
  severity,
  className = "",
}: IssuesBadgeProps) {
  const severityStyles: Record<BadgeSeverity, string> = {
    error: "bg-destructive/10 text-destructive",
    warning: "bg-warning/10 text-warning",
    info: "bg-primary/10 text-primary",
    success: "bg-success/10 text-success",
  };

  return (
    <span
      className={`inline-flex items-center justify-center rounded-full px-1.5 py-0.5 text-[10px] font-bold ${severityStyles[severity]} ${className}`}
    >
      {count}
    </span>
  );
}
