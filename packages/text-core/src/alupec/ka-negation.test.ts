import { describe, it, expect, beforeEach } from "vitest";
import { createLinter, ALUPECLinter } from "./linter.js";
import {
  NPI_CONCORD_RULE,
  KA_POSITION_RULE,
  NAU_CROSSOVER_RULE,
  NEGATION_RULES,
} from "./rules/ka-negation.js";

describe("NPI_CONCORD Rule", () => {
  let linter: ALUPECLinter;

  beforeEach(() => {
    linter = createLinter();
    linter.register(NPI_CONCORD_RULE);
  });

  const npiAnns = (text: string) =>
    linter.lint(text).filter((a) => a.rule_id === "ALUPEC_NEGATION_NPI");

  describe("Should Flag (NPI without ka)", () => {
    it("should flag ningen without ka", () => {
      const anns = npiAnns("Ningen ben.");
      expect(anns).toHaveLength(1);
      expect(anns[0]!.data?.found).toBe("Ningen");
      expect(anns[0]!.severity).toBe("error");
    });

    it("should flag nada without ka", () => {
      const anns = npiAnns("N kume nada.");
      expect(anns).toHaveLength(1);
      expect(anns[0]!.data?.found).toBe("nada");
    });

    it("flags nunka without ka as a soft adverbial warning", () => {
      // Spec 053 FR-003: nunka is a negative adverb. Mid-clause preverbal
      // nunka (subject `El`) downgrades to `warning`, not `error`.
      const anns = npiAnns("El nunka faze es.");
      expect(anns).toHaveLength(1);
      expect(anns[0]!.data?.found).toBe("nunka");
      expect(anns[0]!.severity).toBe("warning");
    });

    it("should flag ninhun without ka", () => {
      const anns = npiAnns("Ninhun omi ben.");
      expect(anns).toHaveLength(1);
      expect(anns[0]!.data?.found).toBe("Ninhun");
    });

    it("should flag multiple NPIs in same sentence", () => {
      const anns = npiAnns("Ningen kume nada.");
      expect(anns).toHaveLength(2);
    });
  });

  describe("Should NOT Flag (NPI with ka)", () => {
    it("should not flag ningen with ka", () => {
      expect(npiAnns("Ningen ka ben.")).toHaveLength(0);
    });

    it("should not flag nada with ka", () => {
      expect(npiAnns("N ka kume nada.")).toHaveLength(0);
    });

    it("should not flag nunka with ka", () => {
      expect(npiAnns("El ka nunka faze es.")).toHaveLength(0);
    });
  });

  describe("Sentence-Level Checking", () => {
    it("should check per-sentence, not per-document", () => {
      // ka in first sentence, but ningen in second sentence has no ka
      const anns = npiAnns("N ka kume. Ningen ben.");
      expect(anns).toHaveLength(1);
      expect(anns[0]!.data?.found).toBe("Ningen");
    });

    it("should handle sentences across multiple lines", () => {
      const anns = npiAnns("N ka kume.\nNingen ben.");
      expect(anns).toHaveLength(1);
    });

    it("should handle text without sentence-ending punctuation", () => {
      const anns = npiAnns("Ningen ben");
      expect(anns).toHaveLength(1);
    });
  });

  describe("Range Correctness", () => {
    it("should point to the NPI position", () => {
      const text = "El nunka faze es.";
      const anns = npiAnns(text);
      expect(anns).toHaveLength(1);
      const slice = text.slice(anns[0]!.range.start, anns[0]!.range.end);
      expect(slice).toBe("nunka");
    });
  });
});

describe("KA_POSITION Rule", () => {
  let linter: ALUPECLinter;

  beforeEach(() => {
    linter = createLinter();
    linter.register(KA_POSITION_RULE);
  });

  const kaAnns = (text: string) =>
    linter.lint(text).filter((a) => a.rule_id === "ALUPEC_NEGATION_KA_POS");

  describe("Should NOT Flag (valid ka usage)", () => {
    it("should not flag ka + TMA marker ta", () => {
      expect(kaAnns("N ka ta kume.")).toHaveLength(0);
    });

    it("should not flag ka + TMA marker sta", () => {
      expect(kaAnns("N ka sta kume.")).toHaveLength(0);
    });

    it("should not flag ka + TMA marker dja", () => {
      expect(kaAnns("N ka dja kume.")).toHaveLength(0);
    });

    it("should not flag ka + unknown word (conservative)", () => {
      expect(kaAnns("N ka xyzabc.")).toHaveLength(0);
    });

    it("should be case-insensitive for ka", () => {
      expect(kaAnns("N Ka ta kume.")).toHaveLength(0);
    });

    it("should not flag ka at end of text", () => {
      expect(kaAnns("N ka")).toHaveLength(0);
    });
  });

  describe("Should Flag (ka + known non-verb)", () => {
    it("should flag ka + known noun", () => {
      // "konxi" is a noun in the word list
      const anns = kaAnns("N ka konxi.");
      expect(anns).toHaveLength(1);
      expect(anns[0]!.severity).toBe("warning");
      expect(anns[0]!.data?.found?.toLowerCase()).toBe("ka");
    });
  });

  describe("Should NOT Flag (ka + known verb)", () => {
    it("should not flag ka + known verb", () => {
      // "odja" is a verb in the word list
      expect(kaAnns("N ka odja.")).toHaveLength(0);
    });

    it("should not flag ka + another known verb", () => {
      // "sabe" is a verb in the word list
      expect(kaAnns("N ka sabe.")).toHaveLength(0);
    });
  });

  describe("Range Correctness", () => {
    it("should point to ka, not the following word", () => {
      // "konxi" is a known noun — ka will be flagged
      const text = "N ka konxi.";
      const anns = kaAnns(text);
      expect(anns).toHaveLength(1);
      const slice = text.slice(anns[0]!.range.start, anns[0]!.range.end);
      expect(slice.toLowerCase()).toBe("ka");
    });
  });
});

describe("FR-008 — NPI per-match severity downgrade for emphatic uppercase", () => {
  let linter: ALUPECLinter;

  beforeEach(() => {
    linter = createLinter();
    linter.register(NPI_CONCORD_RULE);
  });

  const npiAnns = (text: string) =>
    linter.lint(text).filter((a) => a.rule_id === "ALUPEC_NEGATION_NPI");

  it("downgrades to warning when NPI is fully uppercase (NUNKA)", () => {
    const anns = npiAnns("Métodus di string NUNKA ta muda.");
    expect(anns).toHaveLength(1);
    expect(anns[0]!.severity).toBe("warning");
    expect(anns[0]!.data?.emphatic_uppercase).toBe(true);
    expect(anns[0]!.data?.found).toBe("NUNKA");
  });

  it("keeps error severity when a strict NPI is lowercase (nada)", () => {
    // Spec 053: nunka moved to the adverb set (soft warning), so the
    // lowercase-not-emphatic boundary is now exercised with a strict NPI.
    const anns = npiAnns("el nada ta muda.");
    expect(anns).toHaveLength(1);
    expect(anns[0]!.severity).toBe("error");
    expect(anns[0]!.data?.emphatic_uppercase).toBeUndefined();
  });

  it("keeps error severity when a strict NPI is title-case (Nada)", () => {
    // Single uppercase letter is not emphatic per FR-008. Strict NPI used
    // because title-case clause-initial `Nunka` is now exempt (spec 053).
    const anns = npiAnns("Nada ten omi.");
    expect(anns).toHaveLength(1);
    expect(anns[0]!.severity).toBe("error");
  });

  it("downgrades NADA / NINGEN similarly", () => {
    const anns = npiAnns("Es NADA ten kuázi.");
    expect(anns).toHaveLength(1);
    expect(anns[0]!.severity).toBe("warning");
    expect(anns[0]!.data?.emphatic_uppercase).toBe(true);
  });
});

describe("FR-001 — sen/sem negative-licenser carve-out (Class A)", () => {
  let linter: ALUPECLinter;

  beforeEach(() => {
    linter = createLinter();
    linter.register(NPI_CONCORD_RULE);
  });

  const npiAnns = (text: string) =>
    linter.lint(text).filter((a) => a.rule_id === "ALUPEC_NEGATION_NPI");

  it("licenses nada after sentence-initial Sen", () => {
    expect(npiAnns("Sen instala nada, bu pode kore Python")).toHaveLength(0);
  });

  it("licenses nada after sem (presiza importa)", () => {
    expect(npiAnns("sem presiza importa nada")).toHaveLength(0);
  });

  it("licenses nada after sem (faze)", () => {
    expect(npiAnns("sem faze nada estraordinária")).toHaveLength(0);
  });

  it("licenses nada after sem mid-sentence", () => {
    expect(npiAnns("Bo kumesa sem sabe nada di programasun")).toHaveLength(0);
  });

  it("does NOT license when sem/sen follows the NPI", () => {
    // Licenser must precede the NPI; a trailing sem does not license.
    const anns = npiAnns("N faze nada sen stres");
    expect(anns).toHaveLength(1);
    expect(anns[0]!.data?.found).toBe("nada");
  });

  it("still flags real concord gap with no licenser and no ka", () => {
    expect(npiAnns("N faze nada")).toHaveLength(1);
  });

  it("does NOT license across a colon clause boundary", () => {
    // OQ-1 completeness: the licenser must share the NPI's clause. A `sem` in
    // a prior clause (separated by `:`) does not license `nada`.
    expect(npiAnns("usa sem erru: nada ta ajuda")).toHaveLength(1);
  });

  it("does NOT license across an em-dash clause boundary", () => {
    expect(npiAnns("traba sem erru — nada ta muda")).toHaveLength(1);
  });

  it("leaves genuine ka concord untouched", () => {
    expect(npiAnns("N ka faze nada")).toHaveLength(0);
  });
});

describe("FR-002 — parenthetical-apposition carve-out (Class C)", () => {
  let linter: ALUPECLinter;

  beforeEach(() => {
    linter = createLinter();
    linter.register(NPI_CONCORD_RULE);
  });

  const npiAnns = (text: string) =>
    linter.lint(text).filter((a) => a.rule_id === "ALUPEC_NEGATION_NPI");

  it("skips an NPI enclosed in a parenthetical gloss list", () => {
    expect(
      npiAnns('di "falsy" (vazi, zeru, nada), i valores son verdaderu')
    ).toHaveLength(0);
  });

  it("REGRESSION GUARD: still flags nada after a closed code-call + comma", () => {
    // `nada` follows `list()` + comma (NOT enclosed) and is a preverbal
    // subject — a real concord error. Enclosure must not suppress it, and
    // the preceding `sem list()` must not license it (OQ-1).
    const anns = npiAnns(
      "Si bo skrebe map(...) sem list(), nada ta akontese ainda"
    );
    expect(anns).toHaveLength(1);
    expect(anns[0]!.data?.found).toBe("nada");
    expect(anns[0]!.severity).toBe("error");
  });
});

describe("FR-003 — nunka recategorized as a negative adverb (Classes B + D)", () => {
  let linter: ALUPECLinter;

  beforeEach(() => {
    linter = createLinter();
    linter.register(NPI_CONCORD_RULE);
  });

  const npiAnns = (text: string) =>
    linter.lint(text).filter((a) => a.rule_id === "ALUPEC_NEGATION_NPI");

  // Class B — imperative / elliptical → exempt (0 diagnostics)
  it.each([
    ["imperative head", "Nunka skexi dois-pontus"],
    ["elliptical contrast (==/=)", "Sénpri uza ==, nunka ="],
    [
      "elliptical contrast (lista)",
      "senpri atribui un lista, nunka un string diretu",
    ],
    ["elliptical brace", "nunka {} pa set vazio"],
    ["imperative bang", "nunka inverte!"],
    ["imperative heading", "## .gitignore: Nunka Manda .venv pa Git!"],
    ["imperative head 2", "Nunka inventa bo propriu dunder nomis"],
  ])("exempts bare nunka — %s", (_label, text) => {
    expect(npiAnns(text)).toHaveLength(0);
  });

  // Class D — preverbal nunka + finite clause → warning (OQ-2 ruling)
  it("warns on preverbal nunka after a conjunction (ma nunka txiga)", () => {
    const anns = npiAnns("ma nunka txiga na 5");
    expect(anns).toHaveLength(1);
    expect(anns[0]!.data?.found).toBe("nunka");
    expect(anns[0]!.severity).toBe("warning");
  });

  it("warns on preverbal nunka after a subject (bo nunka más ta skrebe)", () => {
    const anns = npiAnns("bo nunka más ta skrebe for i in range");
    expect(anns).toHaveLength(1);
    expect(anns[0]!.severity).toBe("warning");
  });
});

describe("FR-004 — argument concord invariant (must still error)", () => {
  let linter: ALUPECLinter;

  beforeEach(() => {
    linter = createLinter();
    linter.register(NPI_CONCORD_RULE);
  });

  const npiAnns = (text: string) =>
    linter.lint(text).filter((a) => a.rule_id === "ALUPEC_NEGATION_NPI");

  it.each([
    ["nada ta akontese", "nada ta akontese"],
    ["nada ta impidi bo", "nada ta impidi bo"],
    ["ningen ben", "ningen ben"],
  ])("still flags preverbal %s as error", (_label, text) => {
    const anns = npiAnns(text);
    expect(anns).toHaveLength(1);
    expect(anns[0]!.severity).toBe("error");
  });
});

describe("FR-006 — KA_POSITION parenthetical/contrastive carve-out", () => {
  let linter: ALUPECLinter;

  beforeEach(() => {
    linter = createLinter();
    linter.register(KA_POSITION_RULE);
  });

  const kaAnns = (text: string) =>
    linter.lint(text).filter((a) => a.rule_id === "ALUPEC_NEGATION_KA_POS");

  it("skips ka after `(` (parenthetical shorthand)", () => {
    // `konxi` is a known noun → would normally trigger. Inside `(...)` is
    // contrastive shorthand, not a real KA_POS violation.
    expect(kaAnns("Detalhi (ka konxi) si mestre.")).toHaveLength(0);
  });

  it("skips ka after `,` (elliptical contrastive)", () => {
    expect(kaAnns("Es e bon, ka konxi pa tudu.")).toHaveLength(0);
  });

  it("skips `ka na <digit>` carve-out", () => {
    // `ka na 1` is contrastive shorthand for "negation marker case 1".
    // Despite `na` being a known non-verb, the digit lookahead saves it.
    expect(kaAnns("ka na 1 e kel-li.")).toHaveLength(0);
  });

  it("still flags `el ka konxi` (real non-verb violation, no paren)", () => {
    expect(kaAnns("El ka konxi.")).toHaveLength(1);
  });
});

describe("FR-005 — NAU_CROSSOVER_RULE", () => {
  let linter: ALUPECLinter;

  beforeEach(() => {
    linter = createLinter();
    linter.register(NAU_CROSSOVER_RULE);
  });

  const nauAnns = (
    text: string,
    opts?: { dialect?: "sotavento" | "barlavento" | "general" }
  ) =>
    linter
      .lint(text, opts)
      .filter((a) => a.rule_id === "ALUPEC_NEGATION_NAU_CROSSOVER");

  it("flags `nau ta` (preverbal TMA)", () => {
    expect(nauAnns("Es nau ta para nunka.")).toHaveLength(1);
  });

  it("flags `nau sta na`", () => {
    expect(nauAnns('print("buska nau sta na lista.")')).toHaveLength(1);
  });

  it('does NOT flag standalone `nau,` ("If not, …")', () => {
    expect(nauAnns("Si nau, nha ta bai sin el.")).toHaveLength(0);
  });

  it("does NOT flag `nau` followed by a non-TMA verb", () => {
    // `sabi` is a verb but not in the TMA marker list.
    expect(nauAnns("nau sabi kuántus ves.")).toHaveLength(0);
  });

  it("emits warning severity, no autofix", () => {
    const anns = nauAnns("Es nau ta para nunka.");
    expect(anns).toHaveLength(1);
    expect(anns[0]!.severity).toBe("warning");
    expect(anns[0]!.data?.expected).toBeUndefined();
  });

  it("suppressed when dialect=barlavento", () => {
    expect(
      nauAnns("Es nau ta para nunka.", { dialect: "barlavento" })
    ).toHaveLength(0);
  });

  it("does NOT flag `nau ta` inside a fenced code block", () => {
    expect(nauAnns("Nota:\n```\nnau ta para\n```\n")).toHaveLength(0);
  });

  it("does NOT flag `nau ta` inside an inline code span", () => {
    expect(nauAnns("Use `nau ta para` for Barlavento negation.")).toHaveLength(
      0
    );
  });
});

describe("Code-fence awareness (skipMask self-filter)", () => {
  let linter: ALUPECLinter;

  beforeEach(() => {
    linter = createLinter();
    linter.registerAll(NEGATION_RULES);
  });

  const npiAnns = (text: string) =>
    linter.lint(text).filter((a) => a.rule_id === "ALUPEC_NEGATION_NPI");
  const kaAnns = (text: string) =>
    linter.lint(text).filter((a) => a.rule_id === "ALUPEC_NEGATION_KA_POS");

  it("does NOT flag NPI inside a fenced code block", () => {
    // Mirrors the real intro-python regression: a Python comment inside a
    // ```python fence ("# .add() … nada ta muda") tripped NPI concord.
    const text = "Nota:\n```python\nfrutas.add('manga')  # nada ta muda\n```\n";
    expect(npiAnns(text)).toHaveLength(0);
  });

  it("does NOT flag NPI inside an inline code span", () => {
    expect(npiAnns("Skrebi `nada ta muda` na konsola.")).toHaveLength(0);
  });

  it("still flags NPI in prose outside a fence", () => {
    const text = "El nunka faze es.\n```python\nnada\n```\n";
    expect(npiAnns(text)).toHaveLength(1);
    expect(npiAnns(text)[0]!.data?.found).toBe("nunka");
  });

  it("does NOT flag KA position inside a fenced code block", () => {
    // `konxi` is a known noun → would trip KA_POS in prose.
    const text = "Nota:\n```python\nx = 'ka konxi'\n```\n";
    expect(kaAnns(text)).toHaveLength(0);
  });
});

describe("All Negation Rules", () => {
  let linter: ALUPECLinter;

  beforeEach(() => {
    linter = createLinter();
    linter.registerAll(NEGATION_RULES);
  });

  it("should catch multiple negation issues", () => {
    // Sentence 1: ningen without ka. Sentence 2: correct.
    const text = "Ningen ben. N ka ta kume.";
    const negAnns = linter
      .lint(text)
      .filter((a) => a.rule_id.startsWith("ALUPEC_NEGATION_"));
    expect(negAnns.length).toBeGreaterThanOrEqual(1);
    expect(negAnns.some((a) => a.rule_id === "ALUPEC_NEGATION_NPI")).toBe(true);
  });

  it("should not flag correct negation patterns", () => {
    // Uses verbs known to the word list (odja, sabe) and TMA marker (ta)
    // Unknown words (kume, traba) are skipped by conservative ka position check
    const text = "N ka odja. Ningen ka sabe. N ka ta kume.";
    const negAnns = linter
      .lint(text)
      .filter((a) => a.rule_id.startsWith("ALUPEC_NEGATION_"));
    expect(negAnns).toHaveLength(0);
  });
});
