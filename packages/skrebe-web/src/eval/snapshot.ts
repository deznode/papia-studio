import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import type { EvalSummary } from "./types";

/**
 * Resolve a path relative to the repository root from within `packages/skrebe-web`.
 * The runner CLI runs with cwd = `packages/skrebe-web`, so the repo root is
 * two directories up.
 */
export function resolveRepoPath(...segments: string[]): string {
  return resolve(process.cwd(), "..", "..", ...segments);
}

/**
 * Filesystem-safe ISO-ish timestamp (colons replaced with dashes).
 * Example: `2026-04-27T17-42-13-456Z`
 */
export function timestampForFilename(date = new Date()): string {
  return date.toISOString().replace(/:/g, "-");
}

/**
 * Build the absolute path for a per-run snapshot file.
 */
export function snapshotPath(model: string, isoTs: string): string {
  return resolveRepoPath("arkhe", "eval", "runs", `${model}-${isoTs}.json`);
}

export async function writeSnapshot(
  model: string,
  summary: EvalSummary
): Promise<string> {
  const isoTs = timestampForFilename(new Date(summary.generatedAt));
  const out = snapshotPath(model, isoTs);
  await mkdir(dirname(out), { recursive: true });
  await writeFile(out, JSON.stringify(summary, null, 2));
  return out;
}

export async function readSnapshot(path: string): Promise<EvalSummary> {
  const raw = await readFile(path, "utf8");
  return JSON.parse(raw) as EvalSummary;
}

/**
 * Load the golden pairs JSON from the repo. Path is relative to cwd
 * (`packages/skrebe-web`), so the file lives at `e2e/llm-regression/golden-pairs.json`.
 */
export async function loadGoldenPairsRaw(): Promise<string> {
  const path = join(
    process.cwd(),
    "e2e",
    "llm-regression",
    "golden-pairs.json"
  );
  return readFile(path, "utf8");
}
