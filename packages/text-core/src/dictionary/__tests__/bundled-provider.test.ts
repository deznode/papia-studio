import { describe, it, expect } from "vitest";
import { getEntries, type WordEntry } from "../../alupec/wordlist.js";
import { BundledProvider } from "../bundled-provider.js";

/** PC instance — the canonical bundled dataset. */
function makePeaceCorps(): BundledProvider {
  return new BundledProvider({
    id: "peace-corps",
    name: "Peace Corps",
    shortName: "PC",
    license: "public-domain",
    attribution: "Peace Corps Cape Verde",
    entries: getEntries(),
  });
}

/** Build a synthetic WordEntry for parameterized fixture tests. */
function syntheticEntry(overrides: Partial<WordEntry>): WordEntry {
  return {
    word: "ola",
    english: "hello",
    pos: "intj",
    dialect: "common",
    alupec_verified: true,
    confidence: 1,
    dialect_variants: { badiu: [], sanpajudu: [] },
    orthographic_variants: [],
    synonyms: [],
    ...overrides,
  };
}

describe("BundledProvider — PC instance (parity with legacy PeaceCorpsProvider)", () => {
  const provider = makePeaceCorps();

  describe("meta", () => {
    it("has correct id and shortName", () => {
      expect(provider.meta.id).toBe("peace-corps");
      expect(provider.meta.shortName).toBe("PC");
    });

    it("has public-domain license", () => {
      expect(provider.meta.license).toBe("public-domain");
    });

    it("reports non-zero entry count", () => {
      expect(provider.meta.entryCount).toBeGreaterThan(0);
    });

    it("exposes attribution", () => {
      expect(provider.meta.attribution).toBe("Peace Corps Cape Verde");
    });
  });

  describe("lookup()", () => {
    it("returns a DictEntry for a known word", () => {
      const entry = provider.lookup("abandona");
      expect(entry).toBeDefined();
      expect(entry!.headword).toBe("abandona");
      expect(entry!.sourceId).toBe("peace-corps");
      expect(entry!.definitions.length).toBeGreaterThan(0);
      expect(entry!.definitions[0]!.targetLang).toBe("en");
    });

    it("synthesizes uid = `${sourceId}:${headword}`", () => {
      const entry = provider.lookup("abandona");
      expect(entry!.uid).toBe("peace-corps:abandona");
    });

    it("returns undefined for an unknown word", () => {
      expect(provider.lookup("xyznonexistent")).toBeUndefined();
    });

    it("is case-insensitive", () => {
      const lower = provider.lookup("abandona");
      const upper = provider.lookup("ABANDONA");
      expect(lower).toBeDefined();
      expect(upper).toBeDefined();
      expect(lower!.headword).toBe(upper!.headword);
    });

    it("maps dialect correctly", () => {
      const entry = provider.lookup("abandona");
      expect(entry).toBeDefined();
      expect(entry!.dialects).toBeDefined();
      expect(entry!.dialects.length).toBeGreaterThan(0);
    });
  });

  describe("search()", () => {
    it("returns entries matching a prefix", () => {
      const results = provider.search("ag");
      expect(results.length).toBeGreaterThan(0);
      for (const entry of results) {
        expect(entry.headword.toLowerCase().startsWith("ag")).toBe(true);
      }
    });

    it("populates uid on search results", () => {
      const [first] = provider.search("ag");
      expect(first!.uid).toBe(`peace-corps:${first!.headword}`);
    });

    it("respects limit option", () => {
      const results = provider.search("a", { limit: 5 });
      expect(results.length).toBeLessThanOrEqual(5);
    });

    it("returns empty array for no matches", () => {
      const results = provider.search("xyznonexistent");
      expect(results).toEqual([]);
    });
  });

  describe("listEntries()", () => {
    it("returns entries with default pagination", () => {
      const entries = provider.listEntries();
      expect(entries.length).toBe(50);
    });

    it("populates uid on every returned entry", () => {
      const entries = provider.listEntries(0, 10);
      for (const entry of entries) {
        expect(entry.uid).toBe(`peace-corps:${entry.headword}`);
      }
    });

    it("respects offset and limit", () => {
      const first = provider.listEntries(0, 10);
      const second = provider.listEntries(10, 10);
      expect(first.length).toBe(10);
      expect(second.length).toBe(10);
      const firstWords = new Set(first.map((e) => e.headword));
      for (const entry of second) {
        expect(firstWords.has(entry.headword)).toBe(false);
      }
    });

    it("maps WordEntry fields to DictEntry correctly", () => {
      const entries = provider.listEntries(0, 1);
      const entry = entries[0];
      expect(entry!.headword).toBeDefined();
      expect(entry!.sourceId).toBe("peace-corps");
      expect(entry!.definitions).toBeDefined();
      expect(entry!.dialects).toBeDefined();
    });
  });

  describe("confidence propagation (ADR-0011 Phase 0 needs-review surfacing)", () => {
    it("propagates WordEntry.confidence onto DictEntry", () => {
      const sample = provider.listEntries(0, 50);
      for (const entry of sample) {
        expect(typeof entry.confidence).toBe("number");
      }
    });

    it("exposes at least some confidence:0 entries (gloss-leakage cleanup)", () => {
      // Phase 0 of ADR-0011 blanked 755 entries to confidence:0; the curator
      // UI's "Flagged only" filter relies on this signal to surface them.
      let zeroConfidenceCount = 0;
      const all = provider.listEntries(0, provider.meta.entryCount);
      for (const entry of all) {
        if (entry.confidence === 0) zeroConfidenceCount += 1;
      }
      expect(zeroConfidenceCount).toBeGreaterThan(0);
    });
  });
});

describe("BundledProvider — parameterized over a second synthetic dataset", () => {
  const entries: WordEntry[] = [
    syntheticEntry({ word: "ola", english: "hello" }),
    syntheticEntry({ word: "obrigadu", english: "thanks" }),
    syntheticEntry({ word: "agu", english: "water", dialect: "badiu" }),
    syntheticEntry({
      word: "ondi",
      english: "where",
      orthographic_variants: ["undi"],
    }),
    syntheticEntry({
      word: "fidju",
      english: "child",
      dialect_variants: { badiu: ["fidjo"], sanpajudu: ["fij"] },
    }),
  ];

  const provider = new BundledProvider({
    id: "class-vocab",
    name: "Class Vocabulary",
    shortName: "CV",
    license: "cc-by-4.0",
    entries,
  });

  it("builds meta from constructor args (no attribution → omitted)", () => {
    expect(provider.meta.id).toBe("class-vocab");
    expect(provider.meta.name).toBe("Class Vocabulary");
    expect(provider.meta.shortName).toBe("CV");
    expect(provider.meta.license).toBe("cc-by-4.0");
    expect(provider.meta.entryCount).toBe(5);
    expect(provider.meta.attribution).toBeUndefined();
  });

  it("namespaces uid under the new id", () => {
    const entry = provider.lookup("ola");
    expect(entry!.uid).toBe("class-vocab:ola");
  });

  it("listEntries returns all + correct uid namespace", () => {
    const all = provider.listEntries(0, 50);
    expect(all).toHaveLength(5);
    for (const entry of all) {
      expect(entry.uid).toBe(`class-vocab:${entry.headword}`);
      expect(entry.sourceId).toBe("class-vocab");
    }
  });

  it("flattens orthographic + dialect variants into entry.variants", () => {
    const ondi = provider.lookup("ondi");
    expect(ondi!.variants).toContain("undi");
    const fidju = provider.lookup("fidju");
    expect(fidju!.variants).toEqual(expect.arrayContaining(["fidjo", "fij"]));
  });

  it("omits entry.variants when no variant data present", () => {
    const ola = provider.lookup("ola");
    expect(ola!.variants).toBeUndefined();
  });
});
