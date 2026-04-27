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
import {
  baselinePath,
  compareToBaseline,
  loadBaseline,
  writeBaseline,
} from "./baseline";
import { renderDiffMarkdown } from "./diff";
import { scoreGoldenPair } from "./score";
import {
  loadGoldenPairsRaw,
  snapshotPath,
  timestampForFilename,
  writeSnapshot,
} from "./snapshot";
import type { EvalSummary, GoldenPair, PairResult } from "./types";

const API_URL = "http://localhost:3001/api/translate";
const DEFAULT_MODEL = "gemini-2.5-flash";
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
}

function parseFlags(argv: string[]): CliFlags {
  return {
    updateBaseline: argv.includes("--update-baseline"),
    writeBaseline: argv.includes("--write-baseline"),
  };
}

async function callTranslate(text: string): Promise<TranslateResponse> {
  const response = await fetch(API_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      text,
      variant: "Sotavento",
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

  console.log(
    `Running ${pairs.length} golden pairs against ${API_URL} (${branch}@${commit})`
  );

  const results: PairResult[] = [];
  let detectedModel: string | undefined;

  for (let i = 0; i < pairs.length; i++) {
    const pair = pairs[i];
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

    const result = scoreGoldenPair(pair, translation);
    results.push(result);
    const mark = result.pass ? "✓" : "✗";
    const idx = String(i + 1).padStart(String(pairs.length).length, " ");
    console.log(`[${idx}/${pairs.length}] ${pair.id} ${mark}`);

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

  // Reuse the snapshot path that writeSnapshot built so the diff file
  // sits next to the run it describes (deterministic via shared timestamp).
  const expectedSnapshotPath = snapshotPath(
    model,
    timestampForFilename(new Date(generatedAt))
  );
  const exitCode = await handleBaselineComparison(
    summary,
    expectedSnapshotPath,
    flags
  );
  process.exit(exitCode);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
