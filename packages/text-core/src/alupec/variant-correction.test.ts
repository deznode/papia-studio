import { describe, it, expect } from "vitest";
import type { RuleContext } from "./types.js";
import type { CanonicalMatch } from "../kg/index.js";
import {
  scanVariantCorrections,
  VARIANT_CORRECTION_RULE,
  type VariantScanDeps,
} from "./rules/variant-correction.js";
import { createLinter } from "./linter.js";
import { ALL_ALUPEC_RULES } from "./index.js";

function ctx(len: number, masked = false): RuleContext {
  return { skipMask: new Uint8Array(len).fill(masked ? 1 : 0) };
}

/** Build synthetic deps: variant → {canonical word, confidence}. */
function depsFor(
  map: Record<string, { word: string; confidence: number }>,
  headwords: string[] = []
): VariantScanDeps {
  return {
    variantStrings: Object.keys(map).sort((a, b) => b.length - a.length),
    resolve: (v: string): CanonicalMatch | undefined =>
      map[v]
        ? {
            word: map[v].word,
            relation: "orthographicVariantOf",
            confidence: map[v].confidence,
            alupecVerified: true,
          }
        : undefined,
    isHeadword: (w: string) => headwords.includes(w),
    minConfidence: 0.5,
  };
}

describe("scanVariantCorrections (synthetic)", () => {
  it("fires on a single-word variant and sets found + expected", () => {
    const text = "N ka gosta di tchobe.";
    const m = scanVariantCorrections(
      text,
      ctx(text.length),
      depsFor({ tchobe: { word: "txobe", confidence: 1 } })
    );
    expect(m).toHaveLength(1);
    expect(text.slice(m[0].start, m[0].end)).toBe("tchobe");
    expect(m[0].found).toBe("tchobe");
    expect(m[0].expected).toBe("txobe");
  });

  it("matches a multi-word variant as one span", () => {
    const text = "E ben vindo li.";
    const m = scanVariantCorrections(
      text,
      ctx(text.length),
      depsFor({ "ben vindo": { word: "benvindu", confidence: 1 } })
    );
    expect(m).toHaveLength(1);
    expect(m[0].found).toBe("ben vindo");
    expect(m[0].expected).toBe("benvindu");
  });

  it("longest-first span claiming: a longer variant suppresses a shorter, nested overlapping variant", () => {
    const text = "E ben vindo li.";
    const m = scanVariantCorrections(
      text,
      ctx(text.length),
      depsFor({
        "ben vindo": { word: "benvindu", confidence: 1 },
        vindo: { word: "vindu", confidence: 1 },
      })
    );
    expect(m).toHaveLength(1);
    expect(m[0].found).toBe("ben vindo");
    expect(m[0].expected).toBe("benvindu");
  });

  // `expected` carries the source's case, like the digraph rules' fixes do.
  // Consumers that insert `expected` verbatim (the VS Code quick fix and
  // Fix-all) would otherwise turn a sentence-initial `Kasa` into `kaza`.
  it.each([
    ["Tchobe txeu.", "Tchobe", "Txobe"],
    ["TCHOBE TXEU.", "TCHOBE", "TXOBE"],
    ["tchobe txeu.", "tchobe", "txobe"],
  ])("carries the source's case into expected: %s", (text, found, expected) => {
    const m = scanVariantCorrections(
      text,
      ctx(text.length),
      depsFor({ tchobe: { word: "txobe", confidence: 1 } })
    );
    expect(m).toHaveLength(1);
    expect(m[0].found).toBe(found);
    expect(m[0].expected).toBe(expected);
  });

  it("does not fire when the token is itself a headword (hasWord guard)", () => {
    const text = "kaza sta limpu.";
    const m = scanVariantCorrections(
      text,
      ctx(text.length),
      depsFor({ kaza: { word: "kasa", confidence: 1 } }, ["kaza"])
    );
    expect(m).toHaveLength(0);
  });

  it("suppresses matches below the confidence threshold", () => {
    const text = "N ta brinka.";
    const m = scanVariantCorrections(
      text,
      ctx(text.length),
      depsFor({ brinka: { word: "brinka2", confidence: 0 } })
    );
    expect(m).toHaveLength(0);
  });

  it("skips matches inside masked regions", () => {
    const text = "tchobe";
    const m = scanVariantCorrections(
      text,
      ctx(text.length, true),
      depsFor({ tchobe: { word: "txobe", confidence: 1 } })
    );
    expect(m).toHaveLength(0);
  });

  it("does not fire on unrelated words", () => {
    const text = "kasa sta li.";
    const m = scanVariantCorrections(
      text,
      ctx(text.length),
      depsFor({ tchobe: { word: "txobe", confidence: 1 } })
    );
    expect(m).toHaveLength(0);
  });

  it("uses whole-word boundaries (no substring match)", () => {
    const text = "atchobele";
    const m = scanVariantCorrections(
      text,
      ctx(text.length),
      depsFor({ tchobe: { word: "txobe", confidence: 1 } })
    );
    expect(m).toHaveLength(0);
  });
});

describe("VARIANT_CORRECTION_RULE (real wordlist)", () => {
  it("is a document-scoped orthography warning", () => {
    expect(VARIANT_CORRECTION_RULE.category).toBe("orthography");
    expect(VARIANT_CORRECTION_RULE.severity).toBe("warning");
    expect(VARIANT_CORRECTION_RULE.scope).toBe("document");
  });

  it("fires on a real orthographic variant with an autofix expected", () => {
    const text = "N ka gosta di tchobe.";
    const matches = VARIANT_CORRECTION_RULE.validate!(text, {
      skipMask: new Uint8Array(text.length),
    });
    expect(
      matches.some((mm) => mm.found === "tchobe" && mm.expected === "txobe")
    ).toBe(true);
  });

  it("does NOT fire on a dialect variant (orthographic-only)", () => {
    // "atividad" is a real dialect_variant of "atividadi", not an orthographic variant.
    const text = "atividad";
    const matches = VARIANT_CORRECTION_RULE.validate!(text, {
      skipMask: new Uint8Array(text.length),
    });
    expect(matches).toHaveLength(0);
  });

  it("does NOT fire on a synonym (orthographic-only)", () => {
    // "konki" is a real synonym of "abajour", not an orthographic variant.
    const text = "konki";
    const matches = VARIANT_CORRECTION_RULE.validate!(text, {
      skipMask: new Uint8Array(text.length),
    });
    expect(matches).toHaveLength(0);
  });
});

describe("variant-correction registration", () => {
  it("is included in ALL_ALUPEC_RULES and fires via the linter", () => {
    const linter = createLinter().registerAll(ALL_ALUPEC_RULES);
    const annotations = linter.lint("N ka gosta di tchobe.");
    const hit = annotations.find(
      (a) => a.rule_id === "ALUPEC_VARIANT_CORRECTION"
    );
    expect(hit).toBeDefined();
    expect(hit?.data?.expected).toBe("txobe");
    expect(hit?.severity).toBe("warning");
  });

  it("autofix rewrites the variant to its canonical", () => {
    const linter = createLinter().registerAll(ALL_ALUPEC_RULES);
    const text = "N ka gosta di tchobe.";
    const hit = linter
      .lint(text)
      .find((a) => a.rule_id === "ALUPEC_VARIANT_CORRECTION")!;
    expect(linter.applyFix(text, hit)).toBe("N ka gosta di txobe.");
  });
});
