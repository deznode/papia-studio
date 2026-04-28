/**
 * Baseline storage and comparison for the eval harness.
 *
 * Baselines live at `arkhe/eval/<model>-baseline.json` and are compared
 * against fresh runs to surface regressions.
 *
 * A pair counts as a regression when:
 *   - it newly fails (was passing in baseline, now failing), OR
 *   - its `alupecScore` drops by `ALUPEC_REGRESSION_DELTA` or more.
 *
 * `compareToBaseline` produces a `BaselineDiff`; `renderDiffMarkdown` (in
 * `diff.ts`) turns it into a human-readable report.
 */
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { resolveRepoPath } from "./snapshot";
import type { BaselineDiff, EvalSummary } from "./types";

/** ALUPEC score drop (in points) that counts as a regression. */
export const ALUPEC_REGRESSION_DELTA = 5;

/**
 * Build the absolute path for a model's baseline file.
 * Slashes in model names are replaced with `-` so the filename stays flat.
 */
export function baselinePath(model: string): string {
  const safe = model.replace(/[/\\]/g, "-");
  return resolveRepoPath("arkhe", "eval", `${safe}-baseline.json`);
}

/**
 * Load a baseline for the given model, or return `null` if no baseline exists.
 * Any other read error (corrupt JSON, permission denied) is rethrown.
 */
export async function loadBaseline(model: string): Promise<EvalSummary | null> {
  const path = baselinePath(model);
  let raw: string;
  try {
    raw = await readFile(path, "utf8");
  } catch (e) {
    if (isNotFound(e)) return null;
    throw e;
  }
  return JSON.parse(raw) as EvalSummary;
}

/**
 * Write a summary as the baseline for its model. Creates parent dirs.
 * Returns the path that was written.
 */
export async function writeBaseline(
  model: string,
  summary: EvalSummary
): Promise<string> {
  const path = baselinePath(model);
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, JSON.stringify(summary, null, 2));
  return path;
}

/**
 * Compare a fresh run against a baseline.
 *
 * - `newlyPassing`: pair IDs that were failing in baseline and now pass
 * - `newlyFailing`: pair IDs that were passing in baseline and now fail
 * - `alupecRegressions`: per-pair ALUPEC drops of >= ALUPEC_REGRESSION_DELTA
 * - `hasRegressions`: true when newlyFailing is non-empty OR any ALUPEC
 *   regression is recorded
 *
 * Pairs in the run that are missing from the baseline are treated as having
 * no prior result — they cannot regress, but a fail is still surfaced via
 * the run's own pass/fail count, not via this diff.
 */
export function compareToBaseline(
  baseline: EvalSummary,
  summary: EvalSummary
): BaselineDiff {
  const baselineById = new Map(baseline.pairs.map((p) => [p.id, p]));
  const newlyPassing: string[] = [];
  const newlyFailing: string[] = [];
  const alupecRegressions: BaselineDiff["alupecRegressions"] = [];

  for (const current of summary.pairs) {
    const prior = baselineById.get(current.id);
    if (!prior) continue;

    if (prior.pass && !current.pass) newlyFailing.push(current.id);
    else if (!prior.pass && current.pass) newlyPassing.push(current.id);

    const delta = current.alupecScore - prior.alupecScore;
    if (delta <= -ALUPEC_REGRESSION_DELTA) {
      alupecRegressions.push({
        id: current.id,
        before: prior.alupecScore,
        after: current.alupecScore,
        delta,
      });
    }
  }

  return {
    newlyPassing,
    newlyFailing,
    alupecRegressions,
    hasRegressions: newlyFailing.length > 0 || alupecRegressions.length > 0,
  };
}

function isNotFound(e: unknown): boolean {
  return (
    typeof e === "object" &&
    e !== null &&
    "code" in e &&
    (e as { code?: string }).code === "ENOENT"
  );
}
