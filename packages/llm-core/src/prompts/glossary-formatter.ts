import type {
  DictionaryContext,
  GlossaryContext,
  UserWordContext,
} from "./types.js";

const GLOSSARY_CHAR_LIMIT = 1500;
const USER_WORDS_CHAR_LIMIT = 800;
export const DICTIONARY_CONTEXT_CHAR_LIMIT = 1000;
const EXAMPLE_CHAR_LIMIT = 60;

const POLICY_LABELS: { key: string; label: string }[] = [
  { key: "must", label: "MUST use" },
  { key: "should", label: "SHOULD use" },
  { key: "avoid", label: "AVOID" },
  // spec 056 / ADR-0028: Kriolu→Kriolu preference. `formatEntry` renders
  // `- "y" → ku` (disfavored → preferred), which reads as "PREFER ... over ...".
  {
    key: "prefer",
    label: "PREFER (replace the disfavored form with the first listed)",
  },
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
    prefer: [],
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

export function truncate(text: string, limit: number): string {
  if (text.length <= limit) return text;
  // Cut at last space before limit to avoid breaking mid-word
  const cutoff = text.lastIndexOf(" ", limit);
  const end = cutoff > 0 ? cutoff : limit;
  return text.slice(0, end) + "...";
}

function truncateExample(value: string): string {
  if (value.length <= EXAMPLE_CHAR_LIMIT) return value;
  return value.slice(0, EXAMPLE_CHAR_LIMIT - 1).trimEnd() + "…";
}

function formatDictionaryRow(entry: {
  headword: string;
  pos?: string;
  english: string;
  example?: string;
}): string {
  const posPart = entry.pos ? ` (${entry.pos})` : "";
  const examplePart = entry.example
    ? ` — ${truncateExample(entry.example)}`
    : "";
  return `- ${entry.headword}${posPart}: ${entry.english}${examplePart}`;
}

/**
 * Format opted-in dictionary collections for prompt injection (spec 049 FR-006).
 *
 * Output shape:
 *
 * ```
 * Peace Corps:
 * - kanta (verb): to sing — N gosta di kanta tudu dia.
 *
 * My Words:
 * - forninya (noun): Small clay oven
 *
 * [+3 more]
 * ```
 *
 * Rules:
 * - Collections are iterated in input order (caller pre-sorts by `createdAt` ASC
 *   so over-budget evictions drop the newest collection's tail first).
 * - Entries within a collection are sorted alphabetically by `headword` for
 *   prompt-cache stability.
 * - Each row uses `headword (pos): english — example`; the `example` is hard-capped
 *   at 60 characters with an ellipsis; the `pos` segment is omitted when absent.
 * - Total block is capped at {@link DICTIONARY_CONTEXT_CHAR_LIMIT} characters. When
 *   truncation occurs, the block ends with `[+N more]` counting all dropped entries
 *   (header lines do not count toward N). Truncation is at the entry boundary —
 *   never mid-row.
 * - Returns an empty string for an empty input array.
 */
export function formatDictionaryContext(
  collections: DictionaryContext[]
): string {
  if (collections.length === 0) return "";

  const limit = DICTIONARY_CONTEXT_CHAR_LIMIT;
  const out: string[] = [];
  let used = 0;
  let droppedEntries = 0;
  let truncated = false;

  for (const coll of collections) {
    const entries = [...coll.entries].sort((a, b) =>
      a.headword.localeCompare(b.headword)
    );
    if (entries.length === 0) continue;

    if (truncated) {
      droppedEntries += entries.length;
      continue;
    }

    const headerLine = `${coll.collection}:`;
    // Header + (at least) the first row must fit; we measure speculatively and
    // commit only when this section adds at least one row. Otherwise, skip the
    // header entirely so we don't emit a dangling collection name.
    const sectionStart = out.length;
    const sep = out.length === 0 ? "" : "\n\n";
    const headerCost = sep.length + headerLine.length;

    let sectionAdded = false;
    let runningCost = headerCost;
    let truncatedHere = false;
    for (let i = 0; i < entries.length; i++) {
      const row = formatDictionaryRow(entries[i]!);
      // 1 char for the row's leading "\n" — for the first row it is part of the
      // compound `${sep}${headerLine}\n${row}` template at line 169 below; for
      // subsequent rows it is the leading "\n" at line 172. Both cost 1.
      const rowCost = 1 + row.length;
      if (used + runningCost + rowCost > limit) {
        truncated = true;
        truncatedHere = true;
        droppedEntries += entries.length - i;
        break;
      }
      if (!sectionAdded) {
        out.push(`${sep}${headerLine}\n${row}`);
        sectionAdded = true;
      } else {
        out.push(`\n${row}`);
      }
      runningCost += rowCost;
    }

    if (sectionAdded) {
      used += runningCost;
    } else if (!truncatedHere && sectionStart === out.length) {
      // Defensive: the for-loop completed without committing any rows AND
      // without recording truncation (only possible if entries was somehow
      // empty after the length>0 guard above). Mark truncation so the marker
      // still fires.
      truncated = true;
      droppedEntries += entries.length;
    }
  }

  let result = out.join("");

  if (truncated && droppedEntries > 0) {
    const marker = `\n\n[+${droppedEntries} more]`;
    // Make space for the marker if needed, evicting whole rows from the tail.
    while (result.length + marker.length > limit && result.length > 0) {
      const lastNewline = result.lastIndexOf("\n");
      if (lastNewline <= 0) {
        result = "";
        break;
      }
      result = result.slice(0, lastNewline).trimEnd();
      droppedEntries += 1;
    }
    // Strip any dangling header-only line ("Collection:") left behind after
    // tail-eviction so we don't emit a header with no body.
    while (/(^|\n)[^\n]+:\s*$/.test(result)) {
      const headerStart = result.lastIndexOf("\n");
      result = headerStart < 0 ? "" : result.slice(0, headerStart).trimEnd();
    }
    const finalMarker = `\n\n[+${droppedEntries} more]`;
    result =
      result.length === 0 ? finalMarker.trimStart() : result + finalMarker;
  }

  return result;
}
