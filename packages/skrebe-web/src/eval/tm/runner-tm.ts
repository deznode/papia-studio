/**
 * Translation Memory eval CLI (TM Phase 0).
 *
 * Unlike `pnpm eval` / `pnpm eval:proofread`, this harness is **pure and
 * offline** — `tmLookup` is deterministic and needs no dev server or LLM. It:
 *
 *   1. Sweeps the fuzzy threshold over the query set → recall / precision / band
 *      distribution at each threshold, plus a per-perturbation-kind breakdown.
 *   2. Compares paragraph-level vs sentence-level reuse over the multi-sentence
 *      cases → the Tokenizer (Theme 10) ROI number.
 *
 * Writes a markdown report under `arkhe/eval/runs/tm-<timestamp>.md` and prints
 * a summary to stdout. Run via `pnpm -C packages/skrebe-web eval:tm`.
 */
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";

import { resolveRepoPath, timestampForFilename } from "../snapshot";
import { compareSegmentation, runThreshold, toEntry } from "./score-tm";
import type {
  TMEvalCases,
  TMQueryOutcome,
  TMSegmentationComparison,
  TMThresholdMetrics,
} from "./types";

const THRESHOLDS = [0.7, 0.75, 0.85, 0.95];
const SEGMENTATION_THRESHOLD = 0.75;

async function loadCases(): Promise<TMEvalCases> {
  const path = resolveRepoPath(
    "packages",
    "skrebe-web",
    "src",
    "eval",
    "tm",
    "cases.json"
  );
  return JSON.parse(await readFile(path, "utf8")) as TMEvalCases;
}

function pct(n: number): string {
  return `${(n * 100).toFixed(1)}%`;
}

/** Per-perturbation-kind correctness at a fixed threshold. */
function byKind(
  outcomes: TMQueryOutcome[]
): Record<string, { correct: number; total: number }> {
  const byKindCounts: Record<string, { correct: number; total: number }> = {};
  for (const o of outcomes) {
    const row = (byKindCounts[o.kind] ??= { correct: 0, total: 0 });
    row.total++;
    if (o.correct) row.correct++;
  }
  return byKindCounts;
}

function renderReport(
  cases: TMEvalCases,
  sweep: { metrics: TMThresholdMetrics; outcomes: TMQueryOutcome[] }[],
  seg: TMSegmentationComparison,
  generatedAt: string
): string {
  const lines: string[] = [];
  lines.push("# Translation Memory eval — Phase 0");
  lines.push("");
  lines.push(`Generated: ${generatedAt}`);
  lines.push(
    `Corpus: ${cases.corpus.length} entries · ${cases.queries.length} queries · ${cases.segmentation.length} segmentation cases`
  );
  lines.push("");

  lines.push("## Threshold sweep");
  lines.push("");
  lines.push("| Threshold | Recall | Precision | TP | FN | FP | Wrong | TN |");
  lines.push("|---|---|---|---|---|---|---|---|");
  for (const { metrics: m } of sweep) {
    lines.push(
      `| ${m.threshold.toFixed(2)} | ${pct(m.recall)} | ${pct(m.precision)} | ${m.truePositives} | ${m.falseNegatives} | ${m.falsePositives} | ${m.wrongMatches} | ${m.trueNegatives} |`
    );
  }
  lines.push("");
  lines.push(
    "_Recall = of queries that should match, how many resolved to the right entry. Precision = of all returned matches, how many were correct._"
  );
  lines.push("");

  // Per-kind breakdown at the default operating threshold (0.75).
  const defaultRun =
    sweep.find((s) => s.metrics.threshold === 0.75) ?? sweep[0];
  if (defaultRun) {
    lines.push(
      `## By perturbation kind (threshold ${defaultRun.metrics.threshold.toFixed(2)})`
    );
    lines.push("");
    lines.push("| Kind | Correct / Total |");
    lines.push("|---|---|");
    for (const [kind, row] of Object.entries(byKind(defaultRun.outcomes))) {
      lines.push(`| ${kind} | ${row.correct} / ${row.total} |`);
    }
    lines.push("");
    lines.push("### Band distribution (correct matches)");
    lines.push("");
    const hist = defaultRun.metrics.bandHistogram;
    const bandKeys = Object.keys(hist);
    if (bandKeys.length === 0) {
      lines.push("_(none)_");
    } else {
      for (const band of bandKeys) lines.push(`- ${band}: ${hist[band]}`);
    }
    lines.push("");
  }

  lines.push("## Paragraph vs sentence reuse (Tokenizer / Theme 10 ROI)");
  lines.push("");
  lines.push(
    `At threshold ${seg.threshold.toFixed(2)}, over ${seg.totalSentences} query sentences:`
  );
  lines.push("");
  lines.push("| Unit | Sentences reused | Reuse rate |");
  lines.push("|---|---|---|");
  lines.push(
    `| Paragraph (today) | ${seg.paragraphReusedSentences} | ${pct(seg.paragraphReuseRate)} |`
  );
  lines.push(
    `| Sentence (future) | ${seg.sentenceReusedSentences} | ${pct(seg.sentenceReuseRate)} |`
  );
  lines.push("");
  const delta = seg.sentenceReuseRate - seg.paragraphReuseRate;
  lines.push(
    `**Reuse uplift from sentence segmentation: +${pct(delta)}** (${pct(seg.paragraphReuseRate)} → ${pct(seg.sentenceReuseRate)}).`
  );
  lines.push("");
  return lines.join("\n");
}

async function main(): Promise<void> {
  const cases = await loadCases();
  const generatedAt = new Date().toISOString();

  // Entries are identical across the sweep — build once, reuse per threshold.
  const entries = cases.corpus.map(toEntry);
  const sweep = THRESHOLDS.map((t) => runThreshold(cases, t, entries));
  const seg = compareSegmentation(cases.segmentation, SEGMENTATION_THRESHOLD);

  const report = renderReport(cases, sweep, seg, generatedAt);

  const outPath = resolveRepoPath(
    "arkhe",
    "eval",
    "runs",
    `tm-${timestampForFilename(new Date(generatedAt))}.md`
  );
  await mkdir(dirname(outPath), { recursive: true });
  await writeFile(outPath, report);

  // Console summary.
  console.log(report);
  console.log(`Wrote ${outPath}`);

  // Exit non-zero if the default-threshold run has any precision failure —
  // a false/wrong match at 0.75 is a real quality regression.
  const def = sweep.find((s) => s.metrics.threshold === 0.75)?.metrics;
  const failed = def ? def.falsePositives + def.wrongMatches : 0;
  process.exit(failed > 0 ? 1 : 0);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main().catch((e) => {
    console.error(e);
    process.exit(1);
  });
}
