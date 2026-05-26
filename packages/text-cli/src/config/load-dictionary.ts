import { readFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import {
  type UserWordEntry,
  parsePapiaDictionary,
  toUserWordEntries,
} from "@papia/text-core";

const DICTIONARY_FILENAME = "papia.dictionary.json";

/**
 * Walk up from `start` toward the filesystem root, returning the absolute path
 * of the first `papia.dictionary.json` found, or `null` if none exists.
 *
 * Mirrors `findGlossaryUp()` — discovery is independent of config/glossary, so
 * a project may carry a dictionary without either.
 */
export function findDictionaryUp(start: string): string | null {
  let dir = resolve(start);
  while (true) {
    const candidate = join(dir, DICTIONARY_FILENAME);
    if (existsSync(candidate)) return candidate;
    const parent = dirname(dir);
    if (parent === dir) return null;
    dir = parent;
  }
}

export interface LoadProjectDictionaryOptions {
  /** Absolute path provided via flag; bypasses walk-up. */
  explicit?: string;
  /** Starting directory for walk-up. Defaults to `process.cwd()`. */
  cwd?: string;
}

export interface LoadProjectDictionaryResult {
  /** Mapped user-word entries, or `null` when no dictionary was found. */
  userWords: UserWordEntry[] | null;
  /** Absolute path of the file that produced the entries, or `null`. */
  source: string | null;
}

/**
 * Discover, parse, and map the project's `papia.dictionary.json` into the
 * `UserWordEntry[]` the linter's suppression path consumes.
 *
 * - When `explicit` is set: load from that exact path; missing file throws.
 * - Else: walk up from `cwd`; missing is OK (returns `{ userWords: null, source: null }`).
 *
 * Parse / schema failures throw an `Error` with a Zod-issue summary; the caller
 * maps these to a user-facing exit code.
 */
export async function loadProjectDictionary(
  opts: LoadProjectDictionaryOptions = {}
): Promise<LoadProjectDictionaryResult> {
  const cwd = opts.cwd ?? process.cwd();
  const source = opts.explicit ?? findDictionaryUp(cwd);
  if (!source) {
    return { userWords: null, source: null };
  }

  let raw: string;
  try {
    raw = await readFile(source, "utf8");
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    throw new Error(
      `Failed to read papia.dictionary.json at ${source}: ${message}`
    );
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    throw new Error(
      `Invalid JSON in papia.dictionary.json at ${source}: ${message}`
    );
  }

  const result = parsePapiaDictionary(parsed);
  if (!result.ok) {
    const issues = result.issues
      .map((i) => `${i.path.join(".") || "(root)"}: ${i.message}`)
      .join("; ");
    throw new Error(
      `Schema error in papia.dictionary.json at ${source}: ${issues}`
    );
  }

  return { userWords: toUserWordEntries(result.value), source };
}
