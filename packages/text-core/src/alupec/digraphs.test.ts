import { describe, it, expect, beforeEach } from "vitest";
import { ALUPECLinter, createLinter } from "./linter.js";
import { CH_TO_TX_RULE } from "./rules/digraphs.js";

describe("CH_TO_TX brand/proper-noun allowlist", () => {
  let linter: ALUPECLinter;

  beforeEach(() => {
    linter = createLinter();
    linter.register(CH_TO_TX_RULE);
  });

  const chFlags = (text: string) =>
    linter.lint(text).filter((a) => a.rule_id === "ALUPEC_DIGRAPH_TX");

  describe("Still flags real Kriolu false-friends (true positives)", () => {
    for (const word of ["chiga", "chora", "chefo", "chama"]) {
      it(`flags \`${word}\``, () => {
        expect(chFlags(word)).toHaveLength(1);
      });
    }

    it("flags chiga inside a Kriolu sentence", () => {
      const flags = chFlags("El chiga sedo na merkadu.");
      expect(flags).toHaveLength(1);
      expect(flags[0]!.data?.found).toBe("ch");
      expect(flags[0]!.data?.expected).toBe("tx");
    });
  });

  describe("Does NOT flag brand names (allowlist)", () => {
    const brands = [
      "ChatGPT",
      "Chrome",
      "Cherokee",
      "Chia",
      "Chicago",
      "Chechen",
    ];

    for (const brand of brands) {
      it(`does not flag \`${brand}\` standalone`, () => {
        expect(chFlags(brand)).toHaveLength(0);
      });

      it(`does not flag \`${brand}\` in a sentence`, () => {
        const text = `E uza ${brand} pa traduzi.`;
        expect(chFlags(text)).toHaveLength(0);
      });
    }
  });

  describe("Case-insensitivity of the allowlist", () => {
    it("does not flag CHATGPT (all caps)", () => {
      expect(chFlags("Eu uzo CHATGPT na ManÃ£.")).toHaveLength(0);
    });

    it("does not flag chatgpt (all lowercase)", () => {
      expect(chFlags("chatgpt e um modelu di llm")).toHaveLength(0);
    });

    it("does not flag ChaTgPt (mixed case)", () => {
      expect(chFlags("Pa kel projetu, eu uza ChaTgPt.")).toHaveLength(0);
    });
  });

  describe("Negative — hypothetical non-allowlisted Cha word still flagged", () => {
    it("flags a `Cha` word that is not on the allowlist", () => {
      // 'chada' (synthetic) is NOT on the brand list, so it should be flagged.
      const flags = chFlags("Chada");
      expect(flags).toHaveLength(1);
      expect(flags[0]!.data?.found).toBe("Ch");
      expect(flags[0]!.data?.expected).toBe("Tx");
    });
  });

  describe("FR-007 — Parenthetical English jargon allowlist", () => {
    it("does not flag `enkadea (chain)` (translation gloss)", () => {
      expect(chFlags("Bo pode enkadea (chain) vários métodus.")).toHaveLength(
        0
      );
    });

    it("does not flag `kade (cache) ta funsiona`", () => {
      expect(chFlags("kade (cache) ta funsiona dipos.")).toHaveLength(0);
    });

    it("does not flag `muda (change)` mid-sentence", () => {
      expect(
        chFlags("Bo pode muda (change) na meiu di operason.")
      ).toHaveLength(0);
    });

    it("still flags real `chiga` violations (not in jargon allowlist)", () => {
      expect(chFlags("El chiga sedo na merkadu.")).toHaveLength(1);
    });

    it("still flags `chora pa kel` (not inside parens)", () => {
      expect(chFlags("chora pa kel")).toHaveLength(1);
    });

    it("still flags `(chain)` when not preceded by a Kriolu-like word", () => {
      // `chain` is in jargon list but the parenthetical lacks a Kriolu word
      // preceding it, so the heuristic returns false and the rule still
      // fires.
      expect(chFlags("(chain) sta sodi pa simenti.")).toHaveLength(1);
    });
  });

  describe("Autofix preserves case correctly via the validate path", () => {
    it("Ch → Tx", () => {
      const flags = chFlags("Chama");
      expect(flags[0]!.data?.found).toBe("Ch");
      expect(flags[0]!.data?.expected).toBe("Tx");
    });

    it("CH → TX", () => {
      const flags = chFlags("CHAMA");
      expect(flags[0]!.data?.found).toBe("CH");
      expect(flags[0]!.data?.expected).toBe("TX");
    });

    it("ch → tx", () => {
      const flags = chFlags("chama");
      expect(flags[0]!.data?.found).toBe("ch");
      expect(flags[0]!.data?.expected).toBe("tx");
    });
  });
});
