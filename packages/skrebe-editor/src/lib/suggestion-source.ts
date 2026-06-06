import type { SuggestionCandidate } from "@papia/text-core";

/** Badge label for each suggestion source type */
export const SOURCE_LABELS: Record<SuggestionCandidate["source"], string> = {
  tm: "Memory",
  alupec: "ALUPEC",
  glossary: "Glossary",
  ai: "AI",
};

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
