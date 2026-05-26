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

export interface LoadConfigOptions {
  /** Absolute path provided via `--config <path>`; overrides walk-up. */
  explicit?: string;
  /** Starting directory for walk-up. Defaults to `process.cwd()`. */
  cwd?: string;
  /** Environment lookup, injected for testability. Defaults to `process.env[k]`. */
  getEnv?: (name: string) => string | undefined;
  /** Absolute path to papia.glossary.json; bypasses glossary walk-up. */
  explicitGlossary?: string;
  /** Absolute path to papia.dictionary.json; bypasses dictionary walk-up. */
  explicitDictionary?: string;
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
   * Project word allowlist loaded from `papia.dictionary.json`. `null` when no
   * dictionary file is reachable from `cwd`. Discovered by an independent
   * walk-up, like the glossary. Feeds the linter's `userWords` suppression.
   */
  userWords: UserWordEntry[] | null;
  /** Absolute path of the dictionary file, or `null` when none was found. */
  dictionarySource: string | null;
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
 */
export async function loadConfig(
  opts: LoadConfigOptions = {}
): Promise<LoadConfigResult> {
  const cwd = opts.cwd ?? process.cwd();
  const getEnv = opts.getEnv ?? ((name: string) => process.env[name]);

  // Glossary discovery is independent of config discovery — surface both in
  // every loadConfig() call so consumers (lint, fix, suggest) can opt in.
  const glossaryResult = await loadProjectGlossary({
    cwd,
    ...(opts.explicitGlossary !== undefined && {
      explicit: opts.explicitGlossary,
    }),
  });

  // Dictionary discovery is likewise independent of config/glossary discovery.
  const dictionaryResult = await loadProjectDictionary({
    cwd,
    ...(opts.explicitDictionary !== undefined && {
      explicit: opts.explicitDictionary,
    }),
  });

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
      userWords: dictionaryResult.userWords,
      dictionarySource: dictionaryResult.source,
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
    userWords: dictionaryResult.userWords,
    dictionarySource: dictionaryResult.source,
  };
}
