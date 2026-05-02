import { describe, it, expect } from "vitest";
import {
  ALUPEC_PASS_THRESHOLD,
  checkAcceptable,
  checkForbidden,
  checkKeywords,
  matchesKeyword,
  scoreGoldenPair,
} from "./score";
import type { GoldenPair } from "./types";

// ADR-0011 ortho-equivalence tests use real wordlist entries that ship in
// alupec-wordlist.json so the scorer's bundled getOrthographicVariants /
// getOrthographicCorrection lookups exercise live data, not stubs.
//
// Stable fixtures (verified present in the bundled wordlist):
//   - `manda` (canonical) ↔ `mandá` (orthographic variant; accent-only)
//   - `pega` (canonical) ↔ `pegá` (orthographic variant; accent-only)
// These are accent-only verb-infinitive variants and are unlikely to be
// removed from the wordlist; if they are, this test file should fail loudly
// rather than silently lose coverage.
const FIXTURE_CANONICAL = "manda";
const FIXTURE_VARIANT = "mandá";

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

  // ADR-0011: orthographic equivalence in keyword matching.
  it("matches an orthographic variant when the canonical is expected", () => {
    // expected: canonical (`manda`); translation contains the variant (`mandá`)
    const result = checkKeywords(`e ta ${FIXTURE_VARIANT} kel kuza`, [
      FIXTURE_CANONICAL,
    ]);
    expect(result.found).toEqual([FIXTURE_CANONICAL]);
    expect(result.missing).toEqual([]);
  });

  it("matches the canonical form when an orthographic variant is expected", () => {
    // expected: variant (`mandá`); translation contains the canonical (`manda`)
    const result = checkKeywords(`e ta ${FIXTURE_CANONICAL} kel kuza`, [
      FIXTURE_VARIANT,
    ]);
    expect(result.found).toEqual([FIXTURE_VARIANT]);
    expect(result.missing).toEqual([]);
  });

  it("does NOT match a typo that is not a known orthographic variant", () => {
    // `xmnda` shares no substring overlap with `manda` and is not in any
    // orthographic_variants list; must remain a miss.
    const result = checkKeywords("e ta xmnda kel kuza", [FIXTURE_CANONICAL]);
    expect(result.missing).toEqual([FIXTURE_CANONICAL]);
    expect(result.found).toEqual([]);
  });

  it("treats unknown words without ortho variants by substring only", () => {
    // `xyzzy` has no wordlist presence; substring match still works.
    const result = checkKeywords("xyzzy is unknown", ["xyzzy"]);
    expect(result.found).toEqual(["xyzzy"]);
    expect(result.missing).toEqual([]);
  });
});

describe("matchesKeyword (ADR-0011 ortho equivalence)", () => {
  it("forward: canonical-keyword finds variant-in-translation", () => {
    expect(matchesKeyword(`e ${FIXTURE_VARIANT}`, FIXTURE_CANONICAL)).toBe(
      true
    );
  });

  it("reverse: variant-keyword finds canonical-in-translation", () => {
    expect(matchesKeyword(`e ${FIXTURE_CANONICAL}`, FIXTURE_VARIANT)).toBe(
      true
    );
  });

  it("substring fallback for words not in the wordlist", () => {
    expect(matchesKeyword("anything xyzzy here", "xyzzy")).toBe(true);
  });

  it("returns false for a true miss with no ortho relationship", () => {
    expect(matchesKeyword("totally unrelated text", FIXTURE_CANONICAL)).toBe(
      false
    );
  });

  it("is case-insensitive on the keyword", () => {
    expect(
      matchesKeyword(`e ${FIXTURE_VARIANT}`, FIXTURE_CANONICAL.toUpperCase())
    ).toBe(true);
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

  // ADR-0011: ortho equivalence applies to acceptable keywords too.
  it("matches an orthographic variant when the canonical is in the acceptable list", () => {
    const result = checkAcceptable(`e ${FIXTURE_VARIANT}`, [FIXTURE_CANONICAL]);
    expect(result.matched).toBe(true);
    // firstMatch is the keyword from the acceptable list (canonical form),
    // not the translation form — preserves the existing contract.
    expect(result.firstMatch).toBe(FIXTURE_CANONICAL);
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
