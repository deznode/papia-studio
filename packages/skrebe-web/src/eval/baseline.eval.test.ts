import { describe, it, expect } from "vitest";
import { ALUPEC_REGRESSION_DELTA, compareToBaseline } from "./baseline";
import type { EvalSummary, PairResult } from "./types";

function pair(overrides: Partial<PairResult>): PairResult {
  return {
    id: "gp-001",
    description: "fixture",
    sourceText: "Hello",
    translation: "Ola",
    keywordHits: { found: [], missing: [] },
    acceptableHits: { matched: true, firstMatch: null },
    forbiddenHits: { found: [] },
    alupecScore: 95,
    alupecViolations: 0,
    pass: true,
    ...overrides,
  };
}

function summary(pairs: PairResult[]): EvalSummary {
  const passCount = pairs.filter((p) => p.pass).length;
  return {
    schemaVersion: "1",
    generatedAt: "2026-04-27T00:00:00.000Z",
    commit: "abc123",
    branch: "main",
    model: "gemini-2.5-flash",
    totalPairs: pairs.length,
    passCount,
    failCount: pairs.length - passCount,
    pairs,
  };
}

describe("compareToBaseline", () => {
  it("flags newly failing pairs", () => {
    const baseline = summary([pair({ id: "gp-001", pass: true })]);
    const current = summary([pair({ id: "gp-001", pass: false })]);
    const diff = compareToBaseline(baseline, current);
    expect(diff.newlyFailing).toEqual(["gp-001"]);
    expect(diff.newlyPassing).toEqual([]);
    expect(diff.hasRegressions).toBe(true);
  });

  it("flags newly passing pairs without marking them as regressions", () => {
    const baseline = summary([pair({ id: "gp-001", pass: false })]);
    const current = summary([pair({ id: "gp-001", pass: true })]);
    const diff = compareToBaseline(baseline, current);
    expect(diff.newlyPassing).toEqual(["gp-001"]);
    expect(diff.newlyFailing).toEqual([]);
    expect(diff.hasRegressions).toBe(false);
  });

  it("flags ALUPEC drops at the threshold", () => {
    const baseline = summary([pair({ id: "gp-001", alupecScore: 95 })]);
    const current = summary([
      pair({ id: "gp-001", alupecScore: 95 - ALUPEC_REGRESSION_DELTA }),
    ]);
    const diff = compareToBaseline(baseline, current);
    expect(diff.alupecRegressions).toHaveLength(1);
    expect(diff.alupecRegressions[0]).toMatchObject({
      id: "gp-001",
      delta: -ALUPEC_REGRESSION_DELTA,
    });
    expect(diff.hasRegressions).toBe(true);
  });

  it("ignores ALUPEC drops smaller than the threshold", () => {
    const baseline = summary([pair({ id: "gp-001", alupecScore: 95 })]);
    const current = summary([pair({ id: "gp-001", alupecScore: 91 })]); // -4
    const diff = compareToBaseline(baseline, current);
    expect(diff.alupecRegressions).toEqual([]);
    expect(diff.hasRegressions).toBe(false);
  });

  it("ignores pairs that exist only in the current run (not in baseline)", () => {
    const baseline = summary([pair({ id: "gp-001", pass: true })]);
    const current = summary([
      pair({ id: "gp-001", pass: true }),
      pair({ id: "gp-002", pass: false }),
    ]);
    const diff = compareToBaseline(baseline, current);
    expect(diff.newlyFailing).toEqual([]);
    expect(diff.hasRegressions).toBe(false);
  });

  it("returns empty diff when nothing changed", () => {
    const a = summary([pair({ id: "gp-001", alupecScore: 90, pass: true })]);
    const b = summary([pair({ id: "gp-001", alupecScore: 90, pass: true })]);
    const diff = compareToBaseline(a, b);
    expect(diff.newlyFailing).toEqual([]);
    expect(diff.newlyPassing).toEqual([]);
    expect(diff.alupecRegressions).toEqual([]);
    expect(diff.hasRegressions).toBe(false);
  });
});
