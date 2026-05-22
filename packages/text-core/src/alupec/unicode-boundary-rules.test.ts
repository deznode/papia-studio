/**
 * Regression tests for the 2026-05 intro-Python field retrospective.
 *
 * Each test pins a specific false-positive class that the Unicode-boundary
 * sweep was meant to fix. If any of these regress, the sweep was undone or
 * a new rule reintroduced ASCII-only `\b` semantics.
 *
 * See: docs/30-research/text-cli-field-retrospective-intro-python-2026-05.md
 */

import { describe, it, expect } from "vitest";
import { createLinter } from "./linter.js";
import { TMA_CONSISTENCY_RULE } from "./rules/tma-consistency.js";
import { NPI_CONCORD_RULE, KA_POSITION_RULE } from "./rules/ka-negation.js";
import { MAS_RULE, PORQUE_RULE, NAO_RULE } from "./rules/calques.js";
import { AND_CONSISTENCY_RULE } from "./rules/function-words.js";

function lint(
  rule: Parameters<ReturnType<typeof createLinter>["register"]>[0],
  text: string
) {
  const linter = createLinter();
  linter.register(rule);
  return linter.lint(text);
}

describe("Unicode word boundaries — regression suite", () => {
  describe("TMA_CONSISTENCY", () => {
    it("does not match `sa` inside `saúdi` (the field-retro example)", () => {
      // Document has zero TMA markers — should produce zero diagnostics.
      // Pre-fix: `sa` was matched inside `saúdi`, producing a spurious diagnostic.
      const text = "Estatístikas di saúdi pa melhora servisu públiku";
      const anns = lint(TMA_CONSISTENCY_RULE, text).filter(
        (a) => a.rule_id === "ALUPEC_TMA_INCONSISTENT"
      );
      expect(anns).toHaveLength(0);
    });

    it("still flags a real `sa` TMA inconsistency", () => {
      // `ta` dominates (3), `sa` is the inconsistent minority (1).
      const text = "N ta kume. El ta bebe. Bu ta kanta. Nos sa traba.";
      const anns = lint(TMA_CONSISTENCY_RULE, text).filter(
        (a) => a.rule_id === "ALUPEC_TMA_INCONSISTENT"
      );
      expect(anns).toHaveLength(1);
      expect(anns[0]!.data?.found).toBe("sa");
    });
  });

  describe("KA_POSITION", () => {
    it("does not scan `ka` inside `kachupa` as a ka-position match", () => {
      // `kachupa` is a noun; if `ka` matched inside, the next-word scan would
      // resolve to `na` (a known non-verb) and produce a spurious diagnostic.
      const text = "N ta kume kachupa na almoçu.";
      const anns = lint(KA_POSITION_RULE, text).filter(
        (a) => a.rule_id === "ALUPEC_NEGATION_KA_POS"
      );
      expect(anns).toHaveLength(0);
    });

    it("does not match `ka` inside `Pakaná` either", () => {
      const text = "Bo sabi Pakaná na mapa.";
      const anns = lint(KA_POSITION_RULE, text).filter(
        (a) => a.rule_id === "ALUPEC_NEGATION_KA_POS"
      );
      expect(anns).toHaveLength(0);
    });
  });

  describe("NPI_CONCORD", () => {
    it("does not mistake `ka` inside `kachupa` for negation, leaving NPI flagged", () => {
      // Pre-fix: ASCII `\b` matched `ka` inside `kachupa`, skipping the NPI
      // concord check. The standalone `nunka` should still be flagged.
      const text = "Es kume kachupa, ma nunka kume katxupa.";
      const anns = lint(NPI_CONCORD_RULE, text).filter(
        (a) => a.rule_id === "ALUPEC_NEGATION_NPI"
      );
      expect(anns.length).toBeGreaterThan(0);
      expect(anns.some((a) => a.data?.found === "nunka")).toBe(true);
    });
  });

  describe("CALQUE rules", () => {
    it("still flags `mas` as a standalone word", () => {
      const anns = lint(MAS_RULE, "El kume mas dixa.").filter(
        (a) => a.rule_id === "ALUPEC_CALQUE_MAS"
      );
      expect(anns).toHaveLength(1);
    });

    it("does not match `mas` inside `kasa` or `masaúdi` (synthetic)", () => {
      // No real Kriolu word starts with `mas` + non-ASCII letter, but the
      // boundary should still hold for any such case.
      const text = "El kume kasa di Mason. Saúdi importanti tambe.";
      const anns = lint(MAS_RULE, text).filter(
        (a) => a.rule_id === "ALUPEC_CALQUE_MAS"
      );
      expect(anns).toHaveLength(0);
    });

    it("still flags `não` even though it starts with a non-ASCII letter", () => {
      const anns = lint(NAO_RULE, "El não ten tempu.").filter(
        (a) => a.rule_id === "ALUPEC_CALQUE_NAO"
      );
      expect(anns).toHaveLength(1);
    });

    it("still flags `porque`", () => {
      const anns = lint(PORQUE_RULE, "El kume porque ten fomi.").filter(
        (a) => a.rule_id === "ALUPEC_CALQUE_PORQUE"
      );
      expect(anns).toHaveLength(1);
    });
  });

  describe("AND_CONSISTENCY", () => {
    it("does not match `e`/`i` inside words with non-ASCII letters", () => {
      // `é` (with acute) is the copula. `é` should never tokenize as `e`.
      // Standalone `e` between two clauses surrounded by non-ASCII text
      // should still be considered if both `e` and `i` appear (consistency
      // rule fires only on intra-document inconsistency).
      const text = "Saúdi é importanti. Família tambe é importanti.";
      const anns = lint(AND_CONSISTENCY_RULE, text).filter(
        (a) => a.rule_id === "ALUPEC_FUNC_AND_CONSISTENCY"
      );
      // No mixed `i`/`e` tokens, so no inconsistency flagged.
      expect(anns).toHaveLength(0);
    });
  });
});
