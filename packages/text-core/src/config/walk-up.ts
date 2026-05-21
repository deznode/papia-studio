import { existsSync } from "node:fs";
import { dirname, join, resolve } from "node:path";

const CONFIG_FILENAME = "papia.config.json";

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
  let dir = resolve(start);
  while (true) {
    const candidate = join(dir, CONFIG_FILENAME);
    if (existsSync(candidate)) return candidate;
    const parent = dirname(dir);
    if (parent === dir) return null;
    dir = parent;
  }
}
