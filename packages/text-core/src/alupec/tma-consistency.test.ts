import { describe, it, expect, beforeEach } from "vitest";
import { createLinter, ALUPECLinter } from "./linter.js";
import { TMA_CONSISTENCY_RULE } from "./rules/tma-consistency.js";

describe("TMA Consistency Rule", () => {
  let linter: ALUPECLinter;

  beforeEach(() => {
    linter = createLinter();
    linter.register(TMA_CONSISTENCY_RULE);
  });

  const tmaAnnotations = (text: string) =>
    linter.lint(text).filter((a) => a.rule_id === "ALUPEC_TMA_INCONSISTENT");

  describe("Should Flag (Inconsistent)", () => {
    it("should flag ta when sta is dominant (3 sta + 1 ta)", () => {
      const text = "N sta kume. El sta bebe. Bu sta kanta. Nos ta traba.";
      const anns = tmaAnnotations(text);

      expect(anns).toHaveLength(1);
      expect(anns[0]!.data?.found).toBe("ta");
      // FR-001: TMA is lint-only; no autofix until disambiguation matures.
      expect(anns[0]!.data?.expected).toBeUndefined();
      expect(anns[0]!.severity).toBe("warning");
    });

    it("should flag sta when ta is dominant (3 ta + 1 sta)", () => {
      const text = "N ta kume. El ta bebe. Bu ta kanta. Nos sta traba.";
      const anns = tmaAnnotations(text);

      expect(anns).toHaveLength(1);
      expect(anns[0]!.data?.found).toBe("sta");
      expect(anns[0]!.data?.expected).toBeUndefined();
    });

    it("should flag sa when ta is dominant (3 ta + 1 sa)", () => {
      const text = "N ta kume. El ta bebe. Bu ta kanta. Nos sa traba.";
      const anns = tmaAnnotations(text);

      expect(anns).toHaveLength(1);
      expect(anns[0]!.data?.found).toBe("sa");
      expect(anns[0]!.data?.expected).toBeUndefined();
    });

    it("should flag with strong dominance (5 sta + 1 ta)", () => {
      const text =
        "N sta kume. El sta bebe. Bu sta kanta. Es sta papia. Ami sta skrebe. Nos ta traba.";
      const anns = tmaAnnotations(text);

      expect(anns).toHaveLength(1);
      expect(anns[0]!.data?.found).toBe("ta");
      expect(anns[0]!.data?.expected).toBeUndefined();
    });
  });

  describe("Should NOT Flag (Consistent or Insufficient Data)", () => {
    it("should not flag when all ta", () => {
      const text = "N ta kume. El ta bebe. Nos ta traba.";
      expect(tmaAnnotations(text)).toHaveLength(0);
    });

    it("should not flag when all sta", () => {
      const text = "N sta kume. El sta bebe. Nos sta traba.";
      expect(tmaAnnotations(text)).toHaveLength(0);
    });

    it("should not flag when all sa", () => {
      const text = "N sa kume. El sa bebe. Nos sa traba.";
      expect(tmaAnnotations(text)).toHaveLength(0);
    });

    it("should not flag with only 1 marker", () => {
      const text = "N ta kume.";
      expect(tmaAnnotations(text)).toHaveLength(0);
    });

    it("should not flag with only 2 markers", () => {
      const text = "N ta kume. El sta bebe.";
      expect(tmaAnnotations(text)).toHaveLength(0);
    });

    it("should not flag equal distribution (no clear dominant)", () => {
      // 2 ta + 2 sta = 50/50, confidence 0.5 < 0.7
      const text = "N ta kume. El ta bebe. Nos sta traba. Bu sta kanta.";
      expect(tmaAnnotations(text)).toHaveLength(0);
    });

    it("should not flag 2:1 split (below 0.7 threshold)", () => {
      // 2/3 = 0.667 < 0.7
      const text = "N sta kume. El sta bebe. Nos ta traba.";
      expect(tmaAnnotations(text)).toHaveLength(0);
    });

    it("should not flag when no marker reaches 0.7 (4 sta + 1 ta + 1 sa)", () => {
      // 4/6 = 0.667 < 0.7
      const text =
        "N sta kume. El sta bebe. Bu sta kanta. Es sta papia. Nos ta traba. Bo sa bai.";
      expect(tmaAnnotations(text)).toHaveLength(0);
    });

    it("should not flag text without any TMA markers", () => {
      const text = "Kriolu e un lingua bonitu.";
      expect(tmaAnnotations(text)).toHaveLength(0);
    });
  });

  describe("Word Boundary Handling", () => {
    it('should not match ta inside words like "batata"', () => {
      const text = "N sta kume batata. El sta bebe. Nos sta traba.";
      expect(tmaAnnotations(text)).toHaveLength(0);
    });

    it("should not match sta inside longer words", () => {
      const text = "N ta ba na festa. El ta kume. Nos ta traba.";
      expect(tmaAnnotations(text)).toHaveLength(0);
    });

    it("should recognise all sta and not double-count as ta", () => {
      const text = "N sta kume. El sta bebe. Nos sta traba.";
      expect(tmaAnnotations(text)).toHaveLength(0);
    });
  });

  describe("Annotation Range", () => {
    it("should have correct range offsets", () => {
      // 3 sta + 1 ta = 4 total, sta dominant at 0.75
      const text = "N sta kume. El sta bebe. Bu sta kanta. Nos ta traba.";
      const anns = tmaAnnotations(text);

      expect(anns).toHaveLength(1);
      const ann = anns[0];
      const slice = text.slice(ann!.range.start, ann!.range.end);
      expect(slice).toBe("ta");
    });

    it("should preserve original case in found", () => {
      // 3 Sta + 1 Ta
      const text = "N Sta kume. El Sta bebe. Bu Sta kanta. Nos Ta traba.";
      const anns = tmaAnnotations(text);

      expect(anns).toHaveLength(1);
      expect(anns[0]!.data?.found).toBe("Ta");
    });
  });

  describe("FR-002 — sta + adj is not a TMA marker", () => {
    // Setup: each text has 3 progressive `ta + <unknown>` (kept) + N stative
    // `sta + adj` (must be dropped). With FR-002 working, `sta` count is 0,
    // so `ta` is consistent and no diagnostic fires.
    const cases: Array<[string, string]> = [
      ["sta kenti", "Sta kenti! N ta kume. El ta bebe. Bu ta kanta."],
      [
        "sta koretu (mid-sentence)",
        "Si syntax sta koretu ma N ta kume. El ta bebe. Bu ta kanta.",
      ],
      ["sta bon", "Kel presu li sta bon! N ta kume. El ta bebe. Bu ta kanta."],
    ];
    for (const [label, text] of cases) {
      it(`drops sta from marker count for: ${label}`, () => {
        expect(tmaAnnotations(text)).toHaveLength(0);
      });
    }
  });

  describe("FR-002 — sta na <noun> is locative, not TMA", () => {
    it("drops sta-na-lista from marker count", () => {
      const text =
        'print("buska nau sta na lista."). N ta kume. El ta bebe. Bu ta kanta.';
      // `sta na lista` is locative; with FR-002 the `sta` is filtered (loc-na)
      // and the `sta na` marker is gone entirely, so only the 3 `ta` count.
      expect(tmaAnnotations(text)).toHaveLength(0);
    });

    it("drops vogais_nomi sta na vogais", () => {
      const text =
        "vogais_nomi sta na vogais. N ta kume. El ta bebe. Bu ta kanta.";
      expect(tmaAnnotations(text)).toHaveLength(0);
    });
  });

  describe("FR-003 — sta-final-punct drops from count", () => {
    it("Sta un pokitu karu. counts no sta", () => {
      // The first `sta` is followed by `un` — not punct/adj/loc-na, so it
      // stays. Use a clearer punct-only case:
      const text = "Sim, sta. N ta kume. El ta bebe. Bu ta kanta.";
      expect(tmaAnnotations(text)).toHaveLength(0);
    });
  });

  describe("FR-002 — real progressive sta ta is still detected", () => {
    it("el sta ta korre matches the multi-word sta ta marker", () => {
      // 3 `ta` + 1 `sta ta` — the longest-match algorithm claims `sta ta`,
      // leaving no bare `sta` to filter. `ta` is dominant 3/4 = 0.75.
      const text = "el sta ta korre. N ta kume. El ta bebe. Bu ta kanta.";
      const anns = tmaAnnotations(text);
      expect(anns).toHaveLength(1);
      expect(anns[0]!.data?.found).toBe("sta ta");
    });
  });

  describe("FR-003 — synthetic-doc acceptance", () => {
    const buildDoc = (
      staAdj: number,
      taAdj: number,
      taVerb: number,
      sataVerb: number
    ) => {
      const lines: string[] = [];
      for (let i = 0; i < staAdj; i++) lines.push("N sta bon.");
      for (let i = 0; i < taAdj; i++) lines.push("N ta klaru.");
      // Use a known verb so getVerbSet().has() returns true.
      for (let i = 0; i < taVerb; i++) lines.push("N ta odja.");
      for (let i = 0; i < sataVerb; i++) lines.push("N sata odja.");
      return lines.join(" ");
    };

    it("10 sta+adj + 10 ta+adj + 10 ta+verb → zero diagnostics", () => {
      const text = buildDoc(10, 10, 10, 0);
      expect(tmaAnnotations(text)).toHaveLength(0);
    });

    it("+3 sata+verb → 3 diagnostics for sata", () => {
      const text = buildDoc(10, 10, 10, 3);
      const anns = tmaAnnotations(text);
      expect(anns).toHaveLength(3);
      for (const a of anns) {
        expect(a.data?.found).toBe("sata");
      }
    });
  });

  describe("FR-001 — Autofix is suppressed (lint-only)", () => {
    it("applyFix is a no-op when expected is undefined", () => {
      const text = "N sta kume. El sta bebe. Bu sta kanta. Nos ta traba.";
      const anns = tmaAnnotations(text);

      expect(anns).toHaveLength(1);
      const fixed = linter.applyFix(text, anns[0]!);
      // Spec FR-001 AC: papia fix is a no-op for ALUPEC_TMA_INCONSISTENT.
      expect(fixed).toBe(text);
    });

    it("emits a useful lint diagnostic even though no autofix is offered", () => {
      const text = "N sta kume. El sta bebe. Bu sta kanta. Nos ta traba.";
      const anns = tmaAnnotations(text);

      expect(anns).toHaveLength(1);
      expect(anns[0]!.message).toMatch(/Inconsistent TMA marker/i);
      expect(anns[0]!.data?.found).toBe("ta");
    });
  });
});
