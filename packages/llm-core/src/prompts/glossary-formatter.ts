import type { GlossaryContext, UserWordContext } from "./types.js";

const GLOSSARY_CHAR_LIMIT = 1500;
const USER_WORDS_CHAR_LIMIT = 800;

const POLICY_LABELS: { key: string; label: string }[] = [
  { key: "must", label: "MUST use" },
  { key: "should", label: "SHOULD use" },
  { key: "avoid", label: "AVOID" },
];

/**
 * Format glossary entries grouped by policy for prompt injection.
 * Sorted alphabetically within each group for cache stability.
 * Truncated to GLOSSARY_CHAR_LIMIT characters.
 */
export function formatGlossary(entries: GlossaryContext[]): string {
  if (entries.length === 0) return "";

  const grouped: Record<string, GlossaryContext[]> = {
    must: [],
    should: [],
    avoid: [],
  };

  for (const entry of entries) {
    grouped[entry.policy]?.push(entry);
  }

  // Sort alphabetically by source within each group
  for (const group of Object.values(grouped)) {
    group.sort((a, b) => a.source.localeCompare(b.source));
  }

  const sections: string[] = [];

  for (const { key, label } of POLICY_LABELS) {
    const entries = grouped[key];
    if (entries && entries.length > 0) {
      sections.push(`${label}:\n${entries.map(formatEntry).join("\n")}`);
    }
  }

  const result = sections.join("\n\n");
  return truncate(result, GLOSSARY_CHAR_LIMIT);
}

function formatEntry(entry: GlossaryContext): string {
  const targets = entry.targets.join(", ");
  const ctx = entry.context ? ` (${entry.context})` : "";
  return `- "${entry.source}" → ${targets}${ctx}`;
}

/**
 * Format user words as a pipe-separated list for prompt injection.
 * Sorted alphabetically for cache stability.
 * Truncated to USER_WORDS_CHAR_LIMIT characters.
 */
export function formatUserWords(words: UserWordContext[]): string {
  if (words.length === 0) return "";

  const sorted = words.map((w) => w.word).sort((a, b) => a.localeCompare(b));

  const result = sorted.join(" | ");
  return truncate(result, USER_WORDS_CHAR_LIMIT);
}

function truncate(text: string, limit: number): string {
  if (text.length <= limit) return text;
  // Cut at last space before limit to avoid breaking mid-word
  const cutoff = text.lastIndexOf(" ", limit);
  const end = cutoff > 0 ? cutoff : limit;
  return text.slice(0, end) + "...";
}
