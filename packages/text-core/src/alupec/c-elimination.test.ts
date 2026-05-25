import { describe, it, expect, beforeEach } from "vitest";
import { ALUPECLinter, createLinter } from "./linter.js";
import {
  C_ELISION_RULES,
  C_HARD_RULE,
  C_SOFT_RULE,
  Q_RULE,
} from "./rules/c-elimination.js";

describe("c/q elimination rules", () => {
  let linter: ALUPECLinter;

  beforeEach(() => {
    linter = createLinter();
    linter.registerAll(C_ELISION_RULES);
  });

  const flags = (text: string, ruleId: string) =>
    linter.lint(text).filter((a) => a.rule_id === ruleId);

  describe("C_HARD (→ k)", () => {
    for (const word of ["casa", "como", "nunca", "claru", "kuza-cuza"]) {
      it(`flags hard c in \`${word}\``, () => {
        expect(flags(word, "ALUPEC_ORTHO_C_HARD").length).toBeGreaterThan(0);
      });
    }

    it("does NOT flag `chiga` by C_HARD (following h owned by DIGRAPH_TX)", () => {
      expect(flags("chiga", "ALUPEC_ORTHO_C_HARD")).toHaveLength(0);
    });

    it("does NOT flag soft c (`cidade`) by C_HARD", () => {
      expect(flags("cidade", "ALUPEC_ORTHO_C_HARD")).toHaveLength(0);
    });

    for (const word of ["cêdo", "cî"]) {
      it(`does NOT flag c before a circumflex front vowel (\`${word}\`) by C_HARD`, () => {
        // `c` is soft (/s/) before any front vowel, circumflex included — these
        // belong to C_SOFT ("use s"), not C_HARD ("use k").
        expect(flags(word, "ALUPEC_ORTHO_C_HARD")).toHaveLength(0);
      });
    }

    it("flags c before an acute back vowel (`cá`)", () => {
      expect(flags("cá", "ALUPEC_ORTHO_C_HARD")).toHaveLength(1);
    });
  });

  describe("C_SOFT (→ s)", () => {
    for (const word of ["cidade", "centru", "cinku"]) {
      it(`flags soft c in \`${word}\``, () => {
        expect(flags(word, "ALUPEC_ORTHO_C_SOFT").length).toBeGreaterThan(0);
      });
    }

    it("does NOT flag hard c (`casa`) by C_SOFT", () => {
      expect(flags("casa", "ALUPEC_ORTHO_C_SOFT")).toHaveLength(0);
    });

    for (const word of ["cé", "cí"]) {
      it(`flags c before an acute front vowel (\`${word}\`)`, () => {
        expect(flags(word, "ALUPEC_ORTHO_C_SOFT")).toHaveLength(1);
      });
    }

    for (const word of ["cê", "cî"]) {
      it(`flags c before a circumflex front vowel (\`${word}\`)`, () => {
        // Regression: circumflex front vowels were previously omitted from both
        // patterns, so `cêdo` fell through to C_HARD ("use k") instead of
        // C_SOFT ("use s"). The correct ALUPEC rewrite is `sedo`.
        expect(flags(word, "ALUPEC_ORTHO_C_SOFT")).toHaveLength(1);
      });
    }
  });

  describe("Q (→ k / ku)", () => {
    for (const word of ["que", "aquel", "quatru", "quandu", "iraq"]) {
      it(`flags q in \`${word}\``, () => {
        expect(flags(word, "ALUPEC_ORTHO_Q").length).toBeGreaterThan(0);
      });
    }

    it("captures the `qu` cluster before a vowel", () => {
      const f = flags("quatru", "ALUPEC_ORTHO_Q");
      expect(f).toHaveLength(1);
      expect(f[0]!.data?.found?.toLowerCase()).toBe("qu");
    });

    it("captures a bare `q` when no vowel follows", () => {
      const f = flags("iraq", "ALUPEC_ORTHO_Q");
      expect(f).toHaveLength(1);
      expect(f[0]!.data?.found?.toLowerCase()).toBe("q");
    });
  });

  describe("defuse-first posture (FR-002)", () => {
    it("all c/q matches are warning severity with no autofix", () => {
      const text = "casa cidade que quatru";
      const anns = linter
        .lint(text)
        .filter((a) => a.rule_id.startsWith("ALUPEC_ORTHO_"));
      expect(anns.length).toBeGreaterThan(0);
      for (const a of anns) {
        expect(a.severity).toBe("warning");
        expect(a.data?.expected).toBeUndefined();
      }
    });

    it("applyFix does not mutate c/q matches (no expected)", () => {
      const text = "casa";
      const ann = linter
        .lint(text)
        .find((a) => a.rule_id === "ALUPEC_ORTHO_C_HARD");
      expect(ann).toBeDefined();
      expect(linter.applyFix(text, ann!)).toBe(text);
    });
  });

  describe("carve-outs", () => {
    it("suppresses proper nouns / brands (`Cabo`, `Cisco`, `Chrome`)", () => {
      for (const brand of ["Cabo", "Cisco", "Chrome"]) {
        const anns = linter
          .lint(brand)
          .filter((a) => a.rule_id.startsWith("ALUPEC_ORTHO_"));
        expect(anns).toHaveLength(0);
      }
    });

    it("suppresses lowercase `cabo` too (allowlist is case-insensitive — known trade-off)", () => {
      // `cabo` is allowlisted for Cabo Verde / Cabo Frio. Because isProperNoun
      // lowercases before lookup, common-word uses of `cabo` (rope/end) are
      // also suppressed. Accepted per spec 046 FR-001 (defuse-first, warning tier).
      const anns = linter
        .lint("fim di cabo")
        .filter((a) => a.rule_id.startsWith("ALUPEC_ORTHO_"));
      expect(anns).toHaveLength(0);
    });

    it("suppresses parenthetical English glosses (`enkadea (cache)`)", () => {
      const anns = linter
        .lint("enkadea (cache)")
        .filter((a) => a.rule_id.startsWith("ALUPEC_ORTHO_"));
      expect(anns).toHaveLength(0);
    });

    it("suppresses matches inside code fences (skipMask)", () => {
      const text = "```\ncasa que cidade\n```";
      const anns = linter
        .lint(text)
        .filter((a) => a.rule_id.startsWith("ALUPEC_ORTHO_"));
      expect(anns).toHaveLength(0);
    });

    it("suppresses matches inside inline code (skipMask)", () => {
      const anns = linter
        .lint("Bu ten `casa` na kódigu")
        .filter((a) => a.rule_id.startsWith("ALUPEC_ORTHO_"));
      // `kódigu` has no c/q; only the inline-coded `casa` would match and is masked
      expect(anns).toHaveLength(0);
    });

    it("defers `co` — owned by K_APOSTROPHE (→ `ku`), so c/q stays silent", () => {
      // Whole-word `co` is owned by a more specific rule; the generic "use k"
      // hint would point at the still-wrong `ko`. (Cross-rule ownership is
      // asserted in linter.test.ts where ALL_ALUPEC_RULES is registered.)
      expect(
        linter
          .lint("N ta papia co bo")
          .filter((a) => a.rule_id.startsWith("ALUPEC_ORTHO_"))
      ).toHaveLength(0);
    });

    it("defers `porque` — owned by PORQUE calque (→ `pamodi`), so c/q stays silent", () => {
      expect(
        linter
          .lint("porque N ten fómi")
          .filter((a) => a.rule_id.startsWith("ALUPEC_ORTHO_"))
      ).toHaveLength(0);
    });

    it("deferral is case-insensitive (`Co`, `Porque`)", () => {
      for (const word of ["Co", "Porque"]) {
        expect(
          linter.lint(word).filter((a) => a.rule_id.startsWith("ALUPEC_ORTHO_"))
        ).toHaveLength(0);
      }
    });

    it("does NOT over-suppress non-owned hard-c lookalikes (`contu` still flags)", () => {
      // Guard against the skip set being too broad: `contu` is a hard-c word
      // that no other rule owns, so C_HARD must still flag it.
      expect(
        linter.lint("contu").filter((a) => a.rule_id === "ALUPEC_ORTHO_C_HARD")
          .length
      ).toBeGreaterThan(0);
    });

    it("suppresses words in the user dictionary", () => {
      const anns = linter
        .lint("casa", {
          userWords: [
            {
              id: "u1",
              word: "casa",
              source: "user",
              createdAt: new Date().toISOString(),
            },
          ],
        })
        .filter((a) => a.rule_id.startsWith("ALUPEC_ORTHO_"));
      expect(anns).toHaveLength(0);
    });
  });

  describe("rule metadata", () => {
    it("all three rules use the orthography category", () => {
      for (const rule of [C_HARD_RULE, C_SOFT_RULE, Q_RULE]) {
        expect(rule.category).toBe("orthography");
        expect(rule.severity).toBe("warning");
      }
    });
  });
});
