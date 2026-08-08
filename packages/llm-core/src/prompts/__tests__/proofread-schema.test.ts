import { describe, it, expect } from "vitest";
import {
  PROOFREAD_CATEGORIES,
  proofreadCategorySchema,
  proofreadProposalSchema,
  proofreadResponseSchema,
} from "../proofread-schema.js";

const VALID_PROPOSAL = {
  paragraphId: "a3f9c1d2:0",
  before: "Mas kel kasa é grandi.",
  after: "Ma kel kasa e grandi.",
  rationale:
    "'Mas' is a Portuguese calque for the conjunction 'but'; ALUPEC uses 'ma'. 'é' uses the PT acute accent — drop it.",
  categories: ["orthography"],
  ruleIds: ["ALUPEC_CALQUE_MAS", "ALUPEC_FORBIDDEN_ACCENT_ACUTE"],
};

describe("proofreadCategorySchema", () => {
  it("accepts every category in PROOFREAD_CATEGORIES", () => {
    for (const category of PROOFREAD_CATEGORIES) {
      expect(proofreadCategorySchema.safeParse(category).success).toBe(true);
    }
  });

  it("rejects an unknown category", () => {
    expect(proofreadCategorySchema.safeParse("typo").success).toBe(false);
  });

  it("exposes exactly four categories per FR-005", () => {
    expect(PROOFREAD_CATEGORIES).toEqual([
      "orthography",
      "glossary",
      "style",
      "register",
    ]);
  });
});

describe("proofreadProposalSchema", () => {
  it("parses the minimal example from api-contract.md", () => {
    expect(proofreadProposalSchema.safeParse(VALID_PROPOSAL).success).toBe(
      true
    );
  });

  it("requires a non-empty paragraphId", () => {
    const result = proofreadProposalSchema.safeParse({
      ...VALID_PROPOSAL,
      paragraphId: "",
    });
    expect(result.success).toBe(false);
  });

  // The "at least one category" rule is real, but it is enforced in the
  // route's `filterProposals` (which drops empty-category proposals), NOT
  // here. A schema violation rejects the ENTIRE `generateObject` response,
  // so one no-op proposal would cost every good proposal beside it and
  // return HTTP 500. Observed: a clean paragraph produced
  // `{categories: [], before === after}` and 500'd the whole request.
  it("accepts an empty category list so one bad proposal cannot fail the batch", () => {
    const result = proofreadProposalSchema.safeParse({
      ...VALID_PROPOSAL,
      categories: [],
    });
    expect(result.success).toBe(true);
  });

  it("accepts multiple categories on one proposal", () => {
    const result = proofreadProposalSchema.safeParse({
      ...VALID_PROPOSAL,
      categories: ["orthography", "glossary"],
    });
    expect(result.success).toBe(true);
  });

  // Same reasoning as the empty-category case: an over-long rationale is a
  // wire-payload concern, not grounds for discarding the whole response. The
  // route truncates to 200 in `filterProposals`.
  it("accepts rationale longer than 200 chars — the route truncates it", () => {
    const result = proofreadProposalSchema.safeParse({
      ...VALID_PROPOSAL,
      rationale: "x".repeat(201),
    });
    expect(result.success).toBe(true);
  });

  it("accepts rationale exactly 200 chars", () => {
    const result = proofreadProposalSchema.safeParse({
      ...VALID_PROPOSAL,
      rationale: "x".repeat(200),
    });
    expect(result.success).toBe(true);
  });

  it("accepts empty ruleIds array", () => {
    const result = proofreadProposalSchema.safeParse({
      ...VALID_PROPOSAL,
      ruleIds: [],
    });
    expect(result.success).toBe(true);
  });

  it("rejects a proposal missing required fields", () => {
    const result = proofreadProposalSchema.safeParse({
      paragraphId: "a:0",
      before: "x",
      after: "y",
    });
    expect(result.success).toBe(false);
  });
});

describe("proofreadResponseSchema", () => {
  it("accepts an empty proposals array (no changes needed)", () => {
    expect(proofreadResponseSchema.safeParse({ proposals: [] }).success).toBe(
      true
    );
  });

  it("accepts the minimal response from api-contract.md", () => {
    const result = proofreadResponseSchema.safeParse({
      proposals: [VALID_PROPOSAL],
    });
    expect(result.success).toBe(true);
  });

  it("rejects when proposals is missing", () => {
    expect(proofreadResponseSchema.safeParse({}).success).toBe(false);
  });

  it("rejects when one proposal is malformed even if others are valid", () => {
    const result = proofreadResponseSchema.safeParse({
      proposals: [VALID_PROPOSAL, { paragraphId: "" }],
    });
    expect(result.success).toBe(false);
  });
});
