import { describe, expect, it } from "vitest";
import { createTranslator } from "next-intl";

import {
  RULE_ID_TO_CHIP,
  chipsFromProposal,
  isValidRuleId,
  makeChipLabeler,
  ruleIdToChip,
  type ChipKey,
} from "@/lib/proofread/rule-labels";
import { CATALOGS } from "@/test/intl";

// Real catalogs, not fixtures: editing `en.json` must fail the test that
// depends on the wording (spec 070 FR-006).
const labelerFor = (locale: keyof typeof CATALOGS) => {
  const t = createTranslator({
    locale,
    messages: CATALOGS[locale],
    namespace: "proofread.chips",
  });
  // `createTranslator` types its keys from the catalog; the app's `t` is
  // untyped (see `global.d.ts`), which is what `ChipTranslator` models.
  return makeChipLabeler((key, values) => t(key as never, values as never));
};
const en = labelerFor("en");
const kea = labelerFor("kea");
const ruleIdToLabel = (raw: string) => en(ruleIdToChip(raw));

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

describe("ruleIdToChip → English label", () => {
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
    const chips = chipsFromProposal(
      {
        categories: ["orthography"],
        ruleIds: ["ALUPEC_CALQUE_MAS", "ALUPEC_FORBIDDEN_ACCENT_ACUTE"],
      },
      en
    );
    expect(chips).toEqual(["Calque", "Accent", "Orthography"]);
  });

  it("drops junk rule IDs at the chip layer", () => {
    const chips = chipsFromProposal(
      {
        categories: ["orthography"],
        ruleIds: ["3", "", "ALUPEC_TX_DIGRAPH"],
      },
      en
    );
    expect(chips).toEqual(["Digraph", "Orthography"]);
    expect(chips).not.toContain("3");
  });

  it("dedups case-insensitively across rule IDs and categories", () => {
    // A glossary rule + the `glossary` category would both label as
    // "Glossary"; the chip should appear once.
    const chips = chipsFromProposal(
      {
        categories: ["glossary"],
        ruleIds: ["GLOSSARY_MUST_HOUSE"],
      },
      en
    );
    expect(chips).toEqual(["Glossary"]);
  });

  it("never emits uppercase chip labels (refactor W2: drops `uppercase` class)", () => {
    const chips = chipsFromProposal(
      {
        categories: ["orthography", "register"],
        ruleIds: ["ALUPEC_CALQUE_MAS"],
      },
      en
    );
    for (const chip of chips) {
      expect(chip).not.toBe(chip.toUpperCase());
    }
  });

  it("returns empty array when there is nothing valid to surface", () => {
    expect(
      chipsFromProposal({ categories: [], ruleIds: ["", "3"] }, en)
    ).toEqual([]);
  });

  it("category fallback handles unknown enum values gracefully", () => {
    // Defense in depth: a future category not yet typed in
    // `ProofreadCategory` should still render readably.
    const chips = chipsFromProposal(
      {
        categories: ["NEW_CATEGORY" as never],
        ruleIds: [],
      },
      en
    );
    expect(chips).toEqual(["New_category"]);
  });
});

describe("module exports", () => {
  it("RULE_ID_TO_CHIP covers all rule IDs used in proofread-examples.ts", () => {
    const seen = [
      "ALUPEC_CALQUE_MAS",
      "ALUPEC_FORBIDDEN_ACCENT_ACUTE",
      "GLOSSARY_MUST_HOUSE",
      "ALUPEC_C_HARD",
      "GLOSSARY_AVOID_PRA",
      "ALUPEC_FUNCTION_WORD_PA",
    ];
    for (const id of seen) {
      expect(RULE_ID_TO_CHIP[id]).toBeTruthy();
    }
  });

  it("categories label title-case in English, including AI Draft's `translation`", () => {
    const labels = chipsFromProposal(
      {
        categories: ["orthography", "glossary", "style"],
        ruleIds: [],
      },
      en
    );
    expect(labels).toEqual(["Orthography", "Glossary", "Style"]);
    expect(en({ key: "register" })).toBe("Register");
    expect(en({ key: "translation" })).toBe("Translation");
  });
});

describe("chip labels come from the catalog (spec 070 FR-003)", () => {
  const KEYS: ChipKey[] = [
    "calque",
    "accent",
    "digraph",
    "functionWord",
    "glossary",
    "translation",
    "orthography",
    "style",
    "register",
  ];

  it("every chip key resolves in Kriolu, never to a key path", () => {
    for (const key of KEYS) {
      const label = kea({ key });
      expect(label).not.toContain("proofread.chips");
      expect(label).not.toBe(en({ key }));
    }
  });

  it("letter chips carry their letter as a placeholder", () => {
    expect(en({ key: "letter", letter: "q" })).toBe("Letter q");
    expect(kea({ key: "letter", letter: "q" })).toContain("q");
    // English output unchanged from the pre-catalog "Hard c".
    expect(en(ruleIdToChip("ALUPEC_C_HARD"))).toBe("Hard c");
    expect(kea(ruleIdToChip("ALUPEC_C_HARD"))).toContain("c");
  });

  it("uncurated rule IDs stay identifiers in every locale", () => {
    expect(kea(ruleIdToChip("ALUPEC_NEW_RULE"))).toBe("New rule");
  });

  it("dedup runs on the resolved label, so a glossary rule and category collapse in Kriolu too", () => {
    const chips = chipsFromProposal(
      { categories: ["glossary"], ruleIds: ["GLOSSARY_MUST_HOUSE"] },
      kea
    );
    expect(chips).toHaveLength(1);
  });
});
