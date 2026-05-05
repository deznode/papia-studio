import { existsSync } from "node:fs";
import { dirname, join, resolve } from "node:path";

const CONFIG_FILENAME = "papia.config.json";

/**
 * Walk up from `start` toward the filesystem root, returning the absolute
 * path of the first `papia.config.json` found, or `null` if none exists.
 * Stops at the filesystem root.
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
