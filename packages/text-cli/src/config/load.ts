import { readFile } from "node:fs/promises";
import {
  type PapiaConfig,
  parsePapiaConfig,
  resolveApiKey,
} from "@papia/text-core";
import { findConfigUp } from "./walk-up.js";

export interface LoadConfigOptions {
  /** Absolute path provided via `--config <path>`; overrides walk-up. */
  explicit?: string;
  /** Starting directory for walk-up. Defaults to `process.cwd()`. */
  cwd?: string;
  /** Environment lookup, injected for testability. Defaults to `process.env[k]`. */
  getEnv?: (name: string) => string | undefined;
}

export interface LoadConfigResult {
  config: PapiaConfig | null;
  apiKey: string | undefined;
  source: string | null;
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
  opts: LoadConfigOptions = {},
): Promise<LoadConfigResult> {
  const cwd = opts.cwd ?? process.cwd();
  const getEnv = opts.getEnv ?? ((name: string) => process.env[name]);

  const source = opts.explicit ?? findConfigUp(cwd);
  if (!source) {
    return { config: null, apiKey: undefined, source: null };
  }

  let raw: string;
  try {
    raw = await readFile(source, "utf8");
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    throw new Error(`Failed to read papia.config.json at ${source}: ${message}`);
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    throw new Error(
      `Invalid JSON in papia.config.json at ${source}: ${message}`,
    );
  }

  const result = parsePapiaConfig(parsed);
  if (!result.ok) {
    const issues = result.issues
      .map((i) => `${i.path.join(".") || "(root)"}: ${i.message}`)
      .join("; ");
    throw new Error(
      `Schema error in papia.config.json at ${source}: ${issues}`,
    );
  }

  const apiKey = await resolveApiKey(result.value, { getEnv });
  return { config: result.value, apiKey, source };
}
