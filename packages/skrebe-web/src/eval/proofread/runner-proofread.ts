/**
 * Proofread eval CLI (spec 050 W6 / FR-008).
 *
 * Reads `src/eval/proofread/pairs.json`, calls `POST /api/proofread` against
 * the live dev server for each pair, scores via `scoreProofreadPair`, and
 * writes a snapshot under `arkhe/eval/runs/proofread-<model>-<ts>.json`.
 * Compares against `arkhe/eval/proofread-<model>-baseline.json` when present
 * and writes a `.diff.md` report on regressions.
 *
 * Mirrors the translate runner's posture (3-attempt majority vote,
 * `x-eval-run: 1` header, baseline-comparison exit codes) but speaks the
 * proofread surface — one paragraph per pair, per-category precision scoring,
 * ALUPEC delta (not absolute) for the pass criterion.
 *
 * Pre-flight:
 *   1. `pnpm dev:web` running on http://localhost:3001
 *   2. `GOOGLE_GENERATIVE_AI_API_KEY` available to the dev server
 *
 * Flags:
 *   --repeat=N           Number of attempts per pair (default 3). Majority
 *                        vote on `pass`; median on `alupecAfter`.
 *   --update-baseline    Overwrite the existing baseline with this run.
 *                        Requires confirmation (or `--write-baseline`).
 *   --write-baseline     Write current run as baseline when none exists,
 *                        non-interactive.
 *   --dry-run            Skip the live HTTP calls; emit a zero-proposals
 *                        run + write the snapshot. Useful for plumbing
 *                        verification without a dev server.
 *
 * Exit codes:
 *   0 — completed, no regressions (or baseline just written)
 *   1 — regressions detected (or unexpected error)
 *   2 — dev server unreachable
 */
import { execFileSync } from "node:child_process";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { createInterface } from "node:readline/promises";
import { stdin, stdout } from "node:process";
import { fileURLToPath } from "node:url";

import { paragraphHash, paragraphId } from "@papia/text-core";

import { DEFAULT_GOOGLE_MODEL } from "../../lib/ai-providers";
import { resolveRepoPath, timestampForFilename } from "../snapshot";
import {
  PROOFREAD_ALUPEC_DELTA_THRESHOLD,
  scoreProofreadPair,
} from "./score-proofread";
import type {
  ProofreadBaselineDiff,
  ProofreadEvalSummary,
  ProofreadPair,
  ProofreadPairResult,
  ProofreadProposalSummary,
} from "./types";

const API_URL = "http://localhost:3001/api/proofread";
// Override with EVAL_MODEL=<id> to A/B candidate models; otherwise tracks the
// shipped default (matches runner.ts).
const DEFAULT_MODEL = process.env.EVAL_MODEL ?? DEFAULT_GOOGLE_MODEL;
const INTER_CALL_DELAY_MS = 200;
const ALUPEC_REGRESSION_DELTA = 5;
const SCHEMA_VERSION = "1" as const;

interface CliFlags {
  updateBaseline: boolean;
  writeBaseline: boolean;
  repeat: number;
  dryRun: boolean;
}

interface ProofreadApiResponse {
  proposals: ProofreadProposalSummary[];
  provider?: string;
  model?: string;
}

function parseFlags(argv: string[]): CliFlags {
  const repeatArg = argv.find((a) => a.startsWith("--repeat="));
  const parsed = repeatArg ? Number(repeatArg.slice("--repeat=".length)) : 3;
  const repeat =
    Number.isFinite(parsed) && parsed >= 1 ? Math.floor(parsed) : 3;
  return {
    updateBaseline: argv.includes("--update-baseline"),
    writeBaseline: argv.includes("--write-baseline"),
    dryRun: argv.includes("--dry-run"),
    repeat,
  };
}

async function loadPairs(): Promise<ProofreadPair[]> {
  const path = resolveRepoPath(
    "packages",
    "skrebe-web",
    "src",
    "eval",
    "proofread",
    "pairs.json"
  );
  const raw = await readFile(path, "utf8");
  return JSON.parse(raw) as ProofreadPair[];
}

function snapshotPath(model: string, isoTs: string): string {
  return resolveRepoPath(
    "arkhe",
    "eval",
    "runs",
    `proofread-${model}-${isoTs}.json`
  );
}

function baselinePath(model: string): string {
  const safe = model.replace(/[/\\]/g, "-");
  return resolveRepoPath("arkhe", "eval", `proofread-${safe}-baseline.json`);
}

async function writeSnapshot(
  model: string,
  summary: ProofreadEvalSummary
): Promise<string> {
  const isoTs = timestampForFilename(new Date(summary.generatedAt));
  const out = snapshotPath(model, isoTs);
  await mkdir(dirname(out), { recursive: true });
  await writeFile(out, JSON.stringify(summary, null, 2));
  return out;
}

async function loadBaseline(
  model: string
): Promise<ProofreadEvalSummary | null> {
  try {
    const raw = await readFile(baselinePath(model), "utf8");
    return JSON.parse(raw) as ProofreadEvalSummary;
  } catch (e) {
    if (
      typeof e === "object" &&
      e !== null &&
      "code" in e &&
      (e as { code?: string }).code === "ENOENT"
    ) {
      return null;
    }
    throw e;
  }
}

async function writeBaseline(
  model: string,
  summary: ProofreadEvalSummary
): Promise<string> {
  const path = baselinePath(model);
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, JSON.stringify(summary, null, 2));
  return path;
}

function compareToBaseline(
  baseline: ProofreadEvalSummary,
  summary: ProofreadEvalSummary
): ProofreadBaselineDiff {
  const baselineById = new Map(baseline.pairs.map((p) => [p.id, p]));
  const newlyPassing: string[] = [];
  const newlyFailing: string[] = [];
  const alupecRegressions: ProofreadBaselineDiff["alupecRegressions"] = [];
  const precisionRegressions: ProofreadBaselineDiff["precisionRegressions"] =
    [];

  for (const current of summary.pairs) {
    const prior = baselineById.get(current.id);
    if (!prior) continue;
    if (prior.pass && !current.pass) newlyFailing.push(current.id);
    else if (!prior.pass && current.pass) newlyPassing.push(current.id);

    const delta = current.alupecAfter - prior.alupecAfter;
    if (delta <= -ALUPEC_REGRESSION_DELTA) {
      alupecRegressions.push({
        id: current.id,
        before: prior.alupecAfter,
        after: current.alupecAfter,
        delta,
      });
    }

    for (const cat of Object.keys(current.perCategoryPrecision) as Array<
      keyof typeof current.perCategoryPrecision
    >) {
      const before = prior.perCategoryPrecision[cat] ?? 0;
      const after = current.perCategoryPrecision[cat] ?? 0;
      if (before >= 0.75 && after < 0.75) {
        precisionRegressions.push({
          id: current.id,
          category: cat,
          before,
          after,
        });
      }
    }
  }

  return {
    newlyPassing,
    newlyFailing,
    alupecRegressions,
    precisionRegressions,
    hasRegressions:
      newlyFailing.length > 0 ||
      alupecRegressions.length > 0 ||
      precisionRegressions.length > 0,
  };
}

function renderDiffMarkdown(
  diff: ProofreadBaselineDiff,
  summary: ProofreadEvalSummary
): string {
  const lines: string[] = [];
  lines.push(`# Proofread eval regression — ${summary.model}`);
  lines.push("");
  lines.push(
    `Generated: ${summary.generatedAt}  ·  branch: ${summary.branch}  ·  commit: ${summary.commit}`
  );
  lines.push("");
  lines.push(`Pass: ${summary.passCount}/${summary.totalPairs}`);
  if (diff.newlyFailing.length > 0) {
    lines.push("");
    lines.push("## Newly failing");
    for (const id of diff.newlyFailing) lines.push(`- ${id}`);
  }
  if (diff.alupecRegressions.length > 0) {
    lines.push("");
    lines.push("## ALUPEC regressions");
    for (const r of diff.alupecRegressions) {
      lines.push(`- ${r.id}: ${r.before} → ${r.after} (Δ ${r.delta})`);
    }
  }
  if (diff.precisionRegressions.length > 0) {
    lines.push("");
    lines.push("## Precision regressions");
    for (const r of diff.precisionRegressions) {
      lines.push(
        `- ${r.id} / ${r.category}: ${r.before.toFixed(2)} → ${r.after.toFixed(2)}`
      );
    }
  }
  if (diff.newlyPassing.length > 0) {
    lines.push("");
    lines.push("## Newly passing (informational)");
    for (const id of diff.newlyPassing) lines.push(`- ${id}`);
  }
  lines.push("");
  return lines.join("\n");
}

function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

function isConnectionError(e: unknown): boolean {
  if (!(e instanceof Error)) return false;
  const blob = `${e.message} ${(e.cause as { code?: string } | undefined)?.code ?? ""}`;
  return /ECONNREFUSED|fetch failed|ENOTFOUND|ECONNRESET/.test(blob);
}

function readGitMeta(): { commit: string; branch: string } {
  try {
    const commit = execFileSync("git", ["rev-parse", "--short", "HEAD"], {
      encoding: "utf8",
    }).trim();
    const branch = execFileSync("git", ["rev-parse", "--abbrev-ref", "HEAD"], {
      encoding: "utf8",
    }).trim();
    return { commit, branch };
  } catch {
    return { commit: "unknown", branch: "unknown" };
  }
}

async function confirmYesNo(prompt: string): Promise<boolean> {
  if (!stdin.isTTY) return false;
  const rl = createInterface({ input: stdin, output: stdout });
  try {
    const answer = (await rl.question(`${prompt} [y/N] `)).trim().toLowerCase();
    return answer === "y" || answer === "yes";
  } finally {
    rl.close();
  }
}

/**
 * Build the `POST /api/proofread` request body for a single pair. The
 * `paragraphs[0].id` and `paragraphs[0].hash` are the actual values produced
 * by `paragraph-hash.ts`, so the eval exercises the same code path the
 * editor does. We always send the pair as single-paragraph mode (the
 * harness scores one paragraph at a time) regardless of how the production
 * UI would dispatch it.
 */
async function buildRequestBody(pair: ProofreadPair) {
  const hash = await paragraphHash(pair.paragraph);
  const id = paragraphId({ hash, startOffset: 0 });
  return {
    mode: "single-paragraph" as const,
    paragraphs: [
      {
        id,
        hash,
        text: pair.paragraph,
        startOffset: 0,
      },
    ],
    glossary: pair.glossary ?? [],
    register: pair.register,
    skipStyle: pair.skipStyle,
  };
}

async function callProofread(
  pair: ProofreadPair
): Promise<ProofreadApiResponse> {
  const body = await buildRequestBody(pair);
  const response = await fetch(API_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Eval-Run": "1",
    },
    body: JSON.stringify(body),
  });
  if (!response.ok) {
    const text = await response.text();
    throw new Error(`Proofread API ${response.status}: ${text.slice(0, 200)}`);
  }
  return (await response.json()) as ProofreadApiResponse;
}

/**
 * Aggregate N independent attempts into a single `ProofreadPairResult`.
 * Majority vote on `pass`, median on `alupecAfter`. Picks a representative
 * attempt that matches the majority verdict so saved `proposals` are
 * consistent with `pass`. Mirrors `runner.ts::aggregateAttempts`.
 */
function aggregateAttempts(
  attempts: ProofreadPairResult[]
): ProofreadPairResult {
  const first = attempts[0];
  if (!first) {
    throw new Error("aggregateAttempts called with empty attempts array");
  }
  if (attempts.length === 1) return first;

  const passCount = attempts.filter((a) => a.pass).length;
  const pass = passCount > attempts.length / 2;
  const representative = attempts.find((a) => a.pass === pass) ?? first;

  const sortedAfter = attempts.map((a) => a.alupecAfter).sort((a, b) => a - b);
  const alupecAfter = sortedAfter[Math.floor(sortedAfter.length / 2)] ?? 0;
  const alupecDelta = alupecAfter - representative.alupecBefore;

  // `pass` and `alupecDelta` above are aggregate values, but every other field
  // is inherited from one representative attempt — so the representative's
  // gates can contradict the aggregate verdict. Reconcile both directions:
  // a passing aggregate reports no gates, and the ALUPEC gate is re-derived
  // from the median delta rather than the representative's.
  const failedGates = pass
    ? []
    : [
        ...representative.failedGates.filter((g) => g !== "alupec-regression"),
        ...(alupecDelta < PROOFREAD_ALUPEC_DELTA_THRESHOLD
          ? (["alupec-regression"] as const)
          : []),
      ];

  return {
    ...representative,
    pass,
    alupecAfter,
    alupecDelta,
    failedGates,
    attempts: attempts.length,
    passAttempts: passCount,
  };
}

async function handleBaselineComparison(
  summary: ProofreadEvalSummary,
  snapshotFilePath: string,
  flags: CliFlags
): Promise<number> {
  const existing = await loadBaseline(summary.model);

  if (flags.updateBaseline) {
    if (existing) {
      const ok =
        flags.writeBaseline ||
        (await confirmYesNo(
          `Overwrite proofread baseline for ${summary.model}? (current: ${existing.passCount}/${existing.totalPairs} pass)`
        ));
      if (!ok) {
        console.log("Baseline update cancelled.");
        return 0;
      }
    }
    const out = await writeBaseline(summary.model, summary);
    console.log(`Wrote baseline ${out}`);
    return 0;
  }

  if (!existing) {
    const accepted =
      flags.writeBaseline ||
      (await confirmYesNo(
        `No proofread baseline for ${summary.model}. Write current run as baseline?`
      ));
    if (accepted) {
      const out = await writeBaseline(summary.model, summary);
      console.log(`Wrote baseline ${out}`);
    } else if (stdin.isTTY) {
      console.log(
        "No baseline written. Re-run with --write-baseline to create one non-interactively."
      );
    } else {
      console.log(
        `No baseline at ${baselinePath(summary.model)}. Pass --write-baseline to create one.`
      );
    }
    return 0;
  }

  const diff = compareToBaseline(existing, summary);
  if (!diff.hasRegressions) {
    console.log(
      `No regressions vs baseline (${existing.passCount}/${existing.totalPairs} → ${summary.passCount}/${summary.totalPairs}).`
    );
    if (diff.newlyPassing.length > 0) {
      console.log(`Newly passing: ${diff.newlyPassing.join(", ")}`);
    }
    return 0;
  }

  const diffPath = `${snapshotFilePath}.diff.md`;
  await writeFile(diffPath, renderDiffMarkdown(diff, summary));
  console.error(`Regressions detected. Wrote ${diffPath}`);
  return 1;
}

async function main(): Promise<void> {
  const flags = parseFlags(process.argv.slice(2));
  const pairs = await loadPairs();

  const { commit, branch } = readGitMeta();
  const startedAt = Date.now();
  const generatedAt = new Date().toISOString();

  const repeatSuffix = flags.repeat > 1 ? ` × ${flags.repeat}` : "";
  const modeSuffix = flags.dryRun ? " (dry-run)" : "";
  console.log(
    `Running ${pairs.length} proofread pairs${repeatSuffix} against ${API_URL} (${branch}@${commit})${modeSuffix}`
  );

  const results: ProofreadPairResult[] = [];
  let detectedModel: string | undefined;

  for (let i = 0; i < pairs.length; i++) {
    const pair = pairs[i];
    if (!pair) continue;
    const attempts: ProofreadPairResult[] = [];

    for (let r = 0; r < flags.repeat; r++) {
      let proposals: ProofreadProposalSummary[] = [];
      if (!flags.dryRun) {
        try {
          const resp = await callProofread(pair);
          proposals = resp.proposals;
          if (!detectedModel && resp.model) detectedModel = resp.model;
        } catch (e) {
          if (isConnectionError(e)) {
            console.error(
              `Failed to reach ${API_URL}. Is the dev server running? (pnpm dev:web)`
            );
            process.exit(2);
          }
          throw e;
        }
      }
      attempts.push(scoreProofreadPair(pair, proposals));
      if (r < flags.repeat - 1) await sleep(INTER_CALL_DELAY_MS);
    }

    const result = aggregateAttempts(attempts);
    results.push(result);
    const mark = result.pass ? "✓" : "✗";
    const idx = String(i + 1).padStart(String(pairs.length).length, " ");
    const tally =
      flags.repeat > 1 ? ` (${result.passAttempts}/${result.attempts})` : "";
    // Name the gate(s) that tripped. A bare ✗ made "degraded the text" look
    // identical to "right answer, unexpected category tag" — the two need
    // very different responses.
    const why = result.failedGates.length
      ? `  ${result.failedGates.join(" + ")}`
      : "";
    console.log(`[${idx}/${pairs.length}] ${pair.id} ${mark}${tally}${why}`);
    if (i < pairs.length - 1) await sleep(INTER_CALL_DELAY_MS);
  }

  const passCount = results.filter((r) => r.pass).length;
  const failCount = results.length - passCount;
  const model = detectedModel ?? DEFAULT_MODEL;

  const summary: ProofreadEvalSummary = {
    schemaVersion: SCHEMA_VERSION,
    generatedAt,
    commit,
    branch,
    model,
    totalPairs: pairs.length,
    passCount,
    failCount,
    pairs: results,
  };

  const outPath = await writeSnapshot(model, summary);
  const elapsed = ((Date.now() - startedAt) / 1000).toFixed(1);

  console.log("");
  console.log(`Wrote ${outPath}`);
  console.log(
    `${passCount}/${pairs.length} passed, ${failCount} failed (${elapsed}s)`
  );

  const exitCode = await handleBaselineComparison(summary, outPath, flags);
  process.exit(exitCode);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main().catch((e) => {
    console.error(e);
    process.exit(1);
  });
}

export {
  aggregateAttempts,
  buildRequestBody,
  compareToBaseline,
  loadBaseline,
  loadPairs,
  parseFlags,
  writeBaseline,
  writeSnapshot,
};
