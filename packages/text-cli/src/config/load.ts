import { readFile } from "node:fs/promises";
import {
  DEFAULT_API_KEY_ENV_VAR,
  type PapiaConfig,
  type ProjectGlossary,
  type UserWordEntry,
  parsePapiaConfig,
  resolveApiKey,
} from "@papia/text-core";
import { findConfigUp } from "@papia/text-core/node";
import { loadProjectGlossary } from "./load-glossary.js";
import { loadProjectDictionary } from "./load-dictionary.js";
import { loadProjectVocabulary } from "./load-vocabulary.js";

export interface LoadConfigOptions {
  /** Absolute path provided via `--config <path>`; overrides walk-up. */
  explicit?: string;
  /** Starting directory for walk-up. Defaults to `process.cwd()`. */
  cwd?: string;
  /** Environment lookup, injected for testability. Defaults to `process.env[k]`. */
  getEnv?: (name: string) => string | undefined;
  /** Absolute path to papia.glossary.json; bypasses glossary walk-up. */
  explicitGlossary?: string;
  /**
   * Absolute path to papia.dictionary.json; bypasses dictionary walk-up.
   * Deprecated — prefer `papia.vocabulary.txt` and `explicitVocabulary`.
   */
  explicitDictionary?: string;
  /** Absolute path to papia.vocabulary.txt; bypasses vocabulary walk-up. */
  explicitVocabulary?: string;
}

export interface LoadConfigResult {
  config: PapiaConfig | null;
  apiKey: string | undefined;
  source: string | null;
  /**
   * Project glossary loaded from `papia.glossary.json` (spec 036 W5). `null`
   * when no glossary file is reachable from `cwd`. The walk-up is independent
   * of the config walk-up: a project may have one without the other.
   */
  glossary: ProjectGlossary | null;
  /** Absolute path of the glossary file, or `null` when none was found. */
  glossarySource: string | null;
  /**
   * Merged userWords from `papia.vocabulary.txt` (canonical, ADR-0025) plus the
   * deprecated `papia.dictionary.json`. On case-insensitive collision the
   * vocabulary entry wins (it's the canonical going-forward source). `null`
   * when neither file is reachable from `cwd`. Feeds the linter's `userWords`
   * suppression path.
   */
  userWords: UserWordEntry[] | null;
  /**
   * Absolute path of `papia.dictionary.json` (deprecated), or `null` when none
   * was found. When set, the caller should surface the deprecation warning
   * exposed via `deprecationWarnings`.
   */
  dictionarySource: string | null;
  /** Absolute path of `papia.vocabulary.txt`, or `null` when none was found. */
  vocabularySource: string | null;
  /**
   * Human-readable deprecation hints accumulated during load. Empty when no
   * deprecated files were touched. Callers decide where to surface (stderr
   * for the CLI; OutputChannel for vscode-papia; UI toast for skrebe-web).
   * Each entry is a single line, no trailing newline.
   */
  deprecationWarnings: string[];
}

/**
 * Merge two userWord arrays, deduplicating by case-insensitive `word`. The
 * first argument wins on collision — callers pass vocabulary first so it
 * supersedes the deprecated dictionary per ADR-0025.
 */
function mergeUserWords(
  primary: UserWordEntry[] | null,
  secondary: UserWordEntry[] | null
): UserWordEntry[] | null {
  if (!primary && !secondary) return null;
  if (!primary) return secondary;
  if (!secondary) return primary;
  const seen = new Set<string>();
  const merged: UserWordEntry[] = [];
  for (const entry of primary) {
    const key = entry.word.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    merged.push(entry);
  }
  for (const entry of secondary) {
    const key = entry.word.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    merged.push(entry);
  }
  return merged;
}

/**
 * Discover, parse, and bridge the `papia.config.json` for a CLI invocation.
 *
 * - When `explicit` is set: load from that exact path; missing file throws.
 * - Else: walk up from `cwd` looking for `papia.config.json`; missing is OK.
 *
 * On parse/schema failure throws an Error with a clear message. The caller
 * (e.g. `suggest` command) is responsible for mapping these to exit code 2.
 *
 * The returned `apiKey` follows `resolveApiKey()` precedence; `undefined`
 * means no strategy yielded a key, which is OK for `lint`/`fix` but a fatal
 * error for `suggest`.
 *
 * Vocabulary + dictionary loading happens independently and in parallel with
 * config/glossary — surfacing both files lets consumers honor whichever (or
 * both) are present without re-walking. Per ADR-0025, vocabulary supersedes
 * dictionary on case-insensitive collision; when only the deprecated
 * dictionary is found, a deprecation warning is appended to
 * `deprecationWarnings`.
 */
export async function loadConfig(
  opts: LoadConfigOptions = {}
): Promise<LoadConfigResult> {
  const cwd = opts.cwd ?? process.cwd();
  const getEnv = opts.getEnv ?? ((name: string) => process.env[name]);

  const glossaryResult = await loadProjectGlossary({
    cwd,
    ...(opts.explicitGlossary !== undefined && {
      explicit: opts.explicitGlossary,
    }),
  });

  const vocabularyResult = await loadProjectVocabulary({
    cwd,
    ...(opts.explicitVocabulary !== undefined && {
      explicit: opts.explicitVocabulary,
    }),
  });

  const dictionaryResult = await loadProjectDictionary({
    cwd,
    ...(opts.explicitDictionary !== undefined && {
      explicit: opts.explicitDictionary,
    }),
  });

  const userWords = mergeUserWords(
    vocabularyResult.userWords,
    dictionaryResult.userWords
  );

  const deprecationWarnings: string[] = [];
  if (dictionaryResult.source !== null) {
    const migrationHint =
      vocabularyResult.source !== null
        ? ` (vocabulary.txt at ${vocabularyResult.source} is canonical; vocabulary entries take precedence)`
        : ` (migrate to papia.vocabulary.txt — one Kriolu word per line, sorted)`;
    deprecationWarnings.push(
      `papia.dictionary.json at ${dictionaryResult.source} is deprecated by ADR-0025 and will be removed in a future release${migrationHint}.`
    );
  }

  const source = opts.explicit ?? findConfigUp(cwd);
  if (!source) {
    // No config file anywhere — fall back to provider-default env vars so a
    // developer who already exported e.g. GOOGLE_GENERATIVE_AI_API_KEY does
    // not need to author a config file. resolveApiKey() requires a parsed
    // config object, so we can't reuse it here; replicate its precedence
    // (google → anthropic → openai) directly.
    const apiKey =
      getEnv(DEFAULT_API_KEY_ENV_VAR.google) ??
      getEnv(DEFAULT_API_KEY_ENV_VAR.anthropic) ??
      getEnv(DEFAULT_API_KEY_ENV_VAR.openai);
    return {
      config: null,
      apiKey,
      source: null,
      glossary: glossaryResult.glossary,
      glossarySource: glossaryResult.source,
      userWords,
      dictionarySource: dictionaryResult.source,
      vocabularySource: vocabularyResult.source,
      deprecationWarnings,
    };
  }

  let raw: string;
  try {
    raw = await readFile(source, "utf8");
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    throw new Error(
      `Failed to read papia.config.json at ${source}: ${message}`
    );
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    throw new Error(
      `Invalid JSON in papia.config.json at ${source}: ${message}`
    );
  }

  const result = parsePapiaConfig(parsed);
  if (!result.ok) {
    const issues = result.issues
      .map((i) => `${i.path.join(".") || "(root)"}: ${i.message}`)
      .join("; ");
    throw new Error(
      `Schema error in papia.config.json at ${source}: ${issues}`
    );
  }

  const apiKey = await resolveApiKey(result.value, { getEnv });
  return {
    config: result.value,
    apiKey,
    source,
    glossary: glossaryResult.glossary,
    glossarySource: glossaryResult.source,
    userWords,
    dictionarySource: dictionaryResult.source,
    vocabularySource: vocabularyResult.source,
    deprecationWarnings,
  };
}
