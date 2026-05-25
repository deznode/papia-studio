import { describe, it, expect, beforeEach } from "vitest";
import { ALUPECLinter, createLinter } from "./linter.js";
import { FORBIDDEN_CHAR_RULES } from "./rules/forbidden-chars.js";

describe("forbidden-char rules: ñ + circumflex/grave (spec 046)", () => {
  let linter: ALUPECLinter;

  beforeEach(() => {
    linter = createLinter();
    linter.registerAll(FORBIDDEN_CHAR_RULES);
  });

  const byRule = (text: string, ruleId: string) =>
    linter.lint(text).filter((a) => a.rule_id === ruleId);

  describe("TILDE_N (ñ → nh, error + autofix)", () => {
    it("flags ñ as an error and suggests nh", () => {
      const anns = byRule("niño", "ALUPEC_CHAR_TILDE_N");
      expect(anns).toHaveLength(1);
      expect(anns[0]!.severity).toBe("error");
      expect(anns[0]!.data?.found).toBe("ñ");
      expect(anns[0]!.data?.expected).toBe("nh");
    });

    it("autofixes niño → ninho", () => {
      const text = "niño";
      const ann = byRule(text, "ALUPEC_CHAR_TILDE_N")[0]!;
      expect(linter.applyFix(text, ann)).toBe("ninho");
    });

    it("preserves case: Ñ → Nh", () => {
      const text = "Ñ";
      const ann = byRule(text, "ALUPEC_CHAR_TILDE_N")[0]!;
      expect(ann.data?.found).toBe("Ñ");
      expect(linter.applyFix(text, ann)).toBe("Nh");
    });

    it("is suppressed inside code fences (skipMask)", () => {
      expect(byRule("```\nniño\n```", "ALUPEC_CHAR_TILDE_N")).toHaveLength(0);
    });
  });

  describe("CIRCUMFLEX_GRAVE (â ê î ô û à, warning, no autofix)", () => {
    for (const mark of ["â", "ê", "î", "ô", "û", "à"]) {
      it(`flags \`${mark}\` as a warning with no autofix`, () => {
        const anns = byRule(`x${mark}x`, "ALUPEC_CHAR_CIRCUMFLEX_GRAVE");
        expect(anns).toHaveLength(1);
        expect(anns[0]!.severity).toBe("warning");
        expect(anns[0]!.data?.found?.toLowerCase()).toBe(mark);
        expect(anns[0]!.data?.expected).toBeUndefined();
      });
    }

    it("does NOT flag valid acute accents (á é í ó ú)", () => {
      for (const ok of ["á", "é", "í", "ó", "ú"]) {
        expect(byRule(`x${ok}x`, "ALUPEC_CHAR_CIRCUMFLEX_GRAVE")).toHaveLength(
          0
        );
      }
    });

    it("emits no autofix when applyFix is called", () => {
      const text = "xâx";
      const ann = byRule(text, "ALUPEC_CHAR_CIRCUMFLEX_GRAVE")[0]!;
      expect(linter.applyFix(text, ann)).toBe(text);
    });

    it("is suppressed inside inline code (skipMask)", () => {
      expect(
        byRule("Bu ten `xâx` li", "ALUPEC_CHAR_CIRCUMFLEX_GRAVE")
      ).toHaveLength(0);
    });
  });
});
