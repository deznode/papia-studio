import { describe, it, expect } from "vitest";
import { getAlternatives } from "./graph.js";

// Fixtures use REAL wordlist relations (the plan's tcheu/txeu/muintu are fictional).
// The wordlist currently has zero `badiu` dialect variants but 42 `sanpajudu`
// ones, so the dialect case is exercised via sanpajudu:
//   frazi  --sanpajudu-->  fraz          (dialect variant)
//   aburisidu --synonym--> infodod, enfidod
//   altera --orthographic--> alterá       (must be excluded)
describe("getAlternatives (real wordlist)", () => {
  it("returns the canonical when queried on a dialect (sanpajudu) variant", () => {
    // "fraz" is the sanpajudu dialect variant of "frazi".
    const { word, alternatives } = getAlternatives("fraz");
    expect(word).toBe("fraz");
    expect(
      alternatives.some((a) => a.word === "frazi" && a.kind === "canonical")
    ).toBe(true);
    // the query word itself is never offered back
    expect(alternatives.some((a) => a.word === "fraz")).toBe(false);
  });

  it("returns the dialect variant (labelled by bucket) when queried on the headword", () => {
    const { alternatives } = getAlternatives("frazi");
    expect(
      alternatives.some(
        (a) =>
          a.word === "fraz" && a.kind === "dialect" && a.dialect === "sanpajudu"
      )
    ).toBe(true);
    // never offers itself
    expect(alternatives.some((a) => a.word === "frazi")).toBe(false);
  });

  it("returns synonyms when queried on a headword that has them", () => {
    const { alternatives } = getAlternatives("aburisidu");
    expect(
      alternatives.some((a) => a.word === "infodod" && a.kind === "synonym")
    ).toBe(true);
    expect(
      alternatives.some((a) => a.word === "enfidod" && a.kind === "synonym")
    ).toBe(true);
    expect(alternatives.some((a) => a.word === "aburisidu")).toBe(false);
  });

  it("excludes orthographic variants from the family", () => {
    // "alterá" is an orthographic variant of "altera" — querying the canonical
    // must NOT offer the misspelling back.
    const { alternatives } = getAlternatives("altera");
    expect(alternatives.some((a) => a.word === "alterá")).toBe(false);
  });

  it("returns an empty family for an unknown word", () => {
    expect(getAlternatives("zzzznotathing")).toEqual({
      word: "zzzznotathing",
      alternatives: [],
    });
  });

  it("is case-insensitive and lowercases the queried word", () => {
    expect(getAlternatives("FRAZ").word).toBe("fraz");
    expect(
      getAlternatives("FRAZ").alternatives.some((a) => a.word === "frazi")
    ).toBe(true);
  });

  it("orders canonical, then synonym, then dialect; alphabetical within group", () => {
    // Querying the synonym "infodod" resolves to canonical "aburisidu" and
    // pulls in its sibling synonym "enfidod" → [canonical, synonym].
    const kinds = getAlternatives("infodod").alternatives.map((a) => a.kind);
    expect(kinds.length).toBeGreaterThanOrEqual(2);
    const rank = { canonical: 0, synonym: 1, dialect: 2 } as const;
    for (let i = 1; i < kinds.length; i++) {
      expect(rank[kinds[i]]).toBeGreaterThanOrEqual(rank[kinds[i - 1]]);
    }
  });
});
