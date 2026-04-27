/**
 * Render a `BaselineDiff` as a markdown regression report.
 *
 * The report has a header (commit, branch, model, timestamp), three sections
 * (newly passing, newly failing, ALUPEC regressions), and a one-line summary
 * footer. Sections with no entries are omitted.
 */
import { ALUPEC_REGRESSION_DELTA } from "./baseline";
import type { BaselineDiff, EvalSummary } from "./types";

export function renderDiffMarkdown(
  diff: BaselineDiff,
  summary: EvalSummary
): string {
  const lines: string[] = [];

  lines.push(`# Eval regression report`);
  lines.push("");
  lines.push(`- **Model:** \`${summary.model}\``);
  lines.push(`- **Commit:** ${summary.commit}`);
  lines.push(`- **Branch:** ${summary.branch}`);
  lines.push(`- **Generated:** ${summary.generatedAt}`);
  lines.push(
    `- **Pass rate:** ${summary.passCount}/${summary.totalPairs} (${summary.failCount} failing)`
  );
  lines.push("");

  lines.push(`## Newly failing (${diff.newlyFailing.length})`);
  if (diff.newlyFailing.length === 0) lines.push("_none_");
  else for (const id of diff.newlyFailing) lines.push(`- ${id}`);
  lines.push("");

  lines.push(`## Newly passing (${diff.newlyPassing.length})`);
  if (diff.newlyPassing.length === 0) lines.push("_none_");
  else for (const id of diff.newlyPassing) lines.push(`- ${id}`);
  lines.push("");

  lines.push(
    `## ALUPEC regressions (drop ≥ ${ALUPEC_REGRESSION_DELTA} points) (${diff.alupecRegressions.length})`
  );
  if (diff.alupecRegressions.length === 0) {
    lines.push("_none_");
  } else {
    lines.push("| Pair | Before | After | Δ |");
    lines.push("|------|--------|-------|---|");
    for (const r of diff.alupecRegressions) {
      lines.push(`| ${r.id} | ${r.before} | ${r.after} | ${r.delta} |`);
    }
  }
  lines.push("");

  const verdict = diff.hasRegressions
    ? "REGRESSIONS DETECTED"
    : "no regressions";
  lines.push(`**Summary:** ${verdict}.`);
  lines.push("");

  return lines.join("\n");
}
