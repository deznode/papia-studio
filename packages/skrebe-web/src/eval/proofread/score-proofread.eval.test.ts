import { describe, expect, it } from "vitest";
import {
  computePerCategoryPrecision,
  containsForbidden,
  matchesAcceptable,
  PROOFREAD_PRECISION_THRESHOLD,
  scoreProofreadPair,
} from "./score-proofread";
import type { ProofreadPair, ProofreadProposalSummary } from "./types";

const baseProposal = (
  overrides: Partial<ProofreadProposalSummary> = {}
): ProofreadProposalSummary => ({
  paragraphId: "abc12345:0",
  before: "Mas kel kasa é grandi.",
  after: "Ma kel kasa e grandi.",
  categories: ["orthography"],
  rationale: "PT calque.",
  ruleIds: ["ALUPEC_CALQUE_MAS"],
  ...overrides,
});

const basePair = (overrides: Partial<ProofreadPair> = {}): ProofreadPair => ({
  id: "test-pair",
  description: "test",
  paragraph: "Mas kel kasa é grandi.",
  categories: ["orthography"],
  acceptableRevisions: ["Ma kel kasa e grandi."],
  forbiddenPatterns: [],
  register: "neutral",
  skipStyle: false,
  ...overrides,
});

describe("matchesAcceptable", () => {
  it("matches exact revisions", () => {
    expect(
      matchesAcceptable("Ma kel kasa e grandi.", ["Ma kel kasa e grandi."])
    ).toBe(true);
  });

  it("matches case-insensitive + trailing punctuation tolerated", () => {
    expect(
      matchesAcceptable("ma kel kasa e grandi", ["Ma kel kasa e grandi."])
    ).toBe(true);
  });

  it("rejects near-miss", () => {
    expect(
      matchesAcceptable("Ma kel kaza e grandi.", ["Ma kel kasa e grandi."])
    ).toBe(false);
  });

  it("returns false with empty acceptable list", () => {
    expect(matchesAcceptable("any", [])).toBe(false);
  });
});

describe("containsForbidden", () => {
  it("flags substring (case-insensitive)", () => {
    expect(containsForbidden("kel kasa É grandi", ["é"])).toEqual(["é"]);
  });

  it("returns empty when no patterns match", () => {
    expect(containsForbidden("Ma kel kasa e grandi", ["é", "mas "])).toEqual(
      []
    );
  });

  it("returns all matches", () => {
    expect(
      containsForbidden("Mas kel casa é grandi.", ["mas ", "casa", "é"])
    ).toEqual(["mas ", "casa", "é"]);
  });
});

describe("computePerCategoryPrecision", () => {
  it("returns 1.0 when sole proposal matches acceptable", () => {
    const pair = basePair();
    const result = computePerCategoryPrecision(pair, [baseProposal()]);
    expect(result.orthography).toBe(1);
  });

  it("returns 0 when no proposals match the pair category", () => {
    const pair = basePair({ categories: ["glossary"] });
    const result = computePerCategoryPrecision(pair, [
      baseProposal({ categories: ["orthography"] }),
    ]);
    expect(result.glossary).toBe(0);
  });

  it("returns 0.5 when one of two category-tagged proposals matches", () => {
    const pair = basePair();
    const result = computePerCategoryPrecision(pair, [
      baseProposal(),
      baseProposal({ after: "Ma kel kaza e grandi." }), // near-miss
    ]);
    expect(result.orthography).toBe(0.5);
  });

  it("counts a single proposal once across multiple matching categories", () => {
    const pair = basePair({ categories: ["orthography", "glossary"] });
    const result = computePerCategoryPrecision(pair, [
      baseProposal({ categories: ["orthography", "glossary"] }),
    ]);
    expect(result.orthography).toBe(1);
    expect(result.glossary).toBe(1);
  });
});

describe("scoreProofreadPair", () => {
  it("PASS: exact match + no forbidden + ALUPEC improves", () => {
    const pair = basePair({ forbiddenPatterns: ["é", "mas "] });
    const result = scoreProofreadPair(pair, [baseProposal()]);
    expect(result.pass).toBe(true);
    expect(result.perCategoryPrecision.orthography).toBeGreaterThanOrEqual(
      PROOFREAD_PRECISION_THRESHOLD
    );
    expect(result.forbiddenHits).toEqual([]);
    expect(result.alupecDelta).toBeGreaterThanOrEqual(0);
  });

  it("FAIL: forbidden pattern present in `after`", () => {
    const pair = basePair({ forbiddenPatterns: ["é"] });
    const result = scoreProofreadPair(pair, [
      baseProposal({ after: "Ma kel kasa é grandi." }), // still contains acute é
    ]);
    expect(result.pass).toBe(false);
    expect(result.forbiddenHits).toContain("é");
  });

  it("FAIL: per-category precision below threshold (0.5 < 0.75)", () => {
    const pair = basePair();
    const result = scoreProofreadPair(pair, [
      baseProposal(),
      baseProposal({ after: "Mas kel kaza e grandi." }), // near-miss
    ]);
    expect(result.pass).toBe(false);
    expect(result.perCategoryPrecision.orthography).toBeLessThan(
      PROOFREAD_PRECISION_THRESHOLD
    );
  });

  it("FAIL: ALUPEC regression — proposal adds a forbidden character", () => {
    const pair = basePair({
      paragraph: "N ten un kasa.",
      acceptableRevisions: ["N ten un kasa."],
      categories: ["orthography"],
      forbiddenPatterns: [],
    });
    const result = scoreProofreadPair(pair, [
      baseProposal({
        before: "N ten un kasa.",
        after: "N ten un casa ç.", // injects ç (ALUPEC-forbidden)
        categories: ["orthography"],
      }),
    ]);
    expect(result.alupecDelta).toBeLessThan(0);
    expect(result.pass).toBe(false);
  });

  it("FAIL: zero proposals when pair declares categories", () => {
    const pair = basePair();
    const result = scoreProofreadPair(pair, []);
    expect(result.pass).toBe(false);
    expect(result.perCategoryPrecision.orthography).toBe(0);
  });
});
