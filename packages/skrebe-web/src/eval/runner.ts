/**
 * Eval harness CLI.
 *
 * Reads `e2e/llm-regression/golden-pairs.json`, calls `/api/translate` against
 * the live dev server for each pair, scores via `scoreGoldenPair`, and writes
 * a JSON snapshot under `arkhe/eval/runs/<model>-<timestamp>.json`. After
 * the run, compares against `arkhe/eval/<model>-baseline.json` (if present)
 * and writes a `.diff.md` report when regressions are detected.
 *
 * Pre-flight:
 *   1. `pnpm dev:web` running on http://localhost:3001
 *   2. `GOOGLE_GENERATIVE_AI_API_KEY` available to the dev server
 *
 * Run via `pnpm eval` (defined in package.json).
 *
 * Flags:
 *   --update-baseline   Overwrite the existing baseline with this run.
 *                       Requires explicit confirmation (or non-TTY pipe).
 *   --write-baseline    Write current run as baseline when none exists,
 *                       skipping the interactive prompt (CI/non-TTY use).
 *
 * Exit codes:
 *   0 — completed, no regressions (or baseline just written)
 *   1 — regressions detected (or unexpected error)
 *   2 — dev server unreachable
 */
import { execFileSync } from "node:child_process";
import { writeFile } from "node:fs/promises";
import { createInterface } from "node:readline/promises";
import { stdin, stdout } from "node:process";
import { fileURLToPath } from "node:url";
import {
  buildTranslateSystemPrompt,
  buildTranslateUserPrompt,
  createGeminiProvider,
} from "@papia/llm-core";
import { DEFAULT_GOOGLE_MODEL } from "../lib/ai-providers";
import {
  baselinePath,
  compareToBaseline,
  loadBaseline,
  writeBaseline,
} from "./baseline";
import { renderDiffMarkdown } from "./diff";
import { scoreGoldenPair } from "./score";
import { loadGoldenPairsRaw, writeSnapshot } from "./snapshot";
import type { EvalSummary, GoldenPair, PairResult } from "./types";

const API_URL = "http://localhost:3001/api/translate";
// Standalone-mode model. Override with EVAL_MODEL=<id> to A/B candidate models
// (e.g. when picking the server-funded default); otherwise tracks the shipped default.
const DEFAULT_MODEL = process.env.EVAL_MODEL ?? DEFAULT_GOOGLE_MODEL;
const STANDALONE_VARIANT = "Sotavento";
const INTER_CALL_DELAY_MS = 200;
const SCHEMA_VERSION = "1" as const;

interface TranslateResponse {
  translation: string;
  provider?: string;
  model?: string;
}

interface CliFlags {
  updateBaseline: boolean;
  writeBaseline: boolean;
  repeat: number;
}

function parseFlags(argv: string[]): CliFlags {
  const repeatArg = argv.find((a) => a.startsWith("--repeat="));
  const parsed = repeatArg ? Number(repeatArg.slice("--repeat=".length)) : 3;
  const repeat =
    Number.isFinite(parsed) && parsed >= 1 ? Math.floor(parsed) : 3;
  return {
    updateBaseline: argv.includes("--update-baseline"),
    writeBaseline: argv.includes("--write-baseline"),
    repeat,
  };
}

/**
 * Aggregate N independent scoring attempts of the same golden pair into a
 * single `PairResult` via majority vote on `pass` and median on `alupecScore`.
 * Reason: Gemini's hosted API has irreducible non-determinism (GPU FP
 * non-associativity, load-balancer routing) that no client-side parameter
 * pin eliminates; a single sample can flip pass/fail across runs even with
 * temperature: 0 + topK: 1.
 */
function aggregateAttempts(attempts: PairResult[]): PairResult {
  const first = attempts[0];
  if (!first) {
    throw new Error("aggregateAttempts called with empty attempts array");
  }
  if (attempts.length === 1) return first;

  const passAttempts = attempts.filter((a) => a.pass).length;
  // Strict majority: 2-of-3, 3-of-5, etc. Ties (even N) resolve to fail.
  const pass = passAttempts > attempts.length / 2;

  // Pick a representative attempt that matches the majority verdict so the
  // saved `translation` is consistent with `pass`.
  const representative = attempts.find((a) => a.pass === pass) ?? first;

  // Median is more robust to a single outlier than mean across drift.
  const sortedScores = attempts.map((a) => a.alupecScore).sort((a, b) => a - b);
  const alupecScore = sortedScores[Math.floor(sortedScores.length / 2)] ?? 0;

  const distinctOthers = Array.from(
    new Set(
      attempts
        .map((a) => a.translation)
        .filter((t) => t !== representative.translation)
    )
  );

  return {
    ...representative,
    pass,
    alupecScore,
    attempts: attempts.length,
    passAttempts,
    ...(distinctOthers.length > 0 && {
      alternateTranslations: distinctOthers,
    }),
  };
}

/**
 * Dispatches to standalone (direct provider) or HTTP (dev server) mode.
 * Standalone mode is opt-in via EVAL_STANDALONE=1 — used by CI to avoid
 * a Next.js boot. Local dev keeps the HTTP path for round-tripping the
 * route handler.
 */
export async function callTranslate(text: string): Promise<TranslateResponse> {
  if (process.env.EVAL_STANDALONE === "1") {
    return callStandalone(text);
  }
  return callHttp(text);
}

export async function callHttp(text: string): Promise<TranslateResponse> {
  const response = await fetch(API_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      // Pins temperature to 0 server-side so eval runs are deterministic.
      // See arkhe/eval/README.md ("Determinism").
      "X-Eval-Run": "1",
    },
    body: JSON.stringify({
      text,
      variant: STANDALONE_VARIANT,
      glossary: [],
      userWords: [],
    }),
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(`Translate API ${response.status}: ${body.slice(0, 200)}`);
  }

  return (await response.json()) as TranslateResponse;
}

export async function callStandalone(text: string): Promise<TranslateResponse> {
  const apiKey = process.env.PAPIA_API_KEY;
  if (!apiKey) {
    console.error(
      "EVAL_STANDALONE=1 set but PAPIA_API_KEY is missing. " +
        "Set the env var or unset EVAL_STANDALONE to use the HTTP path."
    );
    process.exit(2);
  }
  // Match the route handler's eval-mode call: temperature:0 + topK:1
  // pins both samplers; topK was added in spec 033 W1 (FR-003).
  const provider = createGeminiProvider(apiKey, DEFAULT_MODEL, {
    temperature: 0,
    topK: 1,
  });
  const translation = await provider.generate(
    buildTranslateSystemPrompt(STANDALONE_VARIANT),
    buildTranslateUserPrompt(text, { glossary: [], userWords: [] })
  );
  return { translation, provider: "google", model: DEFAULT_MODEL };
}

function readGitMeta(): { commit: string; branch: string } {
  // Literal args — no shell interpolation, no injection vector.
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

function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

function isConnectionError(e: unknown): boolean {
  if (!(e instanceof Error)) return false;
  const blob = `${e.message} ${(e.cause as { code?: string } | undefined)?.code ?? ""}`;
  return /ECONNREFUSED|fetch failed|ENOTFOUND|ECONNRESET/.test(blob);
}

/**
 * Ask a yes/no question on the terminal. Defaults to "no".
 * When stdin is not a TTY, returns `false` immediately — callers should
 * gate on a flag (`--write-baseline` / `--update-baseline`) for non-interactive use.
 */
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

async function handleBaselineComparison(
  summary: EvalSummary,
  snapshotFilePath: string,
  flags: CliFlags
): Promise<number> {
  const existing = await loadBaseline(summary.model);

  if (flags.updateBaseline) {
    if (!existing) {
      console.log(
        `No existing baseline for ${summary.model}; writing current run as baseline.`
      );
    } else {
      const ok =
        flags.writeBaseline ||
        (await confirmYesNo(
          `Overwrite baseline for ${summary.model}? (current: ${existing.passCount}/${existing.totalPairs} pass)`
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
        `No baseline for ${summary.model}. Write current run as baseline?`
      ));
    if (accepted) {
      const out = await writeBaseline(summary.model, summary);
      console.log(`Wrote baseline ${out}`);
    } else if (stdin.isTTY) {
      console.log(
        `No baseline written. Re-run with --write-baseline to create one non-interactively.`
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
  if (diff.newlyFailing.length > 0) {
    console.error(`Newly failing: ${diff.newlyFailing.join(", ")}`);
  }
  if (diff.alupecRegressions.length > 0) {
    console.error(
      `ALUPEC regressions: ${diff.alupecRegressions
        .map((r) => `${r.id} (${r.delta})`)
        .join(", ")}`
    );
  }
  return 1;
}

async function main(): Promise<void> {
  const flags = parseFlags(process.argv.slice(2));
  const pairsRaw = await loadGoldenPairsRaw();
  const pairs = JSON.parse(pairsRaw) as GoldenPair[];

  const { commit, branch } = readGitMeta();
  const startedAt = Date.now();
  const generatedAt = new Date().toISOString();

  const repeatSuffix = flags.repeat > 1 ? ` × ${flags.repeat}` : "";
  console.log(
    `Running ${pairs.length} golden pairs${repeatSuffix} against ${API_URL} (${branch}@${commit})`
  );

  const results: PairResult[] = [];
  let detectedModel: string | undefined;

  for (let i = 0; i < pairs.length; i++) {
    const pair = pairs[i];
    if (!pair) continue;
    const attempts: PairResult[] = [];

    for (let r = 0; r < flags.repeat; r++) {
      let translation: string;
      try {
        const resp = await callTranslate(pair.sourceText);
        translation = resp.translation;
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

      attempts.push(scoreGoldenPair(pair, translation));
      if (r < flags.repeat - 1) await sleep(INTER_CALL_DELAY_MS);
    }

    const result = aggregateAttempts(attempts);
    results.push(result);
    const mark = result.pass ? "✓" : "✗";
    const idx = String(i + 1).padStart(String(pairs.length).length, " ");
    const tally =
      flags.repeat > 1 ? ` (${result.passAttempts}/${result.attempts})` : "";
    console.log(`[${idx}/${pairs.length}] ${pair.id} ${mark}${tally}`);

    if (i < pairs.length - 1) await sleep(INTER_CALL_DELAY_MS);
  }

  const passCount = results.filter((r) => r.pass).length;
  const failCount = results.length - passCount;
  const model = detectedModel ?? DEFAULT_MODEL;

  const summary: EvalSummary = {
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

  // Reuse the path returned by writeSnapshot so the diff file sits next
  // to the snapshot it describes — no risk of recomputation drift.
  const exitCode = await handleBaselineComparison(summary, outPath, flags);
  process.exit(exitCode);
}

// Only run main() when invoked as a script — guarded so the module is
// importable from tests without auto-running the full eval harness.
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main().catch((e) => {
    console.error(e);
    process.exit(1);
  });
}
