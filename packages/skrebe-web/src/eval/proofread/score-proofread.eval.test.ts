import { describe, expect, it } from "vitest";
import {
  computePerCategoryPrecision,
  containsForbidden,
  matchesAcceptable,
  PROOFREAD_PRECISION_THRESHOLD,
  scoreProofreadPair,
} from "./score-proofread";
import type {
  ProofreadPair,
  ProofreadPairResult,
  ProofreadProposalSummary,
} from "./types";
import { aggregateAttempts } from "./runner-proofread";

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

  // Precision over an empty set is undefined, not zero. A pair declaring
  // ["glossary","orthography"] describes what the *fix* addresses — one edit
  // (`casa` → `kaza`) satisfies both — not a requirement that the model emit
  // a proposal tagged with each. Scoring an unclaimed category as 0 failed
  // three pairs whose `after` was byte-identical to the expected revision.
  // Wrong claims are still punished; absence of a claim is not a wrong claim.
  it("leaves a category unscored when no proposal claims it", () => {
    const pair = basePair({ categories: ["glossary"] });
    const result = computePerCategoryPrecision(pair, [
      baseProposal({ categories: ["orthography"] }),
    ]);
    expect(result.glossary).toBeUndefined();
  });

  it("PASS: correct fix tagged with only a subset of the pair's categories", () => {
    const pair = basePair({ categories: ["glossary", "orthography"] });
    const result = scoreProofreadPair(pair, [
      baseProposal({ categories: ["glossary"] }),
    ]);
    expect(result.pass).toBe(true);
    expect(result.failedGates).toEqual([]);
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

  // Loosening precision (a category nobody claimed is no longer scored 0)
  // removes the lever that stopped an empty or irrelevant response passing.
  // `coverage` replaces it, and checks the thing we actually care about:
  // did any proposal land on an acceptable revision?
  it("FAIL: coverage — no proposal reaches an acceptable revision", () => {
    const pair = basePair({ categories: ["glossary"] });
    const result = scoreProofreadPair(pair, [
      baseProposal({ after: "Totally unrelated text.", categories: ["style"] }),
    ]);
    expect(result.pass).toBe(false);
    expect(result.failedGates).toContain("coverage");
  });

  // Item 2: an ALUPEC regression is the single worst outcome — the proofreader
  // made the text less compliant than it found it. It must be nameable, not
  // an anonymous ✗ shared with "right answer, wrong tag".
  it("names alupec-regression distinctly when the model degrades the text", () => {
    const pair = basePair({
      paragraph: "N ten un kaza.",
      acceptableRevisions: ["N ten un kaza."],
      forbiddenPatterns: [],
    });
    const result = scoreProofreadPair(pair, [
      baseProposal({
        before: "N ten un kaza.",
        after: "N ten un kaza ç.", // injects ALUPEC-forbidden ç
      }),
    ]);
    expect(result.pass).toBe(false);
    expect(result.failedGates).toContain("alupec-regression");
  });

  it("names every gate that tripped, not just the first", () => {
    const pair = basePair({ forbiddenPatterns: ["é"] });
    const result = scoreProofreadPair(pair, [
      baseProposal({ after: "Mas kel kasa é grandi ç." }),
    ]);
    expect(result.failedGates).toContain("forbidden");
    expect(result.failedGates).toContain("coverage");
    expect(result.failedGates.length).toBeGreaterThan(1);
  });

  it("FAIL: zero proposals when pair declares categories", () => {
    const pair = basePair();
    const result = scoreProofreadPair(pair, []);
    expect(result.pass).toBe(false);
    expect(result.failedGates).toContain("coverage");
    // Unscored, not zero — nothing claimed orthography. `coverage` is what
    // fails this case now, and it says so by name.
    expect(result.perCategoryPrecision.orthography).toBeUndefined();
  });
});

// `aggregateAttempts` recomputes `pass` by majority vote across --repeat
// attempts and `alupecDelta` from the median `alupecAfter`, but inherits
// every other field from one representative attempt. Without reconciliation
// the reported gates can contradict the reported verdict — and --repeat=3 is
// the default, so this is the normal path, not an edge case.
describe("aggregateAttempts", () => {
  const attempt = (
    overrides: Partial<ProofreadPairResult> = {}
  ): ProofreadPairResult => ({
    id: "test-pair",
    description: "test",
    paragraph: "Mas kel kasa é grandi.",
    proposals: [],
    perCategoryPrecision: {},
    forbiddenHits: [],
    alupecBefore: 60,
    alupecAfter: 80,
    alupecDelta: 20,
    failedGates: [],
    pass: true,
    ...overrides,
  });

  it("reports no failed gates when the majority verdict is pass", () => {
    const result = aggregateAttempts([
      attempt({ pass: false, failedGates: ["coverage"] }),
      attempt(),
      attempt(),
    ]);
    expect(result.pass).toBe(true);
    expect(result.failedGates).toEqual([]);
  });

  it("reports alupec-regression when the median delta regresses", () => {
    const result = aggregateAttempts([
      attempt({ pass: false, alupecAfter: 40, alupecDelta: -20 }),
      attempt({ pass: false, alupecAfter: 45, alupecDelta: -15 }),
      attempt({ pass: true, alupecAfter: 80, alupecDelta: 20 }),
    ]);
    expect(result.pass).toBe(false);
    expect(result.alupecDelta).toBeLessThan(0);
    expect(result.failedGates).toContain("alupec-regression");
  });
});
