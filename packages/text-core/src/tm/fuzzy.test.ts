import { describe, it, expect } from "vitest";
import { tmLookupFuzzy, wordEditDistance } from "./fuzzy.js";
import type { TMEntry } from "./types.js";

describe("wordEditDistance", () => {
  it("returns 0 for identical word arrays", () => {
    expect(wordEditDistance(["hello", "world"], ["hello", "world"])).toBe(0);
  });

  it("returns insertion count for empty vs non-empty", () => {
    expect(wordEditDistance([], ["hello", "world"])).toBe(2);
    expect(wordEditDistance(["hello"], [])).toBe(1);
  });

  it("returns 1 for single word substitution", () => {
    expect(wordEditDistance(["hello", "world"], ["hello", "earth"])).toBe(1);
  });

  it("returns 1 for single word insertion", () => {
    expect(
      wordEditDistance(["hello", "world"], ["hello", "big", "world"])
    ).toBe(1);
  });

  it("returns 1 for single word deletion", () => {
    expect(
      wordEditDistance(["hello", "big", "world"], ["hello", "world"])
    ).toBe(1);
  });

  it("returns 0 for two empty arrays", () => {
    expect(wordEditDistance([], [])).toBe(0);
  });
});

function makeTMEntry(overrides: Partial<TMEntry> = {}): TMEntry {
  return {
    id: "tm-1",
    sourceText: "The cat sat on the mat",
    targetText: "Gatu senta riba esteira",
    sourceNormalized: "the cat sat on the mat",
    confidence: 1.0,
    approved: true,
    bundleId: "bundle-1",
    createdAt: "2026-01-01T00:00:00Z",
    updatedAt: "2026-01-01T00:00:00Z",
    sourceLanguage: "en",
    targetLanguage: "kea",
    ...overrides,
  };
}

describe("tmLookupFuzzy", () => {
  it("returns empty array when no entries match above threshold", () => {
    const entries = [makeTMEntry()];
    const results = tmLookupFuzzy(
      "completely different text here now",
      entries
    );
    expect(results).toEqual([]);
  });

  it("returns fuzzy match for one-word substitution", () => {
    // "the cat sat on the mat" vs "the dog sat on the mat" = 1 edit in 6 words = 83% similarity
    const entries = [makeTMEntry()];
    const results = tmLookupFuzzy("the dog sat on the mat", entries);

    expect(results).toHaveLength(1);
    expect(results[0]!.matchType).toBe("fuzzy");
    expect(results[0]!.score).toBeCloseTo(1 - 1 / 6, 4); // ~0.8333
    expect(results[0]!.band).toBe("75-84%");
  });

  it("assigns correct band for 85-94% range", () => {
    // "the cat sat on the big mat" (7 words) vs "the cat sat on the mat" (6 words)
    // distance 1, max 7, score = 1 - 1/7 ≈ 0.857 → 85-94%
    const entries = [makeTMEntry()];
    const results = tmLookupFuzzy("the cat sat on the big mat", entries);
    expect(results).toHaveLength(1);
    expect(results[0]!.band).toBe("85-94%");
  });

  it("respects custom threshold", () => {
    const entries = [makeTMEntry()];
    // 1 sub in 6 words = 83.3% — below 85% threshold
    const results = tmLookupFuzzy("the dog sat on the mat", entries, {
      threshold: 0.85,
    });
    expect(results).toEqual([]);
  });

  it("respects maxResults", () => {
    const entries = [
      makeTMEntry({ id: "a", sourceNormalized: "the cat sat on the mat" }),
      makeTMEntry({ id: "b", sourceNormalized: "the cat sat on a mat" }),
    ];
    const results = tmLookupFuzzy("the cat sat on the rug", entries, {
      maxResults: 1,
    });
    expect(results).toHaveLength(1);
  });

  it("sorts results by score descending", () => {
    const entries = [
      makeTMEntry({ id: "close", sourceNormalized: "the cat sat on the rug" }), // 1 sub → 83.3%
      makeTMEntry({ id: "far", sourceNormalized: "the cat sat on the mat" }), // 2 subs → 66.7%
    ];
    // Query: "the cat sat on a rug" (6 words)
    // vs "the cat sat on the rug" — 1 sub in 6 = 83.3%
    // vs "the cat sat on the mat" — 2 subs in 6 = 66.7% → below 75%
    const results = tmLookupFuzzy("the cat sat on a rug", entries);
    expect(results).toHaveLength(1);
    expect(results[0]!.entry.id).toBe("close");
  });

  it("skips entries where word count ratio rules out a match", () => {
    const entries = [makeTMEntry()];
    const results = tmLookupFuzzy("hello", entries);
    expect(results).toEqual([]);
  });

  it("normalizes query before comparison", () => {
    const entries = [
      makeTMEntry({ sourceNormalized: "the cat sat on the mat" }),
    ];
    const results = tmLookupFuzzy("the  cat  sat  on  the  mat", entries);
    expect(results).toHaveLength(1);
    expect(results[0]!.score).toBeCloseTo(1.0, 4);
  });

  it("completes 10K entries within budget", () => {
    const entries: TMEntry[] = [];
    for (let i = 0; i < 10_000; i++) {
      entries.push(
        makeTMEntry({
          id: `tm-${i}`,
          sourceNormalized: `sentence number ${i} with some extra words here`,
        })
      );
    }
    const start = performance.now();
    const results = tmLookupFuzzy(
      "sentence number 42 with some extra words here",
      entries
    );
    const elapsed = performance.now() - start;

    // Guards algorithmic regressions, not micro-perf. Loose CI budget absorbs
    // shared-runner variance (GHA ubuntu-latest is ~3-5x slower than dev Apple Silicon).
    const budgetMs = process.env.CI ? 1500 : 300;
    expect(elapsed).toBeLessThan(budgetMs);
    expect(results.length).toBeGreaterThan(0);
  });
});
