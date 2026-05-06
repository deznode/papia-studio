import { readFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { type ProjectGlossary, parsePapiaGlossary } from "@papia/text-core";

const GLOSSARY_FILENAME = "papia.glossary.json";

/**
 * Walk up from `start` toward the filesystem root, returning the absolute
 * path of the first `papia.glossary.json` found, or `null` if none exists.
 *
 * Mirrors `findConfigUp()` semantics (see `walk-up.ts`) but is independent —
 * a project may carry a glossary without a `papia.config.json`, and vice
 * versa, so each artifact is discovered on its own.
 */
export function findGlossaryUp(start: string): string | null {
  let dir = resolve(start);
  while (true) {
    const candidate = join(dir, GLOSSARY_FILENAME);
    if (existsSync(candidate)) return candidate;
    const parent = dirname(dir);
    if (parent === dir) return null;
    dir = parent;
  }
}

export interface LoadProjectGlossaryOptions {
  /** Absolute path provided via flag; bypasses walk-up. */
  explicit?: string;
  /** Starting directory for walk-up. Defaults to `process.cwd()`. */
  cwd?: string;
}

export interface LoadProjectGlossaryResult {
  glossary: ProjectGlossary | null;
  /** Absolute path of the file that produced the glossary, or `null`. */
  source: string | null;
}

/**
 * Discover, parse, and surface the project's `papia.glossary.json`.
 *
 * - When `explicit` is set: load from that exact path; missing file throws.
 * - Else: walk up from `cwd`; missing is OK (returns `{ glossary: null, source: null }`).
 *
 * Parse / schema failures throw an `Error` with a Zod-issue summary. The
 * caller is responsible for mapping these to a user-facing exit code.
 */
export async function loadProjectGlossary(
  opts: LoadProjectGlossaryOptions = {},
): Promise<LoadProjectGlossaryResult> {
  const cwd = opts.cwd ?? process.cwd();
  const source = opts.explicit ?? findGlossaryUp(cwd);
  if (!source) {
    return { glossary: null, source: null };
  }

  let raw: string;
  try {
    raw = await readFile(source, "utf8");
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    throw new Error(
      `Failed to read papia.glossary.json at ${source}: ${message}`,
    );
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    throw new Error(
      `Invalid JSON in papia.glossary.json at ${source}: ${message}`,
    );
  }

  const result = parsePapiaGlossary(parsed);
  if (!result.ok) {
    const issues = result.issues
      .map((i) => `${i.path.join(".") || "(root)"}: ${i.message}`)
      .join("; ");
    throw new Error(
      `Schema error in papia.glossary.json at ${source}: ${issues}`,
    );
  }

  return { glossary: result.value, source };
}
