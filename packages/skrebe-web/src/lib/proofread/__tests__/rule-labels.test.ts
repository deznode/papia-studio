import { describe, expect, it } from "vitest";

import {
  CATEGORY_TO_LABEL,
  RULE_ID_TO_LABEL,
  chipsFromProposal,
  isValidRuleId,
  ruleIdToLabel,
} from "@/lib/proofread/rule-labels";

describe("isValidRuleId", () => {
  it("accepts current uppercase canonical IDs", () => {
    expect(isValidRuleId("ALUPEC_CALQUE_MAS")).toBe(true);
    expect(isValidRuleId("GLOSSARY_MUST_HOUSE")).toBe(true);
  });

  it("accepts forward-looking lowercase IDs with dots and dashes", () => {
    expect(isValidRuleId("alupec.tx-digraph")).toBe(true);
    expect(isValidRuleId("glossary.avoid-pra")).toBe(true);
  });

  it("rejects junk and degenerate values", () => {
    expect(isValidRuleId("")).toBe(false);
    expect(isValidRuleId("3")).toBe(false);
    expect(isValidRuleId("AB")).toBe(false); // 2 chars — too short
    expect(isValidRuleId(" leading-space")).toBe(false);
    expect(isValidRuleId("9abc")).toBe(false); // must start with a letter
  });
});

describe("ruleIdToLabel", () => {
  it("uses the curated label when present", () => {
    expect(ruleIdToLabel("ALUPEC_TX_DIGRAPH")).toBe("Digraph");
    expect(ruleIdToLabel("GLOSSARY_MUST_HOUSE")).toBe("Glossary");
    expect(ruleIdToLabel("ALUPEC_FORBIDDEN_ACCENT_ACUTE")).toBe("Accent");
  });

  it("falls back to title-cased leaf segment for unknown IDs", () => {
    expect(ruleIdToLabel("ALUPEC_NEW_RULE")).toBe("New rule");
    expect(ruleIdToLabel("alupec.tx-digraph")).toBe("Tx digraph");
    expect(ruleIdToLabel("STYLE_RUNON")).toBe("Runon");
  });

  it("returns the raw ID when stripping leaves nothing meaningful", () => {
    expect(ruleIdToLabel("X")).toBe("X");
  });
});

describe("chipsFromProposal", () => {
  it("clamps to three chips, rule-ID labels first, then categories", () => {
    const chips = chipsFromProposal({
      categories: ["orthography"],
      ruleIds: ["ALUPEC_CALQUE_MAS", "ALUPEC_FORBIDDEN_ACCENT_ACUTE"],
    });
    expect(chips).toEqual(["Calque", "Accent", "Orthography"]);
  });

  it("drops junk rule IDs at the chip layer", () => {
    const chips = chipsFromProposal({
      categories: ["orthography"],
      ruleIds: ["3", "", "ALUPEC_TX_DIGRAPH"],
    });
    expect(chips).toEqual(["Digraph", "Orthography"]);
    expect(chips).not.toContain("3");
  });

  it("dedups case-insensitively across rule IDs and categories", () => {
    // A glossary rule + the `glossary` category would both label as
    // "Glossary"; the chip should appear once.
    const chips = chipsFromProposal({
      categories: ["glossary"],
      ruleIds: ["GLOSSARY_MUST_HOUSE"],
    });
    expect(chips).toEqual(["Glossary"]);
  });

  it("never emits uppercase chip labels (refactor W2: drops `uppercase` class)", () => {
    const chips = chipsFromProposal({
      categories: ["orthography", "register"],
      ruleIds: ["ALUPEC_CALQUE_MAS"],
    });
    for (const chip of chips) {
      expect(chip).not.toBe(chip.toUpperCase());
    }
  });

  it("returns empty array when there is nothing valid to surface", () => {
    expect(chipsFromProposal({ categories: [], ruleIds: ["", "3"] })).toEqual(
      []
    );
  });

  it("category fallback handles unknown enum values gracefully", () => {
    // Defense in depth: a future category not yet typed in
    // `ProofreadCategory` should still render readably.
    const chips = chipsFromProposal({
      categories: ["NEW_CATEGORY" as never],
      ruleIds: [],
    });
    expect(chips).toEqual(["New_category"]);
  });
});

describe("module exports", () => {
  it("RULE_ID_TO_LABEL covers all rule IDs used in proofread-examples.ts", () => {
    const seen = [
      "ALUPEC_CALQUE_MAS",
      "ALUPEC_FORBIDDEN_ACCENT_ACUTE",
      "GLOSSARY_MUST_HOUSE",
      "ALUPEC_C_HARD",
      "GLOSSARY_AVOID_PRA",
      "ALUPEC_FUNCTION_WORD_PA",
    ];
    for (const id of seen) {
      expect(RULE_ID_TO_LABEL[id]).toBeTruthy();
    }
  });

  it("CATEGORY_TO_LABEL covers all four ProofreadCategory enum values", () => {
    expect(CATEGORY_TO_LABEL.orthography).toBe("Orthography");
    expect(CATEGORY_TO_LABEL.glossary).toBe("Glossary");
    expect(CATEGORY_TO_LABEL.style).toBe("Style");
    expect(CATEGORY_TO_LABEL.register).toBe("Register");
  });
});
