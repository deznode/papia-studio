import { existsSync } from "node:fs";
import { dirname, join, resolve } from "node:path";

const CONFIG_FILENAME = "papia.config.json";
const VOCABULARY_FILENAME = "papia.vocabulary.txt";

/**
 * Walk up from `start` toward the filesystem root, returning the absolute
 * path of the first match for `filename`, or `null` if none exists. Stops at
 * the filesystem root.
 *
 * Internal helper — public entry points (`findConfigUp`, `findVocabularyUp`)
 * pin `filename` for type safety and discoverability. ADR-0014 had noted that
 * parameterizing was YAGNI; ADR-0025 reintroduces this single shared helper
 * because we now have two callers (config + vocabulary) and the duplicated
 * walk loop was getting tedious to keep in sync.
 */
function walkUp(start: string, filename: string): string | null {
  let dir = resolve(start);
  while (true) {
    const candidate = join(dir, filename);
    if (existsSync(candidate)) return candidate;
    const parent = dirname(dir);
    if (parent === dir) return null;
    dir = parent;
  }
}

/**
 * Walk up from `start` toward the filesystem root, returning the absolute
 * path of the first `papia.config.json` found, or `null` if none exists.
 * Stops at the filesystem root.
 *
 * Uses `node:fs.existsSync`. Consumers in environments without `node:fs`
 * (web extension host, vscode.dev) cannot call this directly — callers
 * must guard. Desktop and Remote-SSH / dev-containers are fine because the
 * extension host runs the consuming code in a Node environment.
 *
 * Callers that need a tighter trust boundary (e.g. the VS Code extension)
 * should cap or gate the resolved path themselves — this function is a
 * raw, pure walk and intentionally does no policy filtering.
 */
export function findConfigUp(start: string): string | null {
  return walkUp(start, CONFIG_FILENAME);
}

/**
 * Walk up from `start` toward the filesystem root, returning the absolute
 * path of the first `papia.vocabulary.txt` found, or `null` if none exists.
 *
 * Companion to `findConfigUp`. Discovery is independent — a project may
 * carry a vocabulary file without a `papia.config.json`, or vice versa.
 * Same trust-boundary caveat applies; callers must gate workspace trust
 * before honoring a discovered path.
 */
export function findVocabularyUp(start: string): string | null {
  return walkUp(start, VOCABULARY_FILENAME);
}
