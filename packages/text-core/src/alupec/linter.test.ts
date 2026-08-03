/**
 * ALUPEC Linter Tests
 *
 * Tests for the ALUPEC linter with rules including word-list-aware digraph rules.
 * Tests for the "and" conjunction rules live below under their respective
 * describe blocks.
 */

import { describe, it, expect, beforeEach } from "vitest";
import { createLinter, ALUPECLinter } from "./linter.js";
import { ALL_ALUPEC_RULES } from "./index.js";
import { getEntry } from "./wordlist.js";
import {
  AND_CONSISTENCY_RULE,
  AND_COPULA_RULE,
  AND_NP_NUDGE_RULE,
  PRA_RULE,
} from "./rules/function-words.js";
import { J_TO_DJ_RULE } from "./rules/digraphs.js";
import { PHONOLOGY_RULE } from "./rules/phonology.js";

describe("ALUPECLinter", () => {
  let linter: ALUPECLinter;

  beforeEach(() => {
    linter = createLinter();
  });

  describe("Basic Operations", () => {
    it("should create a new linter instance", () => {
      expect(linter).toBeInstanceOf(ALUPECLinter);
    });

    it("should register a single rule", () => {
      linter.register(PRA_RULE);
      expect(linter.getRules()).toHaveLength(1);
    });

    it("should register multiple rules", () => {
      linter.registerAll(ALL_ALUPEC_RULES);
      expect(linter.getRules().length).toBeGreaterThan(0);
    });

    it("should clear all rules", () => {
      linter.registerAll(ALL_ALUPEC_RULES);
      linter.clear();
      expect(linter.getRules()).toHaveLength(0);
    });
  });

  describe("All Rules Integration", () => {
    beforeEach(() => {
      linter.registerAll(ALL_ALUPEC_RULES);
    });

    it("should have multiple rules registered", () => {
      expect(linter.getRules().length).toBeGreaterThan(10);
    });

    it("registers the new orthography (c/q) and diacritic rule IDs", () => {
      const ids = new Set(linter.getRules().map((r) => r.id));
      // c/q elimination family (T-01, wired via C_ELISION_RULES)
      expect(ids.has("ALUPEC_ORTHO_C_HARD")).toBe(true);
      expect(ids.has("ALUPEC_ORTHO_C_SOFT")).toBe(true);
      expect(ids.has("ALUPEC_ORTHO_Q")).toBe(true);
      // forbidden-diacritic additions (T-02)
      expect(ids.has("ALUPEC_CHAR_TILDE_N")).toBe(true);
      expect(ids.has("ALUPEC_CHAR_CIRCUMFLEX_GRAVE")).toBe(true);
    });

    it("should return annotations for text with violations", () => {
      const annotations = linter.lint("N gosta di maçã");
      expect(annotations.length).toBeGreaterThan(0);
    });

    it("c/q family defers owned tokens to the more specific rule (spec-046)", () => {
      // `co` → only K_APOSTROPHE fires (suggests `ku`), not C_HARD (`ko`)
      const co = linter.lint("N ta papia co bo");
      expect(
        co.filter((a) => a.rule_id.startsWith("ALUPEC_ORTHO_"))
      ).toHaveLength(0);
      expect(
        co.filter((a) => a.rule_id === "ALUPEC_FUNC_K_APOSTROPHE").length
      ).toBeGreaterThan(0);

      // `porque` → only PORQUE calque fires (suggests `pamodi`), not Q (`porke`)
      const porque = linter.lint("porque N ten fómi");
      expect(
        porque.filter((a) => a.rule_id.startsWith("ALUPEC_ORTHO_"))
      ).toHaveLength(0);
      expect(
        porque.filter((a) => a.rule_id === "ALUPEC_CALQUE_PORQUE").length
      ).toBeGreaterThan(0);
    });

    it("should return empty annotations for clean text", () => {
      const annotations = linter.lint("N kume pan");
      expect(annotations.length).toBeLessThanOrEqual(1);
    });
  });
});

describe("createLinter options", () => {
  it("createLinter() does not register the spec-strict rules", () => {
    const linter = createLinter();
    const ids = linter.getRules().map((r) => r.id);
    expect(ids).not.toContain("ALUPEC_FUNC_AND_COPULA");
    expect(ids).not.toContain("ALUPEC_FUNC_AND_NP_NUDGE");
  });

  it("createLinter({ policy: { strictSpec: false }}) behaves identically to createLinter()", () => {
    const a = createLinter();
    const b = createLinter({ policy: { strictSpec: false } });
    expect(a.getRules().map((r) => r.id)).toEqual(
      b.getRules().map((r) => r.id)
    );
  });

  it("createLinter({ policy: { strictSpec: true }}) registers both AND_COPULA and AND_NP_NUDGE", () => {
    const linter = createLinter({ policy: { strictSpec: true } });
    const ids = linter.getRules().map((r) => r.id);
    expect(ids).toContain("ALUPEC_FUNC_AND_COPULA");
    expect(ids).toContain("ALUPEC_FUNC_AND_NP_NUDGE");
  });

  it("strictSpec policy + default rule bundle yields AND_CONSISTENCY, AND_COPULA, and AND_NP_NUDGE", () => {
    const linter = createLinter({ policy: { strictSpec: true } }).registerAll(
      ALL_ALUPEC_RULES
    );
    const ids = new Set(linter.getRules().map((r) => r.id));
    expect(ids.has("ALUPEC_FUNC_AND_CONSISTENCY")).toBe(true);
    expect(ids.has("ALUPEC_FUNC_AND_COPULA")).toBe(true);
    expect(ids.has("ALUPEC_FUNC_AND_NP_NUDGE")).toBe(true);
  });
});

describe("AND_CONSISTENCY_RULE", () => {
  let linter: ALUPECLinter;

  beforeEach(() => {
    linter = createLinter();
    linter.register(AND_CONSISTENCY_RULE);
  });

  it("emits 0 matches when a document uses only one variant (all i)", () => {
    const text = "pai i mae i fidju i tudu";
    const annotations = linter.lint(text);
    expect(
      annotations.filter((a) => a.rule_id === "ALUPEC_FUNC_AND_CONSISTENCY")
    ).toHaveLength(0);
  });

  it("emits 0 matches when a document uses only one variant (all e)", () => {
    const text = "pai e mae e fidju e tudu";
    const annotations = linter.lint(text);
    expect(
      annotations.filter((a) => a.rule_id === "ALUPEC_FUNC_AND_CONSISTENCY")
    ).toHaveLength(0);
  });

  it("tolerates a single minority typo (i ×5, e ×1)", () => {
    const text = "pai i mae i fidju i tudu i amor e família";
    const annotations = linter.lint(text);
    expect(
      annotations.filter((a) => a.rule_id === "ALUPEC_FUNC_AND_CONSISTENCY")
    ).toHaveLength(0);
  });

  it("flags the minority variant when it has ≥2 occurrences (i ×5, e ×2)", () => {
    const text = "pai i mae i fidju i tudu i amor. pai e mae. fidju e amor.";
    const annotations = linter.lint(text);
    const matches = annotations.filter(
      (a) => a.rule_id === "ALUPEC_FUNC_AND_CONSISTENCY"
    );
    // FR-009: one document-level diagnostic; the second `e` rides along
    // via `related_positions`.
    expect(matches).toHaveLength(1);
    expect(matches[0]!.data?.found?.toLowerCase()).toBe("e");
    const related = matches[0]!.data?.related_positions as
      | Array<{ start: number; end: number }>
      | undefined;
    expect(related).toHaveLength(1);
    expect(matches[0]!.data?.count_summary).toEqual({ i: 4, e: 2, y: 0 });
  });

  it("flags all minority occurrences across multiple variants (i ×4, e ×3, y ×2)", () => {
    const text =
      "pai i mae i fidju i tudu i amor. pai e mae e fidju e. Pandas y NumPy y SciPy.";
    const annotations = linter.lint(text);
    const matches = annotations.filter(
      (a) => a.rule_id === "ALUPEC_FUNC_AND_CONSISTENCY"
    );
    // FR-009: one document-level diagnostic; remaining 4 minority offsets
    // (2 more `e` + 2 `y`) ride along via `related_positions`.
    expect(matches).toHaveLength(1);
    expect(matches[0]!.data?.found?.toLowerCase()).toBe("e");
    const related = matches[0]!.data?.related_positions as
      | Array<{ start: number; end: number }>
      | undefined;
    expect(related).toHaveLength(4);
    expect(matches[0]!.data?.count_summary).toEqual({ i: 4, e: 3, y: 2 });
  });

  it("does not count `i` inside inline code spans", () => {
    const text = "pai e mae. `pai i mae` e amor e fidju";
    const annotations = linter.lint(text);
    expect(
      annotations.filter((a) => a.rule_id === "ALUPEC_FUNC_AND_CONSISTENCY")
    ).toHaveLength(0);
  });

  it("does not count `i`/`e`/`y` inside fenced code blocks", () => {
    const text = [
      "pai i mae i fidju i tudu i amor",
      "```",
      "pai e mae e fidju",
      "Pandas y NumPy y SciPy",
      "```",
    ].join("\n");
    const annotations = linter.lint(text);
    expect(
      annotations.filter((a) => a.rule_id === "ALUPEC_FUNC_AND_CONSISTENCY")
    ).toHaveLength(0);
  });

  it("does not count sentence-initial `I` (English pronoun)", () => {
    // "I am" sentence-initial — `I` is the English pronoun, not the Kriolu
    // conjunction. The doc otherwise uses `e` consistently, so no mix.
    const text = "pai e mae. I am here. pan e kafe.";
    const annotations = linter.lint(text);
    expect(
      annotations.filter((a) => a.rule_id === "ALUPEC_FUNC_AND_CONSISTENCY")
    ).toHaveLength(0);
  });

  it("does not count `É` (Kriolu copula) — ASCII `e` only", () => {
    // `É bon` at sentence start is the copula; case-sensitive regex on ASCII
    // `e` doesn't match `É`. Mix `e` and `i` so the rule would otherwise fire.
    const text = "É bon. pai i mae i fidju i tudu i amor. e bon e bom.";
    const annotations = linter.lint(text);
    const matches = annotations.filter(
      (a) => a.rule_id === "ALUPEC_FUNC_AND_CONSISTENCY"
    );
    // FR-009: 5 `i` vs 2 `e` → ONE document-level diagnostic at the first
    // `e`, second `e` rides along via `related_positions`. `É` not counted.
    expect(matches).toHaveLength(1);
    const related = matches[0]!.data?.related_positions as
      | Array<{ start: number; end: number }>
      | undefined;
    expect(related).toHaveLength(1);
  });

  it("does not count `i`/`e`/`y` inside YAML frontmatter", () => {
    const text = [
      "---",
      "title: pai i mae e fidju",
      "tag: y",
      "---",
      "pai i mae",
    ].join("\n");
    const annotations = linter.lint(text);
    expect(
      annotations.filter((a) => a.rule_id === "ALUPEC_FUNC_AND_CONSISTENCY")
    ).toHaveLength(0);
  });

  it("does not count `i` inside HTML/JSX tags", () => {
    const text = '<img src="pic.png"/> pai e mae <i>italic</i> e fidju e amor';
    const annotations = linter.lint(text);
    // Only `e` tokens present (3) — single variant, no minority → no matches.
    expect(
      annotations.filter((a) => a.rule_id === "ALUPEC_FUNC_AND_CONSISTENCY")
    ).toHaveLength(0);
  });

  it("does not count tokens inside JSX expressions", () => {
    const text = "pai e mae {someVar i otherVar} e fidju e amor";
    const annotations = linter.lint(text);
    expect(
      annotations.filter((a) => a.rule_id === "ALUPEC_FUNC_AND_CONSISTENCY")
    ).toHaveLength(0);
  });

  it("reports the correct range (single character span)", () => {
    const text = "pai i mae i fidju i tudu i amor. pai e mae e fidju.";
    const annotations = linter.lint(text);
    const matches = annotations.filter(
      (a) => a.rule_id === "ALUPEC_FUNC_AND_CONSISTENCY"
    );
    expect(matches).toHaveLength(1);
    for (const m of matches) {
      expect(text.slice(m.range.start, m.range.end).toLowerCase()).toBe("e");
      expect(m.range.end - m.range.start).toBe(1);
      const related = m.data?.related_positions as
        | Array<{ start: number; end: number }>
        | undefined;
      // FR-009: every related position is also a single-char `e`.
      for (const r of related ?? []) {
        expect(text.slice(r.start, r.end).toLowerCase()).toBe("e");
        expect(r.end - r.start).toBe(1);
      }
    }
  });

  it("emits no autofix expected value", () => {
    const text = "pai i mae i fidju i tudu i amor. pai e mae e fidju.";
    const annotations = linter.lint(text);
    const matches = annotations.filter(
      (a) => a.rule_id === "ALUPEC_FUNC_AND_CONSISTENCY"
    );
    expect(matches.length).toBeGreaterThan(0);
    for (const m of matches) {
      expect(m.data?.expected).toBeUndefined();
    }
  });

  it("FR-009 acceptance: 4×i + 2×e doc emits one diagnostic at first `e`", () => {
    // Spec FR-009 corpus. Note `ku` is not tracked by AND_CONSISTENCY (it's
    // covered by AND_NP_NUDGE), so `count_summary` records {i, e, y} only.
    const text = "pai i mae i fidju i tudu i amor. pai e mae. fidju e amor.";
    const annotations = linter.lint(text);
    const matches = annotations.filter(
      (a) => a.rule_id === "ALUPEC_FUNC_AND_CONSISTENCY"
    );
    expect(matches).toHaveLength(1);
    expect(matches[0]!.data?.found?.toLowerCase()).toBe("e");
    expect(matches[0]!.data?.count_summary).toEqual({ i: 4, e: 2, y: 0 });
    const related = matches[0]!.data?.related_positions as
      | Array<{ start: number; end: number }>
      | undefined;
    expect(related).toHaveLength(1);
    expect(text.slice(related![0]!.start, related![0]!.end).toLowerCase()).toBe(
      "e"
    );
  });
});

describe("AND_COPULA_RULE", () => {
  let linter: ALUPECLinter;

  beforeEach(() => {
    linter = createLinter();
    linter.register(AND_COPULA_RULE);
  });

  it('hard-flags `e` as "and" regardless of context (copula collision)', () => {
    const annotations = linter.lint("pai e mae");
    const matches = annotations.filter(
      (a) => a.rule_id === "ALUPEC_FUNC_AND_COPULA"
    );
    expect(matches).toHaveLength(1);
    expect(matches[0]!.data?.found).toBe("e");
    expect(matches[0]!.message).toMatch(/copula|'is'/i);
    expect(matches[0]!.severity).toBe("warning");
  });

  it("hard-flags `e` even between capitalized neighbors", () => {
    const annotations = linter.lint("Pandas e NumPy");
    const matches = annotations.filter(
      (a) => a.rule_id === "ALUPEC_FUNC_AND_COPULA"
    );
    expect(matches).toHaveLength(1);
    expect(matches[0]!.data?.found).toBe("e");
  });

  it("does not flag `i` or `y`", () => {
    const annotations = linter.lint("Pandas i NumPy. Pandas y NumPy.");
    expect(
      annotations.filter((a) => a.rule_id === "ALUPEC_FUNC_AND_COPULA")
    ).toHaveLength(0);
  });

  it("respects skip masks (no fire inside code fences)", () => {
    const text = ["```", "pai e mae", "```"].join("\n");
    const annotations = linter.lint(text);
    expect(
      annotations.filter((a) => a.rule_id === "ALUPEC_FUNC_AND_COPULA")
    ).toHaveLength(0);
  });

  it("does not autofix", () => {
    const annotations = linter.lint("pai e mae e fidju");
    const matches = annotations.filter(
      (a) => a.rule_id === "ALUPEC_FUNC_AND_COPULA"
    );
    expect(matches.length).toBeGreaterThan(0);
    for (const m of matches) {
      expect(m.data?.expected).toBeUndefined();
    }
  });
});

describe("AND_NP_NUDGE_RULE", () => {
  let linter: ALUPECLinter;

  beforeEach(() => {
    linter = createLinter();
    linter.register(AND_NP_NUDGE_RULE);
  });

  it("nudges `i` between two capitalized neighbors toward `ku`", () => {
    const annotations = linter.lint("Pandas i NumPy");
    const matches = annotations.filter(
      (a) => a.rule_id === "ALUPEC_FUNC_AND_NP_NUDGE"
    );
    expect(matches).toHaveLength(1);
    expect(matches[0]!.data?.found).toBe("i");
    expect(matches[0]!.message).toMatch(/ku/i);
    expect(matches[0]!.severity).toBe("info");
  });

  it("nudges `y` between two capitalized neighbors toward `ku`", () => {
    const annotations = linter.lint("Pandas y NumPy");
    const matches = annotations.filter(
      (a) => a.rule_id === "ALUPEC_FUNC_AND_NP_NUDGE"
    );
    expect(matches).toHaveLength(1);
    expect(matches[0]!.data?.found).toBe("y");
  });

  it("does NOT fire on clausal `i` (lowercase neighbors)", () => {
    const annotations = linter.lint("Fásil di lé i skrebi");
    expect(
      annotations.filter((a) => a.rule_id === "ALUPEC_FUNC_AND_NP_NUDGE")
    ).toHaveLength(0);
  });

  it("does not fire on `e` (that is AND_COPULA_RULE territory)", () => {
    const annotations = linter.lint("Pandas e NumPy");
    expect(
      annotations.filter((a) => a.rule_id === "ALUPEC_FUNC_AND_NP_NUDGE")
    ).toHaveLength(0);
  });

  it("respects skip masks (no fire inside code fences)", () => {
    const text = ["```", "Pandas i NumPy", "```"].join("\n");
    const annotations = linter.lint(text);
    expect(
      annotations.filter((a) => a.rule_id === "ALUPEC_FUNC_AND_NP_NUDGE")
    ).toHaveLength(0);
  });
});

describe("Spec-strict rule registration", () => {
  it("default `createLinter()` registers neither AND_COPULA nor AND_NP_NUDGE", () => {
    const defaultLinter = createLinter().registerAll(ALL_ALUPEC_RULES);
    const annotations = defaultLinter.lint("Pandas i NumPy. pai e mae.");
    const ids = annotations.map((a) => a.rule_id);
    expect(ids).not.toContain("ALUPEC_FUNC_AND_COPULA");
    expect(ids).not.toContain("ALUPEC_FUNC_AND_NP_NUDGE");
  });

  it("createLinter({ policy: { strictSpec: true }}) fires both rules", () => {
    const strictLinter = createLinter({
      policy: { strictSpec: true },
    }).registerAll(ALL_ALUPEC_RULES);
    const annotations = strictLinter.lint("Pandas i NumPy. pai e mae.");
    const ids = new Set(annotations.map((a) => a.rule_id));
    expect(ids.has("ALUPEC_FUNC_AND_COPULA")).toBe(true);
    expect(ids.has("ALUPEC_FUNC_AND_NP_NUDGE")).toBe(true);
  });
});

describe("DJ Digraph Rule", () => {
  let linter: ALUPECLinter;

  beforeEach(() => {
    linter = createLinter();
    linter.register(J_TO_DJ_RULE);
  });

  it("should flag j-words when dj-form exists in word list", () => {
    const djantaEntry = getEntry("djanta");
    if (djantaEntry && djantaEntry.confidence >= 0.5) {
      const annotations = linter.lint("N kume janta na kasa.");
      const djAnnotation = annotations.find(
        (a) => a.rule_id === "ALUPEC_DIGRAPH_DJ"
      );

      expect(djAnnotation).toBeDefined();
      expect(djAnnotation?.data?.found).toBe("janta");
      expect(djAnnotation?.data?.expected).toBe("djanta");
    }
  });

  it("should NOT flag ja because it is a known exception", () => {
    const annotations = linter.lint("N ja kume.");
    const djAnnotation = annotations.find(
      (a) => a.data?.found === "ja" && a.rule_id === "ALUPEC_DIGRAPH_DJ"
    );
    expect(djAnnotation).toBeUndefined();
  });

  it("should not flag already correct dj-words", () => {
    const annotations = linter.lint("N kume djanta.");
    expect(
      annotations.filter((a) => a.rule_id === "ALUPEC_DIGRAPH_DJ")
    ).toHaveLength(0);
  });
});

describe("data.word (full word for Add-to-dictionary)", () => {
  let linter: ALUPECLinter;

  beforeEach(() => {
    linter = createLinter();
    linter.registerAll(ALL_ALUPEC_RULES);
  });

  it("carries the full word while found stays the matched fragment (Q rule)", () => {
    const annotations = linter.lint("Olá, meu nome é Joaquim.");
    const q = annotations.find((a) => a.rule_id === "ALUPEC_ORTHO_Q");

    expect(q).toBeDefined();
    // The rule matches the narrow "qu" cluster...
    expect(q?.data?.found).toBe("qu");
    // ...but the dictionary-add value is the whole word.
    expect(q?.data?.word).toBe("Joaquim");
  });

  it("carries the full word for a fragment-matching digraph rule", () => {
    const djantaEntry = getEntry("djanta");
    if (djantaEntry && djantaEntry.confidence >= 0.5) {
      const annotations = linter.lint("N kume janta na kasa.");
      const dj = annotations.find((a) => a.rule_id === "ALUPEC_DIGRAPH_DJ");
      expect(dj?.data?.word).toBe("janta");
    }
  });
});

describe("Autofix machinery", () => {
  let linter: ALUPECLinter;

  beforeEach(() => {
    linter = createLinter();
    linter.register(PRA_RULE);
  });

  it("applies a fix when expected differs from current text", () => {
    const text = "pra kaza";
    const mockAnnotation = {
      id: "test-fix",
      type: "alupec" as const,
      severity: "warning" as const,
      range: { side: "target" as const, start: 0, end: 3 },
      message: "Test",
      rule_id: "ALUPEC_FUNC_PRA",
      data: { found: "pra", expected: "pa" },
      createdAt: new Date().toISOString(),
    };

    const fixed = linter.applyFix(text, mockAnnotation);
    expect(fixed).toBe("pa kaza");
  });

  it("does not apply fix if text has changed", () => {
    const text = "pra kaza";
    const annotations = linter.lint(text);
    const praAnnotation = annotations.find(
      (a) => a.rule_id === "ALUPEC_FUNC_PRA"
    );

    if (praAnnotation) {
      const modifiedText = "pa kaza";
      const result = linter.applyFix(modifiedText, praAnnotation);
      expect(result).toBe(modifiedText);
    }
  });

  it("does not apply fix without expected value", () => {
    const annotation = {
      id: "test",
      type: "alupec" as const,
      severity: "warning" as const,
      range: { side: "target" as const, start: 0, end: 3 },
      message: "Test",
      rule_id: "TEST",
      data: { found: "pra" },
      createdAt: new Date().toISOString(),
    };

    const text = "pra kaza";
    const result = linter.applyFix(text, annotation);
    expect(result).toBe(text);
  });
});

describe("Annotation structure", () => {
  let linter: ALUPECLinter;

  beforeEach(() => {
    linter = createLinter();
    linter.register(PRA_RULE);
  });

  it("produces annotations with required fields", () => {
    const annotations = linter.lint("pra kaza");
    const annotation = annotations[0];

    expect(annotation).toHaveProperty("id");
    expect(annotation).toHaveProperty("type");
    expect(annotation).toHaveProperty("severity");
    expect(annotation).toHaveProperty("range");
    expect(annotation).toHaveProperty("message");
    expect(annotation).toHaveProperty("rule_id");
    expect(annotation).toHaveProperty("createdAt");
  });

  it("has valid range with start and end", () => {
    const annotations = linter.lint("pra kaza");
    const annotation = annotations[0];

    expect(annotation!.range.start).toBeGreaterThanOrEqual(0);
    expect(annotation!.range.end).toBeGreaterThan(annotation!.range.start);
    expect(annotation!.range.side).toBe("target");
  });

  it("produces unique IDs for multiple annotations", () => {
    const linterWithAll = createLinter().registerAll(ALL_ALUPEC_RULES);
    const annotations = linterWithAll.lint("pra kaza pra mininu");
    const ids = annotations.map((a) => a.id);
    const uniqueIds = new Set(ids);
    expect(uniqueIds.size).toBe(ids.length);
  });
});

describe("Phonology Rules", () => {
  let linter: ALUPECLinter;

  beforeEach(() => {
    linter = createLinter();
    linter.register(PHONOLOGY_RULE);
  });

  describe("Impossible sequences are flagged", () => {
    it("should flag adjacent digraphs txdj", () => {
      const annotations = linter.lint("txdjunta");
      const phonAnnotation = annotations.find(
        (a) => a.rule_id === "ALUPEC_PHON_IMPOSSIBLE"
      );
      expect(phonAnnotation).toBeDefined();
      expect(phonAnnotation?.data?.found).toBe("txdj");
    });

    it("should flag adjacent digraphs lhnh", () => {
      const annotations = linter.lint("lhnha");
      const phonAnnotation = annotations.find(
        (a) => a.rule_id === "ALUPEC_PHON_IMPOSSIBLE"
      );
      expect(phonAnnotation).toBeDefined();
      expect(phonAnnotation?.data?.found).toBe("lhnh");
    });

    it("should flag doubled digraph txtx", () => {
      const annotations = linter.lint("txtxuba");
      const phonAnnotation = annotations.find(
        (a) => a.rule_id === "ALUPEC_PHON_IMPOSSIBLE"
      );
      expect(phonAnnotation).toBeDefined();
      expect(phonAnnotation?.data?.found).toBe("txtx");
    });

    it("should flag doubled digraph djdj", () => {
      const annotations = linter.lint("djdjanta");
      const phonAnnotation = annotations.find(
        (a) => a.rule_id === "ALUPEC_PHON_IMPOSSIBLE"
      );
      expect(phonAnnotation).toBeDefined();
      expect(phonAnnotation?.data?.found).toBe("djdj");
    });

    it("should flag invalid cluster djch", () => {
      const annotations = linter.lint("djchuba");
      const phonAnnotation = annotations.find(
        (a) => a.rule_id === "ALUPEC_PHON_IMPOSSIBLE"
      );
      expect(phonAnnotation).toBeDefined();
      expect(phonAnnotation?.data?.found).toBe("djch");
    });

    it("should flag impossible sequences inside words", () => {
      const annotations = linter.lint("palavranhnha");
      const phonAnnotation = annotations.find(
        (a) => a.rule_id === "ALUPEC_PHON_IMPOSSIBLE"
      );
      expect(phonAnnotation).toBeDefined();
      expect(phonAnnotation?.data?.found).toBe("nhnh");
    });
  });

  describe("Valid sequences are NOT flagged", () => {
    it("should not flag valid tx word", () => {
      const annotations = linter.lint("txuba");
      expect(
        annotations.filter((a) => a.rule_id === "ALUPEC_PHON_IMPOSSIBLE")
      ).toHaveLength(0);
    });

    it("should not flag valid dj word", () => {
      const annotations = linter.lint("djanta");
      expect(
        annotations.filter((a) => a.rule_id === "ALUPEC_PHON_IMPOSSIBLE")
      ).toHaveLength(0);
    });

    it("should not flag valid lh", () => {
      const annotations = linter.lint("lhu");
      expect(
        annotations.filter((a) => a.rule_id === "ALUPEC_PHON_IMPOSSIBLE")
      ).toHaveLength(0);
    });

    it("should not flag valid nh word", () => {
      const annotations = linter.lint("nha");
      expect(
        annotations.filter((a) => a.rule_id === "ALUPEC_PHON_IMPOSSIBLE")
      ).toHaveLength(0);
    });

    it("should not flag clean text", () => {
      // Document uses only `e` — single variant, no consistency warning either.
      const annotations = linter.lint("N kume pan e kafe");
      expect(
        annotations.filter((a) => a.rule_id === "ALUPEC_PHON_IMPOSSIBLE")
      ).toHaveLength(0);
    });
  });

  describe("Position accuracy", () => {
    it("should report correct start/end positions", () => {
      const text = "kel txdjunta";
      const annotations = linter.lint(text);
      const phonAnnotation = annotations.find(
        (a) => a.rule_id === "ALUPEC_PHON_IMPOSSIBLE"
      );

      expect(phonAnnotation).toBeDefined();
      if (phonAnnotation) {
        const found = text.slice(
          phonAnnotation.range.start,
          phonAnnotation.range.end
        );
        expect(found).toBe("txdj");
      }
    });

    it("should detect multiple impossible sequences", () => {
      const text = "txtxuba djdjanta";
      const annotations = linter.lint(text);
      const phonAnnotations = annotations.filter(
        (a) => a.rule_id === "ALUPEC_PHON_IMPOSSIBLE"
      );
      expect(phonAnnotations).toHaveLength(2);
    });
  });

  describe("Case insensitivity", () => {
    it("should flag uppercase impossible sequences", () => {
      const annotations = linter.lint("TXDJ");
      expect(
        annotations.some((a) => a.rule_id === "ALUPEC_PHON_IMPOSSIBLE")
      ).toBe(true);
    });

    it("should flag mixed case impossible sequences", () => {
      const annotations = linter.lint("TxDj");
      expect(
        annotations.some((a) => a.rule_id === "ALUPEC_PHON_IMPOSSIBLE")
      ).toBe(true);
    });
  });
});

describe("Safe Autofix - Position-Based Replacement", () => {
  let linter: ALUPECLinter;

  beforeEach(() => {
    linter = createLinter();
    linter.registerAll(ALL_ALUPEC_RULES);
  });

  describe("DIGRAPH_TX Rule (Critical Bug Fix)", () => {
    /**
     * CRITICAL: The CH_TO_TX_RULE pattern matches only the 2-character
     * prefix "ch" (using lookahead for vowels). The replacement is thus
     * 2 characters "tx" that replace the matched "ch" at exact position.
     */
    it("should fix only word-initial ch, not internal ch (chachado → txachado)", () => {
      const text = "chachado";
      const annotations = linter.lint(text);
      const txAnnotation = annotations.find(
        (a) => a.rule_id === "ALUPEC_DIGRAPH_TX"
      );

      expect(txAnnotation).toBeDefined();
      if (txAnnotation) {
        expect(txAnnotation.data?.found).toBe("ch");
        expect(txAnnotation.data?.expected).toBe("tx");
        expect(txAnnotation.range.start).toBe(0);
        expect(txAnnotation.range.end).toBe(2);

        const fixed = linter.applyFix(text, txAnnotation);
        expect(fixed).toBe("txachado");
        expect(fixed).not.toBe("txatxado");
      }
    });

    it("should handle simple ch-word (chama → txama)", () => {
      const text = "chama";
      const annotations = linter.lint(text);
      const txAnnotation = annotations.find(
        (a) => a.rule_id === "ALUPEC_DIGRAPH_TX"
      );

      expect(txAnnotation).toBeDefined();
      if (txAnnotation) {
        expect(txAnnotation.data?.found).toBe("ch");
        expect(txAnnotation.data?.expected).toBe("tx");
        const fixed = linter.applyFix(text, txAnnotation);
        expect(fixed).toBe("txama");
      }
    });

    it("should preserve case: Chama → Txama", () => {
      const text = "Chama";
      const annotations = linter.lint(text);
      const txAnnotation = annotations.find(
        (a) => a.rule_id === "ALUPEC_DIGRAPH_TX"
      );

      expect(txAnnotation).toBeDefined();
      if (txAnnotation) {
        expect(txAnnotation.data?.found).toBe("Ch");
        expect(txAnnotation.data?.expected).toBe("Tx");
        const fixed = linter.applyFix(text, txAnnotation);
        expect(fixed).toBe("Txama");
      }
    });

    it("should handle uppercase: CHAMA → TXAMA", () => {
      const text = "CHAMA";
      const annotations = linter.lint(text);
      const txAnnotation = annotations.find(
        (a) => a.rule_id === "ALUPEC_DIGRAPH_TX"
      );

      expect(txAnnotation).toBeDefined();
      if (txAnnotation) {
        expect(txAnnotation.data?.found).toBe("CH");
        expect(txAnnotation.data?.expected).toBe("TX");
        const fixed = linter.applyFix(text, txAnnotation);
        expect(fixed).toBe("TXAMA");
      }
    });
  });

  describe("Cedilla Rule", () => {
    it("should replace ç with s at character level", () => {
      const text = "caça";
      const annotations = linter.lint(text);
      const cedillaAnnotation = annotations.find(
        (a) => a.rule_id === "ALUPEC_CHAR_CEDILLA"
      );

      expect(cedillaAnnotation).toBeDefined();
      expect(cedillaAnnotation?.data?.found).toBe("ç");
      expect(cedillaAnnotation?.data?.expected).toBe("s");

      if (cedillaAnnotation) {
        const fixed = linter.applyFix(text, cedillaAnnotation);
        expect(fixed).toBe("casa");
      }
    });

    it("should handle multiple ç in same word", () => {
      const text = "caçaça";
      const annotations = linter.lint(text);
      const cedillaAnnotations = annotations.filter(
        (a) => a.rule_id === "ALUPEC_CHAR_CEDILLA"
      );

      expect(cedillaAnnotations).toHaveLength(2);

      let fixed = text;
      const sorted = [...cedillaAnnotations].sort(
        (a, b) => b.range.start - a.range.start
      );
      for (const annotation of sorted) {
        fixed = linter.applyFix(fixed, annotation);
      }
      expect(fixed).toBe("casasa");
    });
  });

  describe("Calque Rules - Case Preservation", () => {
    // Case preservation is exercised via PORQUE rather than MAS: MAS is
    // deliberately non-autofixable (see MAS_RULE in rules/calques.ts), so it
    // carries no `expected` to preserve case on.
    it("should preserve lowercase: porque → pamodi", () => {
      const annotation = linter
        .lint("porque")
        .find((a) => a.rule_id === "ALUPEC_CALQUE_PORQUE");

      expect(annotation?.data?.expected).toBe("pamodi");
    });

    it("should preserve title case: Porque → Pamodi", () => {
      const annotation = linter
        .lint("Porque")
        .find((a) => a.rule_id === "ALUPEC_CALQUE_PORQUE");

      expect(annotation?.data?.expected).toBe("Pamodi");
    });

    it("should preserve uppercase: PORQUE → PAMODI", () => {
      const annotation = linter
        .lint("PORQUE")
        .find((a) => a.rule_id === "ALUPEC_CALQUE_PORQUE");

      expect(annotation?.data?.expected).toBe("PAMODI");
    });
  });

  describe("Calque Rules - MAS is detect-only (spec 042 defuse)", () => {
    it("still flags `mas` but offers no autofix", () => {
      const annotation = linter
        .lint("N krê mas kafé.")
        .find((a) => a.rule_id === "ALUPEC_CALQUE_MAS");

      expect(annotation).toBeDefined();
      expect(annotation?.data?.expected).toBeUndefined();
    });

    it("leaves a correct comparative untouched under applyFix", () => {
      // Kriolu `mas` = "more". Rewriting to `ma` ("but") would change meaning.
      const text = "Es kaza é mas grandi ki kel otu.";
      const annotation = linter
        .lint(text)
        .find((a) => a.rule_id === "ALUPEC_CALQUE_MAS")!;

      expect(linter.applyFix(text, annotation)).toBe(text);
    });
  });

  describe("Function Word Rules - Exact Replacement", () => {
    it("should fix pra → pa", () => {
      const text = "pra kaza";
      const annotations = linter.lint(text);
      const praAnnotation = annotations.find(
        (a) => a.rule_id === "ALUPEC_FUNC_PRA"
      );

      if (praAnnotation) {
        expect(praAnnotation.data?.expected).toBe("pa");
        const fixed = linter.applyFix(text, praAnnotation);
        expect(fixed).toBe("pa kaza");
      }
    });

    it("should fix n' → na", () => {
      const text = "n' kasa";
      const annotations = linter.lint(text);
      const nAnnotation = annotations.find(
        (a) => a.rule_id === "ALUPEC_FUNC_N_APOSTROPHE"
      );

      if (nAnnotation) {
        expect(nAnnotation.data?.expected).toBe("na");
      }
    });
  });

  describe("Position Accuracy", () => {
    it("should provide accurate start/end positions for fixes", () => {
      const text = "pra kaza, pra mininu, pra tudu";
      const annotations = linter.lint(text);
      const praAnnotations = annotations.filter(
        (a) => a.rule_id === "ALUPEC_FUNC_PRA"
      );

      expect(praAnnotations.length).toBeGreaterThanOrEqual(2);
      for (const a of praAnnotations) {
        expect(text.slice(a.range.start, a.range.end)).toBe("pra");
      }
    });

    it("should handle multi-byte characters correctly", () => {
      const text = "coração e maçã";
      const annotations = linter.lint(text);

      for (const annotation of annotations) {
        const found = text.slice(annotation.range.start, annotation.range.end);
        expect(found).toBe(annotation.data?.found);
      }
    });
  });

  describe("Batch Fix Safety", () => {
    it("should allow sequential fixes without corruption", () => {
      let text = "pra kaza, pra mininu, pra tudu";
      const annotations = linter.lint(text);
      const praAnnotations = annotations
        .filter((a) => a.rule_id === "ALUPEC_FUNC_PRA")
        .sort((a, b) => b.range.start - a.range.start);

      expect(praAnnotations.length).toBeGreaterThanOrEqual(2);

      for (const annotation of praAnnotations) {
        text = linter.applyFix(text, annotation);
      }

      expect(text).toBe("pa kaza, pa mininu, pa tudu");
    });
  });

  describe("FR-004 — applyFix preserves source-text capitalization", () => {
    // Helper: pick the first annotation matching a rule id from a linted text.
    const fixWith = (text: string, ruleId: string): string => {
      const annotations = linter.lint(text);
      const ann = annotations.find((a) => a.rule_id === ruleId);
      if (!ann) throw new Error(`expected a ${ruleId} annotation for: ${text}`);
      return linter.applyFix(text, ann);
    };

    it("lowercase-only: junta → djunta (no case to preserve)", () => {
      // The DJ rule's wordlist lookup returns lowercase `djunta`; FR-004 is
      // idempotent on lowercase sources.
      expect(fixWith("junta numerus", "ALUPEC_DIGRAPH_DJ")).toBe(
        "djunta numerus"
      );
    });

    it("sentence-initial uppercase: Junta → Djunta", () => {
      // Without FR-004, applyFix would drop case: `Junta` → `djunta`.
      expect(fixWith("Junta dois numerus", "ALUPEC_DIGRAPH_DJ")).toBe(
        "Djunta dois numerus"
      );
    });

    it("start-of-list-item bullet: - Junta → - Djunta", () => {
      expect(fixWith("- Junta numerus", "ALUPEC_DIGRAPH_DJ")).toBe(
        "- Djunta numerus"
      );
    });

    it("inside-parens after uppercase: Merge (Junta) → Merge (Djunta)", () => {
      // Regression class C from the field retrospective: parenthetical inside
      // a heading lost case before FR-004.
      expect(fixWith("Merge (Junta) Disionárius", "ALUPEC_DIGRAPH_DJ")).toBe(
        "Merge (Djunta) Disionárius"
      );
    });

    it("fully uppercase (≥ 2 chars) stays fully uppercase: JUNTA → DJUNTA", () => {
      expect(fixWith("JUNTA NUMERUS", "ALUPEC_DIGRAPH_DJ")).toBe(
        "DJUNTA NUMERUS"
      );
    });

    it("does NOT all-cap a single-letter uppercase match (title-case semantics)", () => {
      // preserveCase semantics: single uppercase letter is title-case, not
      // all-caps. Construct a synthetic annotation to isolate the helper.
      const annotation = {
        id: "fr-004-single",
        type: "alupec" as const,
        severity: "warning" as const,
        range: { side: "target" as const, start: 0, end: 1 },
        message: "test",
        rule_id: "TEST_FR_004",
        data: { found: "A", expected: "b" },
        createdAt: new Date().toISOString(),
      };
      // `A` has one uppercase letter → title-case ⇒ `B`, not `B` upcased.
      expect(linter.applyFix("A", annotation)).toBe("B");
    });

    it("integration: multi-pattern fixture preserves case across positions", () => {
      // Mirrors regression class C from the field retrospective: a heading
      // followed by a list item, both using `Junta` in different positions.
      const linterAll = createLinter().registerAll(ALL_ALUPEC_RULES);
      let text = [
        "### Merge (Junta) Disionárius",
        "- Junta string ku int",
      ].join("\n");

      const annotations = linterAll.lint(text);
      const djAnnotations = annotations
        .filter((a) => a.rule_id === "ALUPEC_DIGRAPH_DJ")
        .sort((a, b) => b.range.start - a.range.start);
      expect(djAnnotations.length).toBe(2);

      for (const ann of djAnnotations) {
        text = linterAll.applyFix(text, ann);
      }
      expect(text).toBe(
        ["### Merge (Djunta) Disionárius", "- Djunta string ku int"].join("\n")
      );
    });
  });

  describe("User Word Suppression", () => {
    it("should not flag words in user word list", () => {
      const text = "mas";
      const userWords = [
        {
          id: "test-1",
          word: "mas",
          createdAt: new Date().toISOString(),
          source: "user" as const,
        },
      ];

      const annotationsWithout = linter.lint(text);
      expect(
        annotationsWithout.some((a) => a.rule_id === "ALUPEC_CALQUE_MAS")
      ).toBe(true);

      const annotationsWith = linter.lint(text, { userWords });
      expect(
        annotationsWith.some((a) => a.rule_id === "ALUPEC_CALQUE_MAS")
      ).toBe(false);
    });

    it("should be case-insensitive when checking user words", () => {
      const text = "MAS";
      const userWords = [
        {
          id: "test-1",
          word: "mas",
          createdAt: new Date().toISOString(),
          source: "user" as const,
        },
      ];

      const annotations = linter.lint(text, { userWords });
      expect(annotations.some((a) => a.rule_id === "ALUPEC_CALQUE_MAS")).toBe(
        false
      );
    });

    it("should still flag words not in user list", () => {
      const text = "mas porque";
      const userWords = [
        {
          id: "test-1",
          word: "mas",
          createdAt: new Date().toISOString(),
          source: "user" as const,
        },
      ];

      const annotations = linter.lint(text, { userWords });
      expect(annotations.some((a) => a.rule_id === "ALUPEC_CALQUE_MAS")).toBe(
        false
      );
      expect(
        annotations.some((a) => a.rule_id === "ALUPEC_CALQUE_PORQUE")
      ).toBe(true);
    });

    it("should suppress partial matches by full word in user dictionary", () => {
      const text = "chachado";
      const userWords = [
        {
          id: "test-1",
          word: "chachado",
          createdAt: new Date().toISOString(),
          source: "user" as const,
        },
      ];

      const annotationsWithout = linter.lint(text);
      expect(
        annotationsWithout.some((a) => a.rule_id === "ALUPEC_DIGRAPH_TX")
      ).toBe(true);

      const annotationsWith = linter.lint(text, { userWords });
      expect(
        annotationsWith.some((a) => a.rule_id === "ALUPEC_DIGRAPH_TX")
      ).toBe(false);
    });

    it("should not suppress if different word contains same partial match", () => {
      const text = "chora";
      const userWords = [
        {
          id: "test-1",
          word: "chachado",
          createdAt: new Date().toISOString(),
          source: "user" as const,
        },
      ];

      const annotations = linter.lint(text, { userWords });
      expect(annotations.some((a) => a.rule_id === "ALUPEC_DIGRAPH_TX")).toBe(
        true
      );
    });
  });
});

describe("Glossary Fold (Pattern A — Spec 036 W5)", () => {
  let linter: ALUPECLinter;

  beforeEach(() => {
    linter = createLinter();
    linter.registerAll(ALL_ALUPEC_RULES);
  });

  it("regression guard: identical output when glossary is undefined", () => {
    const text = "N kume pan";
    const a = linter.lint(text);
    const b = linter.lint(text, { glossary: undefined });
    expect(b).toHaveLength(a.length);
    for (const [i, ann] of b.entries()) {
      expect(ann.rule_id).toBe(a[i]!.rule_id);
      expect(ann.range.start).toBe(a[i]!.range.start);
      expect(ann.range.end).toBe(a[i]!.range.end);
    }
  });

  it("regression guard: identical output when glossary is empty", () => {
    const text = "N kume pan";
    const a = linter.lint(text);
    const b = linter.lint(text, { glossary: [], source: "I eat bread" });
    expect(b).toHaveLength(a.length);
  });

  it("must-policy violation produces a glossary annotation", () => {
    const annotations = linter.lint("Bom dia mundo", {
      glossary: [
        {
          id: "g-must-1",
          source: "world",
          targets: ["mundu"],
          policy: "must",
        },
      ],
      source: "Good morning world",
    });

    const glossaryAnns = annotations.filter((a) => a.type === "glossary");
    expect(glossaryAnns).toHaveLength(1);
    expect(glossaryAnns[0]!.rule_id).toBe("GLOSSARY_MUST_g-must-1");
    expect(glossaryAnns[0]!.severity).toBe("error");
  });

  it("should-policy violation produces a glossary warning", () => {
    const annotations = linter.lint("N gosta di mundo", {
      glossary: [
        {
          id: "g-should-1",
          source: "world",
          targets: ["mundu", "mundo"],
          policy: "should",
        },
      ],
      source: "I like the world",
    });

    const glossaryAnns = annotations.filter((a) => a.type === "glossary");
    expect(glossaryAnns).toHaveLength(1);
    expect(glossaryAnns[0]!.rule_id).toBe("GLOSSARY_SHOULD_g-should-1");
    expect(glossaryAnns[0]!.severity).toBe("warning");
  });

  it("avoid-policy violation produces a glossary annotation", () => {
    const annotations = linter.lint("N kume pan", {
      glossary: [
        {
          id: "g-avoid-1",
          source: "bread",
          targets: ["pan"],
          policy: "avoid",
        },
      ],
      source: "I eat bread",
    });

    const glossaryAnns = annotations.filter((a) => a.type === "glossary");
    expect(glossaryAnns).toHaveLength(1);
    expect(glossaryAnns[0]!.rule_id).toBe("GLOSSARY_AVOID_g-avoid-1");
  });

  it("glossary provided + source missing: ALUPEC-only, no error", () => {
    const text = "Bom dia mundo";
    const baseline = linter.lint(text);
    const withGlossaryNoSource = linter.lint(text, {
      glossary: [
        {
          id: "g-1",
          source: "world",
          targets: ["mundu"],
          policy: "must",
        },
      ],
    });

    expect(withGlossaryNoSource).toHaveLength(baseline.length);
    expect(withGlossaryNoSource.every((a) => a.type === "alupec")).toBe(true);
  });

  it("de-dup: collapses overlapping annotations sharing (start, end, type, severity)", () => {
    const annotations = linter.lint("N kume pan", {
      glossary: [
        {
          id: "g-1",
          source: "bread",
          targets: ["pan"],
          policy: "avoid",
        },
        {
          id: "g-2",
          source: "loaf",
          targets: ["pan"],
          policy: "avoid",
        },
      ],
      source: "I eat bread loaf",
    });

    const onPan = annotations.filter(
      (a) => a.range.start === 7 && a.range.end === 10 && a.type === "glossary"
    );
    expect(onPan).toHaveLength(1);
  });

  it("preserves ALUPEC annotations alongside glossary annotations", () => {
    const annotations = linter.lint("N gosta di maçã", {
      glossary: [
        {
          id: "g-1",
          source: "apple",
          targets: ["maçan"],
          policy: "avoid",
        },
      ],
      source: "I like apple",
    });

    expect(annotations.some((a) => a.type === "alupec")).toBe(true);
  });
});

describe("DIGRAPH rules — skip mask", () => {
  let linter: ALUPECLinter;

  beforeEach(() => {
    linter = createLinter();
    linter.registerAll(ALL_ALUPEC_RULES);
  });

  // -- Positive control: the same trigger fires loud and clear when it lives
  // outside any masked region. Anchors the negative tests below — if this
  // ever stops firing, the negatives are silently passing on a regex miss.
  it("fires DIGRAPH_TX in plain prose (positive control)", () => {
    const annotations = linter.lint("Chama dentu di kasa.");
    expect(annotations.some((a) => a.rule_id === "ALUPEC_DIGRAPH_TX")).toBe(
      true
    );
  });

  it("does not fire DIGRAPH_TX inside a fenced code block (CSS pseudo-class)", () => {
    const text = [
      "Texto inicial sem trigger.",
      "```css",
      "li:first-child { color: red; }",
      "```",
    ].join("\n");
    const annotations = linter.lint(text);
    expect(
      annotations.filter((a) => a.rule_id === "ALUPEC_DIGRAPH_TX")
    ).toHaveLength(0);
  });

  it("does not fire DIGRAPH_TX inside an inline code span", () => {
    const text = "Konfigurason di `charset` na ficheru.";
    const annotations = linter.lint(text);
    expect(
      annotations.filter((a) => a.rule_id === "ALUPEC_DIGRAPH_TX")
    ).toHaveLength(0);
  });

  it("does not fire DIGRAPH_TX inside an HTML tag (<meta charset>)", () => {
    const text = 'Algun testu antis. <meta charset="utf-8"> Algun testu dipos.';
    const annotations = linter.lint(text);
    expect(
      annotations.filter((a) => a.rule_id === "ALUPEC_DIGRAPH_TX")
    ).toHaveLength(0);
  });

  it("does not fire DIGRAPH_TX inside a JSX/MDX expression when mdx is set", () => {
    const text = "Komponenti: {charset} envolvidu na renderizason.";
    const annotations = linter.lint(text, { mdx: true });
    expect(
      annotations.filter((a) => a.rule_id === "ALUPEC_DIGRAPH_TX")
    ).toHaveLength(0);
  });

  it("fires DIGRAPH_TX inside braces in plain Markdown (mdx defaults off)", () => {
    // Braces are ordinary punctuation in Markdown. Masking them unconditionally
    // exempted any Kriolu prose containing `{…}` from orthography linting.
    const text = "Komponenti: {charset} envolvidu na renderizason.";
    const annotations = linter.lint(text);
    expect(
      annotations.filter((a) => a.rule_id === "ALUPEC_DIGRAPH_TX")
    ).toHaveLength(1);
  });

  it("does not fire DIGRAPH_TX inside YAML frontmatter", () => {
    const text = [
      "---",
      "title: Cheatsheet",
      "tag: charset",
      "---",
      "Kontenidu lintavel.",
    ].join("\n");
    const annotations = linter.lint(text);
    expect(
      annotations.filter((a) => a.rule_id === "ALUPEC_DIGRAPH_TX")
    ).toHaveLength(0);
  });

  // -- Family-wide coverage: confirm the same skip applies to the wordlist-
  // gated digraph rules (DJ / LH / NH), not just TX. One fence test per rule
  // is enough to lock in the pipeline-level behavior.

  it("does not fire DIGRAPH_DJ inside a fenced code block", () => {
    const text = ["Sem trigger inisial.", "```", "janta", "```"].join("\n");
    const annotations = linter.lint(text);
    expect(
      annotations.filter((a) => a.rule_id === "ALUPEC_DIGRAPH_DJ")
    ).toHaveLength(0);
  });

  it("does not fire DIGRAPH_LH inside a fenced code block", () => {
    const text = ["Sem trigger inisial.", "```", "familia", "```"].join("\n");
    const annotations = linter.lint(text);
    expect(
      annotations.filter((a) => a.rule_id === "ALUPEC_DIGRAPH_LH")
    ).toHaveLength(0);
  });

  it("does not fire DIGRAPH_NH inside a fenced code block", () => {
    const text = ["Sem trigger inisial.", "```", "vinia", "```"].join("\n");
    const annotations = linter.lint(text);
    expect(
      annotations.filter((a) => a.rule_id === "ALUPEC_DIGRAPH_NH")
    ).toHaveLength(0);
  });
});

describe("prefer glossary collision suppression (spec 056 / ADR-0028)", () => {
  let linter: ALUPECLinter;

  beforeEach(() => {
    linter = createLinter();
    linter.register(AND_CONSISTENCY_RULE);
  });

  // i ×4, e ×2 → AND_CONSISTENCY flags the minority `e` (proven elsewhere).
  const text = "pai i mae i fidju i tudu i amor. pai e mae. fidju e amor.";

  it("control: AND_CONSISTENCY fires on the minority `e` without a prefer entry", () => {
    const annotations = linter.lint(text);
    expect(
      annotations.filter((a) => a.rule_id === "ALUPEC_FUNC_AND_CONSISTENCY")
    ).toHaveLength(1);
  });

  it("a prefer entry on the same token suppresses the frequency-driven AND_CONSISTENCY finding", () => {
    const annotations = linter.lint(text, {
      glossary: [
        { id: "e-to-i", source: "e", targets: ["i"], policy: "prefer" },
      ],
      // CLI always passes source; prefer matches against the target text only.
      source: text,
    });
    // The explicit prefer decision wins: no frequency-rule duplicate on the `e` span.
    expect(
      annotations.filter((a) => a.rule_id === "ALUPEC_FUNC_AND_CONSISTENCY")
    ).toHaveLength(0);
    // The prefer finding(s) remain.
    expect(
      annotations.filter((a) => a.rule_id?.startsWith("GLOSSARY_PREFER_"))
        .length
    ).toBeGreaterThan(0);
  });

  it("does not suppress ALUPEC findings on tokens with no matching prefer entry", () => {
    const annotations = linter.lint(text, {
      glossary: [
        { id: "z-rule", source: "zzz", targets: ["qqq"], policy: "prefer" },
      ],
      source: text,
    });
    // No `zzz` in the text → prefer matches nothing → AND_CONSISTENCY still fires.
    expect(
      annotations.filter((a) => a.rule_id === "ALUPEC_FUNC_AND_CONSISTENCY")
    ).toHaveLength(1);
  });
});
