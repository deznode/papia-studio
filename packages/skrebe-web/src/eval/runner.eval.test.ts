/**
 * Standalone vs HTTP parity test (Risk #1 mitigation for spec 033).
 *
 * Asserts that the standalone-mode runner produces the *same* translation
 * as the HTTP-mode runner under `temperature: 0 + topK: 1`. Without this,
 * the CI workflow could pass (standalone clean) while real users (HTTP)
 * see different output for the same input.
 *
 * Gating:
 * - Skips if `PAPIA_API_KEY` is not set (no calls possible).
 * - HTTP arm skips if `localhost:3001` is unreachable; standalone-only
 *   smoke still runs as a degraded mode.
 *
 * Run via: `pnpm test:eval` (opt-in; see vitest.eval.config.ts).
 */
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import type { GoldenPair } from "./types";
import { callHttp, callStandalone } from "./runner";

const apiKey = process.env.PAPIA_API_KEY;
const skipForKey = !apiKey;

const HTTP_HEALTHCHECK_URL = "http://localhost:3001/api/health";
const HTTP_TIMEOUT_MS = 1500;
const PARITY_PAIRS_COUNT = 3;
const PER_TEST_TIMEOUT_MS = 60_000;

async function isHttpReachable(): Promise<boolean> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), HTTP_TIMEOUT_MS);
  try {
    await fetch(HTTP_HEALTHCHECK_URL, { signal: ctrl.signal });
    return true;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

const httpReachable = skipForKey ? false : await isHttpReachable();
if (!skipForKey && !httpReachable) {
  console.warn(
    "[runner.eval.test] HTTP arm skipped — localhost:3001 unreachable. " +
      "Standalone-only smoke will still run."
  );
}

describe.skipIf(skipForKey)("standalone vs HTTP parity (eval mode)", () => {
  const here = fileURLToPath(import.meta.url);
  const goldenPath = resolve(
    here,
    "../../../e2e/llm-regression/golden-pairs.json"
  );
  let pairs: GoldenPair[] = [];
  let prevStandalone: string | undefined;

  beforeAll(async () => {
    const raw = await readFile(goldenPath, "utf8");
    const all = JSON.parse(raw) as GoldenPair[];
    pairs = all.slice(0, PARITY_PAIRS_COUNT);
    // Pin the standalone branch for these tests; restore in afterAll so
    // we don't leak `EVAL_STANDALONE=1` into other suites.
    prevStandalone = process.env.EVAL_STANDALONE;
    process.env.EVAL_STANDALONE = "1";
  });

  afterAll(() => {
    if (prevStandalone === undefined) {
      delete process.env.EVAL_STANDALONE;
    } else {
      process.env.EVAL_STANDALONE = prevStandalone;
    }
  });

  it(
    "standalone returns a non-empty translation for each pair",
    async () => {
      for (const pair of pairs) {
        const resp = await callStandalone(pair.sourceText);
        expect(typeof resp.translation).toBe("string");
        expect(resp.translation.trim().length).toBeGreaterThan(0);
        expect(resp.model).toBe("gemini-2.5-flash");
        expect(resp.provider).toBe("google");
      }
    },
    PER_TEST_TIMEOUT_MS
  );

  it.skipIf(!httpReachable)(
    "standalone matches HTTP output exactly for 3 golden pairs",
    async () => {
      for (const pair of pairs) {
        const standalone = await callStandalone(pair.sourceText);
        const http = await callHttp(pair.sourceText);
        expect(standalone.translation).toBe(http.translation);
      }
    },
    PER_TEST_TIMEOUT_MS * 2
  );
});
