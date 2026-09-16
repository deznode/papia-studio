import type { SuggestionCandidate } from "@papia/text-core";

// Badge labels are copy and resolve from `issues.sources.*` — in `IssueRow`
// directly, and in the CodeMirror tooltip via `useLintTooltipLabels`. Only the
// locale-free styling lives here.

/** Tailwind classes for suggestion source badges */
export const SOURCE_BADGE_CLASSES: Record<
  SuggestionCandidate["source"],
  string
> = {
  tm: "bg-success/15 text-success",
  alupec: "bg-destructive/15 text-destructive",
  glossary: "bg-warning/15 text-warning",
  ai: "bg-primary/15 text-primary",
};
