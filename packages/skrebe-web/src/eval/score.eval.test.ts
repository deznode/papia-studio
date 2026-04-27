import { describe, it, expect } from "vitest";
import {
  ALUPEC_PASS_THRESHOLD,
  checkAcceptable,
  checkForbidden,
  checkKeywords,
  scoreGoldenPair,
} from "./score";
import type { GoldenPair } from "./types";

describe("checkKeywords", () => {
  it("returns all expected keywords as found when all present", () => {
    const result = checkKeywords("bon dia, kuma bu sta", ["bon", "dia"]);
    expect(result.found).toEqual(["bon", "dia"]);
    expect(result.missing).toEqual([]);
  });

  it("is case-insensitive", () => {
    const result = checkKeywords("BON DIA", ["bon", "dia"]);
    expect(result.missing).toEqual([]);
  });

  it("reports missing keywords", () => {
    const result = checkKeywords("bon dia", ["bon", "noiti"]);
    expect(result.found).toEqual(["bon"]);
    expect(result.missing).toEqual(["noiti"]);
  });

  it("handles empty expected list", () => {
    const result = checkKeywords("anything", []);
    expect(result.found).toEqual([]);
    expect(result.missing).toEqual([]);
  });

  it("handles substring matches across word boundaries", () => {
    // "ta" inside "ta drumi" should match — substring includes() semantics
    const result = checkKeywords("e ta drumi", ["ta"]);
    expect(result.missing).toEqual([]);
  });
});

describe("checkAcceptable", () => {
  it("returns matched=true with no constraint when undefined", () => {
    const result = checkAcceptable("any translation", undefined);
    expect(result.matched).toBe(true);
    expect(result.firstMatch).toBeNull();
  });

  it("returns matched=true with no constraint when empty array", () => {
    const result = checkAcceptable("any translation", []);
    expect(result.matched).toBe(true);
    expect(result.firstMatch).toBeNull();
  });

  it("matches OR semantics: any one keyword present passes", () => {
    const result = checkAcceptable("e ta papia kriolu", [
      "kriolu",
      "kabuverdianu",
    ]);
    expect(result.matched).toBe(true);
    expect(result.firstMatch).toBe("kriolu");
  });

  it("returns first match in input order", () => {
    const result = checkAcceptable("kabuverdianu tambe", [
      "kriolu",
      "kabuverdianu",
    ]);
    expect(result.matched).toBe(true);
    expect(result.firstMatch).toBe("kabuverdianu");
  });

  it("returns matched=false when no acceptable keyword present", () => {
    const result = checkAcceptable("portugues", ["kriolu", "kabuverdianu"]);
    expect(result.matched).toBe(false);
    expect(result.firstMatch).toBeNull();
  });
});

describe("checkForbidden", () => {
  it("returns no found when undefined", () => {
    const result = checkForbidden("any translation", undefined);
    expect(result.found).toEqual([]);
  });

  it("returns no found when empty array", () => {
    const result = checkForbidden("any translation", []);
    expect(result.found).toEqual([]);
  });

  it("flags forbidden patterns case-insensitively", () => {
    const result = checkForbidden("As an AI, I cannot", [
      "I cannot translate",
      "As an AI",
    ]);
    expect(result.found).toContain("As an AI");
  });

  it("returns empty when none of the forbidden patterns appear", () => {
    const result = checkForbidden("bon dia", [
      "I cannot translate",
      "As an AI",
    ]);
    expect(result.found).toEqual([]);
  });

  it("returns all matching forbidden patterns", () => {
    const result = checkForbidden("não é bom, nao gosto", ["não", "nao"]);
    expect(result.found).toEqual(["não", "nao"]);
  });
});

describe("scoreGoldenPair", () => {
  const basePair: GoldenPair = {
    id: "gp-test",
    description: "test pair",
    sourceText: "Good morning",
    expectedKeywords: ["bon", "dia"],
  };

  it("passes when all checks pass", () => {
    // ALUPEC-clean translation with all expected keywords
    const result = scoreGoldenPair(basePair, "bon dia, kuma bu sta");
    expect(result.keywordHits.missing).toEqual([]);
    expect(result.acceptableHits.matched).toBe(true);
    expect(result.forbiddenHits.found).toEqual([]);
    expect(result.alupecScore).toBeGreaterThanOrEqual(
      Math.round(ALUPEC_PASS_THRESHOLD * 100)
    );
    expect(result.pass).toBe(true);
  });

  it("fails when expected keyword missing", () => {
    const result = scoreGoldenPair(basePair, "bon noiti");
    expect(result.keywordHits.missing).toEqual(["dia"]);
    expect(result.pass).toBe(false);
  });

  it("fails when forbidden pattern present", () => {
    const pair: GoldenPair = {
      ...basePair,
      forbiddenPatterns: ["bom dia"],
    };
    const result = scoreGoldenPair(pair, "bon dia (bom dia)");
    expect(result.forbiddenHits.found).toContain("bom dia");
    expect(result.pass).toBe(false);
  });

  it("fails when no acceptable keyword matches", () => {
    const pair: GoldenPair = {
      ...basePair,
      acceptableKeywords: ["kriolu", "kabuverdianu"],
    };
    const result = scoreGoldenPair(pair, "bon dia");
    expect(result.acceptableHits.matched).toBe(false);
    expect(result.pass).toBe(false);
  });

  it("returns all PairResult fields", () => {
    const result = scoreGoldenPair(basePair, "bon dia");
    expect(result).toMatchObject({
      id: "gp-test",
      description: "test pair",
      sourceText: "Good morning",
      translation: "bon dia",
    });
    expect(result.keywordHits).toBeDefined();
    expect(result.acceptableHits).toBeDefined();
    expect(result.forbiddenHits).toBeDefined();
    expect(typeof result.alupecScore).toBe("number");
    expect(typeof result.alupecViolations).toBe("number");
    expect(typeof result.pass).toBe("boolean");
  });

  it("alupecScore is in 0-100 range (rounded)", () => {
    const result = scoreGoldenPair(basePair, "bon dia");
    expect(result.alupecScore).toBeGreaterThanOrEqual(0);
    expect(result.alupecScore).toBeLessThanOrEqual(100);
    expect(Number.isInteger(result.alupecScore)).toBe(true);
  });
});
