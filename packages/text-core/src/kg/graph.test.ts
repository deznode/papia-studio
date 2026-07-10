import { describe, it, expect } from "vitest";
import type { WordEntry } from "../alupec/wordlist.js";
import type { CanonicalMatch } from "./types.js";
import {
  buildReverseIndex,
  rankCanonicalMatches,
  getCanonical,
  getVariants,
  getOrthographicVariantStrings,
} from "./graph.js";

function makeEntry(over: Partial<WordEntry> & { word: string }): WordEntry {
  return {
    word: over.word,
    english: over.english ?? "",
    pos: over.pos ?? null,
    dialect: over.dialect ?? "common",
    alupec_verified: over.alupec_verified ?? false,
    confidence: over.confidence ?? 1,
    dialect_variants: over.dialect_variants ?? { badiu: [], sanpajudu: [] },
    orthographic_variants: over.orthographic_variants ?? [],
    synonyms: over.synonyms ?? [],
  };
}

describe("buildReverseIndex", () => {
  it("maps an orthographic variant to its canonical", () => {
    const idx = buildReverseIndex([
      makeEntry({
        word: "txobe",
        orthographic_variants: ["tchobe"],
        alupec_verified: true,
        confidence: 1,
      }),
    ]);
    expect(idx.get("tchobe")).toEqual([
      {
        word: "txobe",
        relation: "orthographicVariantOf",
        confidence: 1,
        alupecVerified: true,
      },
    ]);
  });

  it("maps dialect and synonym edges with provenance", () => {
    const idx = buildReverseIndex([
      makeEntry({
        word: "txeu",
        dialect_variants: { badiu: ["tcheu"], sanpajudu: [] },
        synonyms: ["muintu"],
      }),
    ]);
    expect(idx.get("tcheu")?.[0]).toMatchObject({
      word: "txeu",
      relation: "dialectVariantOf",
      dialect: "badiu",
    });
    expect(idx.get("muintu")?.[0]).toMatchObject({
      word: "txeu",
      relation: "synonymOf",
    });
  });

  it("preserves collisions (one variant, two canonicals)", () => {
    const idx = buildReverseIndex([
      makeEntry({
        word: "aaa",
        orthographic_variants: ["dup"],
        confidence: 0.6,
        alupec_verified: false,
      }),
      makeEntry({
        word: "bbb",
        orthographic_variants: ["dup"],
        confidence: 0.9,
        alupec_verified: true,
      }),
    ]);
    expect(idx.get("dup")).toHaveLength(2);
  });

  it("lowercases variant keys", () => {
    const idx = buildReverseIndex([
      makeEntry({ word: "txobe", orthographic_variants: ["TchoBe"] }),
    ]);
    expect(idx.has("tchobe")).toBe(true);
  });
});

describe("rankCanonicalMatches", () => {
  it("orders verified-first, then confidence desc, then word asc", () => {
    const unranked: CanonicalMatch[] = [
      {
        word: "aaa",
        relation: "orthographicVariantOf",
        confidence: 0.9,
        alupecVerified: false,
      },
      {
        word: "bbb",
        relation: "orthographicVariantOf",
        confidence: 0.6,
        alupecVerified: true,
      },
      {
        word: "ccc",
        relation: "orthographicVariantOf",
        confidence: 0.9,
        alupecVerified: false,
      },
    ];
    expect(rankCanonicalMatches(unranked).map((m) => m.word)).toEqual([
      "bbb",
      "aaa",
      "ccc",
    ]);
  });

  it("does not mutate its input", () => {
    const input: CanonicalMatch[] = [
      {
        word: "z",
        relation: "synonymOf",
        confidence: 1,
        alupecVerified: false,
      },
      { word: "a", relation: "synonymOf", confidence: 1, alupecVerified: true },
    ];
    const copy = [...input];
    rankCanonicalMatches(input);
    expect(input).toEqual(copy);
  });
});

describe("getCanonical (real wordlist)", () => {
  it("resolves a real orthographic variant to its canonical", () => {
    expect(
      getCanonical("tchobe").some(
        (m) => m.word === "txobe" && m.relation === "orthographicVariantOf"
      )
    ).toBe(true);
  });

  it("returns [] for an unknown string", () => {
    expect(getCanonical("zzzznotathing")).toEqual([]);
  });

  it("is case-insensitive", () => {
    expect(getCanonical("TCHOBE").some((m) => m.word === "txobe")).toBe(true);
  });
});

describe("getVariants (real wordlist)", () => {
  it("returns forward orthographic edges for a headword", () => {
    expect(getVariants("txobe").orthographic).toContain("tchobe");
  });

  it("returns empty arrays for an unknown headword", () => {
    expect(getVariants("zzzznotathing")).toEqual({
      orthographic: [],
      dialect: [],
      synonym: [],
    });
  });
});

describe("getOrthographicVariantStrings", () => {
  it("includes real variants and is sorted longest-first", () => {
    const strs = getOrthographicVariantStrings();
    expect(strs).toContain("tchobe");
    for (let i = 1; i < strs.length; i++) {
      expect(strs[i - 1].length).toBeGreaterThanOrEqual(strs[i].length);
    }
  });
});
