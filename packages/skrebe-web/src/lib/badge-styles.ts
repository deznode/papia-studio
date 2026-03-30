export type BadgeSeverity = "error" | "warning" | "info";

export const BADGE_SEVERITY_STYLES: Record<BadgeSeverity, string> = {
  error: "bg-destructive/15 text-destructive",
  warning: "bg-warning/15 text-warning",
  info: "bg-primary/15 text-primary",
};

export const BADGE_DEFAULT_STYLE =
  "bg-foreground-faint/15 text-foreground-muted";
