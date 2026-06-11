import { readFile } from "node:fs/promises";
import {
  type UserWordEntry,
  parseVocabulary,
  vocabularyToUserWordEntries,
} from "@papia/text-core";
import { findVocabularyUp } from "@papia/text-core/node";

export interface LoadProjectVocabularyOptions {
  /** Absolute path provided via flag; bypasses walk-up. */
  explicit?: string;
  /** Starting directory for walk-up. Defaults to `process.cwd()`. */
  cwd?: string;
}

export interface LoadProjectVocabularyResult {
  /** Mapped user-word entries, or `null` when no vocabulary file was found. */
  userWords: UserWordEntry[] | null;
  /** Absolute path of the file that produced the entries, or `null`. */
  source: string | null;
}

/**
 * Discover, parse, and map the project's `papia.vocabulary.txt` into the
 * `UserWordEntry[]` the linter's suppression path consumes. Mirrors
 * `loadProjectDictionary()` for the deprecated `papia.dictionary.json`.
 *
 * - When `explicit` is set: load from that exact path; missing file throws.
 * - Else: walk up from `cwd`; missing is OK (returns `{ userWords: null }`).
 *
 * Read errors throw; parse cannot fail in v1 (any text input is structurally
 * valid — `#`-prefixed lines become comments, blanks are skipped).
 *
 * Canonical per ADR-0025 — see that ADR for the rationale on superseding
 * `papia.dictionary.json`.
 */
export async function loadProjectVocabulary(
  opts: LoadProjectVocabularyOptions = {}
): Promise<LoadProjectVocabularyResult> {
  const cwd = opts.cwd ?? process.cwd();
  const source = opts.explicit ?? findVocabularyUp(cwd);
  if (!source) {
    return { userWords: null, source: null };
  }

  let raw: string;
  try {
    raw = await readFile(source, "utf8");
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    throw new Error(
      `Failed to read papia.vocabulary.txt at ${source}: ${message}`
    );
  }

  const parsed = parseVocabulary(raw);
  return { userWords: vocabularyToUserWordEntries(parsed), source };
}
