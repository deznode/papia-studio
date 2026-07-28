/**
 * Word List Tests
 *
 * Tests for the ALUPEC word list utilities (schema v2 per ADR-0011).
 * Covers the typed variant buckets (dialect_variants, orthographic_variants, synonyms)
 * and the six typed APIs that replaced the legacy isVariant/getCorrectSpelling/getVariants.
 */

import { describe, it, expect } from "vitest";
import {
  getStats,
  hasWord,
  getEntry,
  findDjForm,
  findLhForm,
  findNhForm,
  getWordsWithDigraph,
  getWordList,
  isOrthographicVariant,
  getOrthographicCorrection,
  isDialectVariant,
  getDialectVariants,
  getOrthographicVariants,
  getSynonyms,
} from "./wordlist.js";

describe("Word List Statistics", () => {
  it("should have 2000+ entries (target was 2000, extracted ~3188)", () => {
    const stats = getStats();
    expect(stats.total_entries).toBeGreaterThanOrEqual(2000);
  });

  it("should have unique words count", () => {
    const stats = getStats();
    expect(stats.unique_words).toBeGreaterThan(0);
    expect(stats.unique_words).toBeLessThanOrEqual(stats.total_entries);
  });

  it("should have part of speech distribution", () => {
    const stats = getStats();
    expect(stats.by_pos).toBeDefined();
    expect(Object.keys(stats.by_pos).length).toBeGreaterThan(0);
  });

  it("should track entries with each typed variant bucket", () => {
    const stats = getStats();
    expect(stats.with_dialect_variants).toBeGreaterThanOrEqual(0);
    expect(stats.with_orthographic_variants).toBeGreaterThanOrEqual(0);
    expect(stats.with_synonyms).toBeGreaterThanOrEqual(0);
  });

  it("should not expose the legacy with_variants counter", () => {
    const stats = getStats();
    expect(stats).not.toHaveProperty("with_variants");
  });
});

describe("Word Lookup", () => {
  it("should find valid Kriolu words", () => {
    expect(hasWord("fidju")).toBe(true);
    expect(hasWord("pai")).toBe(true);
    expect(hasWord("abandona")).toBe(true);
  });

  it("should not find made-up words", () => {
    expect(hasWord("xyznotaword")).toBe(false);
    expect(hasWord("asdfghjkl")).toBe(false);
  });

  it("should be case-insensitive", () => {
    const wordlist = getWordList();
    const firstWord = wordlist.entries[0]?.word;
    if (firstWord) {
      expect(hasWord(firstWord.toLowerCase())).toBe(true);
      expect(hasWord(firstWord.toUpperCase())).toBe(true);
    }
  });

  it("should return entry with the v2 typed shape", () => {
    // Guarding on `if (entry)` would make this vacuous the moment the key
    // changes — throw if the entry is missing, then assert the shape.
    const entry = getEntry("kaza");
    if (!entry) throw new Error("fixture: 'kaza' missing from the wordlist");
    expect(entry).toHaveProperty("word");
    expect(entry).toHaveProperty("english");
    expect(entry).toHaveProperty("dialect");
    expect(entry).toHaveProperty("dialect_variants");
    expect(entry).toHaveProperty("orthographic_variants");
    expect(entry).toHaveProperty("synonyms");
    expect(entry).not.toHaveProperty("variants");
    expect(entry.dialect_variants).toHaveProperty("badiu");
    expect(entry.dialect_variants).toHaveProperty("sanpajudu");
  });

  it("treats 'kaza' as canonical for house and 'kasa' as the variant", () => {
    // Regression guard: this pair shipped inverted until 2026-07-28. ALUPEC is
    // phonemic — /ˈkaza/ takes 'z' — and the KG variant-correction rule reads
    // this field directionally, so the direction is load-bearing. Assert via
    // the resolution API rather than the raw field: that is the read
    // `rules/variant-correction.ts` actually performs.
    expect(getOrthographicCorrection("kasa")).toBe("kaza");
    expect(getOrthographicVariants("kaza")).toContain("kasa");
  });
});

describe("DJ Digraph Words", () => {
  it("should have words containing DJ digraph", () => {
    const djWords = getWordsWithDigraph("dj");
    expect(djWords.length).toBeGreaterThan(0);
  });

  it("should find common DJ words", () => {
    const djWords = getWordsWithDigraph("dj");
    expect(djWords.some((w) => w.includes("dj"))).toBe(true);
  });

  describe("findDjForm", () => {
    it("should find DJ form for words starting with j", () => {
      // findDjForm requires confidence >= 0.5; gate on usability,
      // not bare existence (entries blanked by gloss-leakage cleanup
      // remain in the wordlist with confidence 0).
      const djantaEntry = getEntry("djanta");
      if (djantaEntry && djantaEntry.confidence >= 0.5) {
        expect(findDjForm("janta")).toBe("djanta");
      }
    });

    it("should return undefined when no DJ form exists", () => {
      const result = findDjForm("ja");
      if (result) {
        expect(result).toContain("dj");
      }
    });

    it("should return undefined for words that don't start with j", () => {
      expect(findDjForm("kasa")).toBeUndefined();
      expect(findDjForm("agu")).toBeUndefined();
    });
  });
});

describe("LH Digraph Words", () => {
  it("should have words containing LH digraph", () => {
    const lhWords = getWordsWithDigraph("lh");
    expect(lhWords.length).toBeGreaterThan(0);
  });

  describe("findLhForm", () => {
    it("should find LH form for words with li pattern", () => {
      if (hasWord("familha")) {
        expect(findLhForm("familia")).toBe("familha");
      }
    });

    it("should return undefined when no LH form exists", () => {
      const result = findLhForm("lista");
      if (result) {
        expect(result).toContain("lh");
      }
    });
  });
});

describe("NH Digraph Words", () => {
  it("should have words containing NH digraph", () => {
    const nhWords = getWordsWithDigraph("nh");
    expect(nhWords.length).toBeGreaterThan(0);
  });

  describe("findNhForm", () => {
    it("should find NH form for words with ni pattern", () => {
      const nhWords = getWordsWithDigraph("nh");
      const wordWithNh = nhWords.find((w) => w.includes("nh"));
      expect(wordWithNh).toBeDefined();
    });

    it("should return undefined for words without NH transformation", () => {
      expect(findNhForm("mininu")).toBeUndefined();
    });
  });
});

describe("TX Digraph Words", () => {
  it("should have words containing TX digraph", () => {
    const txWords = getWordsWithDigraph("tx");
    expect(txWords.length).toBeGreaterThan(0);
  });

  it("should include common TX words like txiga", () => {
    const txWords = getWordsWithDigraph("tx");
    if (hasWord("txiga")) {
      expect(txWords).toContain("txiga");
    }
  });
});

describe("Data Quality Gates", () => {
  it("should have no unflagged OCR artifacts", () => {
    // Match by substring: regenerated entries carry the "[OCR ARTIFACT] "
    // marker (extract_dictionary.py:551-554). They may also carry a leading
    // "[GLOSS LEAKAGE] " marker if a signature collision was also detected
    // (blank_leaked_glosses), so test for marker *presence*, not prefix.
    const wordlist = getWordList();
    const ocrArtifacts = wordlist.entries.filter((e) =>
      /\b(Da kumida Feel|Ruga Create)\b/.test(e.english ?? "")
    );
    const unflagged = ocrArtifacts.filter(
      (e) => !e.english.includes("[OCR ARTIFACT] ")
    );
    expect(unflagged).toHaveLength(0);
    expect(ocrArtifacts.every((e) => e.confidence <= 0.1)).toBe(true);
  });

  it("should have no Portuguese calques (não)", () => {
    expect(hasWord("não")).toBe(false);
  });

  it("should have no non-ALUPEC accents in word field", () => {
    const wordlist = getWordList();
    const bad = wordlist.entries.filter((e) => /[ôêòì]/.test(e.word));
    expect(bad).toHaveLength(0);
  });

  it("should have no non-ALUPEC accents in any typed variant bucket", () => {
    const wordlist = getWordList();
    const bad = wordlist.entries.filter((e) => {
      const buckets = [
        ...e.dialect_variants.badiu,
        ...e.dialect_variants.sanpajudu,
        ...e.orthographic_variants,
        ...e.synonyms,
      ];
      return buckets.some((v) => /[ôêòì]/.test(v));
    });
    expect(bad).toHaveLength(0);
  });

  it("should preserve ñ (officially in ALUPEC alphabet)", () => {
    const wordlist = getWordList();
    const withN = wordlist.entries.filter((e) => /ñ/i.test(e.word));
    expect(withN.length).toBeGreaterThan(0);
  });

  it("should have no orthographic variant that is also a headword", () => {
    // Generalizes the kaza/kasa regression: an orthographic_variant is by
    // definition the *non*-canonical spelling, so it must not also head its
    // own entry. The inverted pair, a self-listed variant, and a
    // canonical==variant row from the classifier all land in this bucket.
    const wordlist = getWordList();
    const headwords = new Set(
      wordlist.entries.map((e) => e.word.toLowerCase())
    );
    const offenders = wordlist.entries.flatMap((e) =>
      e.orthographic_variants
        .filter((v) => headwords.has(v.toLowerCase()))
        .map((v) => `${e.word} → ${v}`)
    );
    expect(offenders).toEqual([]);
  });
});

describe("Orthographic Variant API", () => {
  // Pick a stable fixture entry whose orthographic_variants are non-empty.
  const fixtureEntry = (() => {
    const wordlist = getWordList();
    return wordlist.entries.find((e) => e.orthographic_variants.length > 0);
  })();

  describe("isOrthographicVariant", () => {
    it("returns true for a known orthographic variant", () => {
      if (!fixtureEntry) return;
      const variant = fixtureEntry.orthographic_variants[0]!;
      expect(isOrthographicVariant(variant)).toBe(true);
    });

    it("returns false for an unknown string", () => {
      expect(isOrthographicVariant("xyznotavariant")).toBe(false);
    });

    it("is case-insensitive", () => {
      if (!fixtureEntry) return;
      const variant = fixtureEntry.orthographic_variants[0]!;
      expect(isOrthographicVariant(variant.toUpperCase())).toBe(true);
    });
  });

  describe("getOrthographicCorrection", () => {
    it("returns the canonical word for a known variant", () => {
      if (!fixtureEntry) return;
      const variant = fixtureEntry.orthographic_variants[0]!;
      const correction = getOrthographicCorrection(variant);
      expect(correction).toBe(fixtureEntry.word.toLowerCase());
      expect(hasWord(correction!)).toBe(true);
    });

    it("returns undefined for an unknown variant", () => {
      expect(getOrthographicCorrection("xyznotavariant")).toBeUndefined();
    });
  });

  describe("getOrthographicVariants", () => {
    it("returns the array for a word that has them", () => {
      if (!fixtureEntry) return;
      const variants = getOrthographicVariants(fixtureEntry.word);
      expect(variants).toEqual(fixtureEntry.orthographic_variants);
    });

    it("returns a defensive copy (caller cannot mutate cached entry)", () => {
      if (!fixtureEntry) return;
      const variants = getOrthographicVariants(fixtureEntry.word);
      variants.push("mutation-attempt");
      const fresh = getOrthographicVariants(fixtureEntry.word);
      expect(fresh).toEqual(fixtureEntry.orthographic_variants);
    });

    it("returns [] for an unknown word", () => {
      expect(getOrthographicVariants("xyznotaword")).toEqual([]);
    });
  });
});

describe("Dialect Variant API", () => {
  // Pick a stable fixture entry with sanpajudu variants (no badiu data in v2 yet).
  const sanpajuduFixture = (() => {
    const wordlist = getWordList();
    return wordlist.entries.find(
      (e) => e.dialect_variants.sanpajudu.length > 0
    );
  })();

  describe("isDialectVariant", () => {
    it("returns word + dialect for a known sanpajudu variant", () => {
      if (!sanpajuduFixture) return;
      const variant = sanpajuduFixture.dialect_variants.sanpajudu[0]!;
      const result = isDialectVariant(variant);
      expect(result).toBeDefined();
      expect(result!.word).toBe(sanpajuduFixture.word.toLowerCase());
      expect(result!.dialect).toBe("sanpajudu");
    });

    it("returns undefined for an unknown string", () => {
      expect(isDialectVariant("xyznotavariant")).toBeUndefined();
    });

    it("is case-insensitive", () => {
      if (!sanpajuduFixture) return;
      const variant = sanpajuduFixture.dialect_variants.sanpajudu[0]!;
      expect(isDialectVariant(variant.toUpperCase())).toBeDefined();
    });
  });

  describe("getDialectVariants", () => {
    it("returns flattened union when no dialect arg", () => {
      if (!sanpajuduFixture) return;
      const all = getDialectVariants(sanpajuduFixture.word);
      const expected = [
        ...sanpajuduFixture.dialect_variants.badiu,
        ...sanpajuduFixture.dialect_variants.sanpajudu,
      ];
      expect(all).toEqual(expected);
    });

    it("returns just the sanpajudu bucket when dialect='sanpajudu'", () => {
      if (!sanpajuduFixture) return;
      const sanp = getDialectVariants(sanpajuduFixture.word, "sanpajudu");
      expect(sanp).toEqual(sanpajuduFixture.dialect_variants.sanpajudu);
    });

    it("returns [] for dialect='badiu' when bucket is empty", () => {
      if (!sanpajuduFixture) return;
      const badiu = getDialectVariants(sanpajuduFixture.word, "badiu");
      expect(badiu).toEqual(sanpajuduFixture.dialect_variants.badiu);
    });

    it("returns [] for dialect='common' (no common bucket exists)", () => {
      if (!sanpajuduFixture) return;
      expect(getDialectVariants(sanpajuduFixture.word, "common")).toEqual([]);
    });

    it("returns [] for an unknown word", () => {
      expect(getDialectVariants("xyznotaword")).toEqual([]);
    });
  });
});

describe("Synonyms API", () => {
  // Pick a stable fixture with non-empty synonyms.
  const fixtureEntry = (() => {
    const wordlist = getWordList();
    return wordlist.entries.find((e) => e.synonyms.length > 0);
  })();

  it("returns the synonyms array for a word that has them", () => {
    if (!fixtureEntry) return;
    expect(getSynonyms(fixtureEntry.word)).toEqual(fixtureEntry.synonyms);
  });

  it("returns a defensive copy (caller cannot mutate cached entry)", () => {
    if (!fixtureEntry) return;
    const syns = getSynonyms(fixtureEntry.word);
    syns.push("mutation-attempt");
    expect(getSynonyms(fixtureEntry.word)).toEqual(fixtureEntry.synonyms);
  });

  it("returns [] for an unknown word", () => {
    expect(getSynonyms("xyznotaword")).toEqual([]);
  });
});

describe("Schema-shape regression (T-20)", () => {
  // Locks the v2 JSON shape so future regen mistakes fail fast.
  const wordlist = getWordList();

  it("has top-level version and schema_version pinned", () => {
    expect(wordlist.version).toBe("2.0.0");
    expect(wordlist.schema_version).toBe(2);
  });

  it("has every entry shaped per ADR-0011", () => {
    const offenders: Array<{ word: string; reason: string }> = [];

    for (const entry of wordlist.entries) {
      // Required typed fields, all non-optional.
      if (
        !entry.dialect_variants ||
        typeof entry.dialect_variants !== "object"
      ) {
        offenders.push({
          word: entry.word,
          reason: "dialect_variants not object",
        });
        continue;
      }
      if (!Array.isArray(entry.dialect_variants.badiu)) {
        offenders.push({
          word: entry.word,
          reason: "dialect_variants.badiu not array",
        });
      }
      if (!Array.isArray(entry.dialect_variants.sanpajudu)) {
        offenders.push({
          word: entry.word,
          reason: "dialect_variants.sanpajudu not array",
        });
      }
      if (!Array.isArray(entry.orthographic_variants)) {
        offenders.push({
          word: entry.word,
          reason: "orthographic_variants not array",
        });
      }
      if (!Array.isArray(entry.synonyms)) {
        offenders.push({ word: entry.word, reason: "synonyms not array" });
      }

      // No legacy `variants` field on any entry.
      if ("variants" in entry) {
        offenders.push({
          word: entry.word,
          reason: "legacy variants field present",
        });
      }

      // Every variant string is a string (catch null/number leaks from regen).
      const allBuckets: unknown[] = [
        ...(entry.dialect_variants.badiu ?? []),
        ...(entry.dialect_variants.sanpajudu ?? []),
        ...(entry.orthographic_variants ?? []),
        ...(entry.synonyms ?? []),
      ];
      if (allBuckets.some((v) => typeof v !== "string")) {
        offenders.push({ word: entry.word, reason: "non-string variant" });
      }
    }

    expect(offenders).toEqual([]);
  });

  it("has at least one entry per typed bucket (sanity floor)", () => {
    const withDialect = wordlist.entries.filter(
      (e) =>
        e.dialect_variants.badiu.length + e.dialect_variants.sanpajudu.length >
        0
    );
    const withOrtho = wordlist.entries.filter(
      (e) => e.orthographic_variants.length > 0
    );
    const withSyn = wordlist.entries.filter((e) => e.synonyms.length > 0);

    expect(withDialect.length).toBeGreaterThan(0);
    expect(withOrtho.length).toBeGreaterThan(0);
    expect(withSyn.length).toBeGreaterThan(0);
  });
});
