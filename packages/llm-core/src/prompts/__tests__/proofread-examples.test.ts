import { describe, it, expect } from "vitest";
import {
  PROOFREAD_EXAMPLES,
  exampleCategories,
} from "../__examples__/proofread-examples.js";
import {
  PROOFREAD_CATEGORIES,
  proofreadProposalSchema,
} from "../proofread-schema.js";

describe("PROOFREAD_EXAMPLES (T-10 reference set)", () => {
  it("covers every category in PROOFREAD_CATEGORIES at least once", () => {
    const represented = exampleCategories();
    for (const c of PROOFREAD_CATEGORIES) {
      expect(represented.has(c), `category ${c} missing`).toBe(true);
    }
  });

  it("contains at least one glossary `must` enforcement case", () => {
    const hasMust = PROOFREAD_EXAMPLES.some((ex) =>
      ex.glossary?.some((g) => g.policy === "must")
    );
    expect(hasMust).toBe(true);
  });

  it("contains at least one glossary `avoid` enforcement case", () => {
    const hasAvoid = PROOFREAD_EXAMPLES.some((ex) =>
      ex.glossary?.some((g) => g.policy === "avoid")
    );
    expect(hasAvoid).toBe(true);
  });

  it("contains at least one register-switch case (non-neutral)", () => {
    const hasRegisterSwitch = PROOFREAD_EXAMPLES.some(
      (ex) => ex.register !== "neutral"
    );
    expect(hasRegisterSwitch).toBe(true);
  });

  it("every expected proposal parses against proofreadResponseSchema", () => {
    for (const ex of PROOFREAD_EXAMPLES) {
      const result = proofreadProposalSchema.safeParse(ex.expected);
      expect(result.success, `example ${ex.id} failed schema`).toBe(true);
    }
  });

  it("every example pairs paragraph.id === expected.paragraphId", () => {
    for (const ex of PROOFREAD_EXAMPLES) {
      expect(ex.expected.paragraphId, `id mismatch in ${ex.id}`).toBe(
        ex.paragraph.id
      );
    }
  });

  it("every example expected.before matches the input paragraph verbatim", () => {
    for (const ex of PROOFREAD_EXAMPLES) {
      expect(ex.expected.before, `before drift in ${ex.id}`).toBe(
        ex.paragraph.text
      );
    }
  });

  it("every rationale stays under the 200-char wire cap", () => {
    for (const ex of PROOFREAD_EXAMPLES) {
      expect(
        ex.expected.rationale.length,
        `rationale > 200 in ${ex.id}`
      ).toBeLessThanOrEqual(200);
    }
  });
});
