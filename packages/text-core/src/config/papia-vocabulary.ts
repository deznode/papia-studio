// Pure helpers for `papia.vocabulary.txt` — promoted from vscode-papia per
// ADR-0025 so text-cli, vscode-papia, and skrebe-web can all consume the
// canonical parser/serializer. No `node:*` imports — safe for browser bundles.
// Walk-up file discovery lives in `./walk-up.ts` (Node-only subpath).

import { nanoid } from "nanoid";
import type { UserWordEntry } from "../alupec/index.js";

/** Canonical filename — sentinel for both walk-up and writer. */
export const VOCABULARY_FILENAME = "papia.vocabulary.txt";

/** Banner that vscode-papia writes on first creation; preserved by parser. */
export const VOCABULARY_HEADER =
  "# Papia project vocabulary — Kriolu words recognized in this project.\n" +
  "# Generated and managed by vscode-papia. Manual edits preserved.\n" +
  "# See ADR-0025.\n";

export interface ParsedVocabulary {
  /** Leading `#`-prefixed comment block, lines preserved verbatim (no trailing newline). */
  header: string[];
  /** Remaining non-empty word lines, case preserved (cSpell-compatible). */
  words: Set<string>;
}

const collator = new Intl.Collator("pt", {
  sensitivity: "base",
  usage: "sort",
});

/**
 * Parse a `papia.vocabulary.txt` document. Pure — accepts a string, returns
 * a `{ header, words }` pair. Case is preserved in the `words` Set (cSpell
 * reads case-sensitively for `addWords: true` dictionaries); case-insensitive
 * matching is the consumer's responsibility (the ALUPEC linter's `userWords`
 * chokepoint lowercases on lookup).
 *
 * Format: UTF-8, one word per line. `#`-prefixed lines and blanks are
 * comments / spacing. Trailing whitespace on each line is trimmed.
 *
 * Inline trailing `#` comments (`MicroPython  # Python on microcontrollers`)
 * are stripped from the word but the comment portion is discarded — preserve
 * it as a separate full-line comment if you need it.
 */
export function parseVocabulary(text: string): ParsedVocabulary {
  const header: string[] = [];
  const words = new Set<string>();
  const lines = text.split("\n");

  let headerDone = false;
  for (const rawLine of lines) {
    const line = rawLine.replace(/\s+$/, "");
    if (!headerDone) {
      if (line.startsWith("#")) {
        header.push(line);
        continue;
      }
      if (line === "") continue;
      headerDone = true;
    }
    if (line === "" || line.startsWith("#")) continue;
    // Strip inline trailing `# comment` from word lines so a migrated
    // `MicroPython  # Python on microcontrollers` entry yields `MicroPython`.
    const hashIdx = line.indexOf("#");
    const wordOnly =
      hashIdx > 0 && /\s/.test(line[hashIdx - 1] ?? "")
        ? line.slice(0, hashIdx).replace(/\s+$/, "")
        : line;
    if (wordOnly === "") continue;
    words.add(wordOnly.trim());
  }

  return { header, words };
}

/**
 * Insert `word` into the sorted vocabulary list. Case-insensitive dedup using
 * a locale-aware (pt) collator. Idempotent — returns `{ changed: false }`
 * when the word (or any case variant) is already present.
 *
 * Returns the sorted array so callers can serialize back to disk in stable
 * order. Mutates a copy; the input `Set` is untouched.
 */
export function sortedInsert(
  word: string,
  words: Set<string>
): { changed: boolean; sorted: string[] } {
  const trimmed = word.trim();
  for (const existing of words) {
    if (collator.compare(existing, trimmed) === 0) {
      return { changed: false, sorted: sortWords([...words]) };
    }
  }
  const next = [...words, trimmed];
  return { changed: true, sorted: sortWords(next) };
}

export function sortWords(words: string[]): string[] {
  return [...words].sort((a, b) => collator.compare(a, b));
}

export function serializeVocabulary(header: string[], words: string[]): string {
  const parts: string[] = [];
  for (const line of header) parts.push(line);
  for (const word of words) parts.push(word);
  // Always end with exactly one trailing newline when non-empty.
  return parts.length > 0 ? `${parts.join("\n")}\n` : "";
}

/**
 * Map a parsed vocabulary into the runtime `UserWordEntry[]` the linter's
 * suppression path consumes. Synthetic `id` / `createdAt` so the entry is
 * shape-compatible with hand-curated `UserWordEntry`s from IndexedDB.
 *
 * Uses `source: "imported"` since the entries originate from a project file
 * (parallel to a `papia.dictionary.json` import in the legacy path). The
 * `UserWordEntry.source` discriminator does not currently support a file-path
 * value; downstream observers needing provenance should track the file path
 * separately at the loader layer.
 */
export function vocabularyToUserWordEntries(
  parsed: ParsedVocabulary
): UserWordEntry[] {
  const createdAt = new Date().toISOString();
  const entries: UserWordEntry[] = [];
  for (const word of parsed.words) {
    entries.push({
      id: nanoid(),
      word,
      source: "imported" as const,
      createdAt,
    });
  }
  return entries;
}
