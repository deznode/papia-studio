import { describe, it, expect } from "vitest";
import { tmLookupExact, tmLookup } from "./lookup.js";
import type { TMEntry } from "./types.js";

function makeTMEntry(overrides: Partial<TMEntry> = {}): TMEntry {
  return {
    id: "tm-1",
    sourceText: "Hello world",
    targetText: "Ola mundu",
    sourceNormalized: "hello world",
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

describe("tmLookupExact", () => {
  it("returns exact match with score 1.0 and band 100%", () => {
    const entries = [makeTMEntry()];
    const results = tmLookupExact("hello world", entries);

    expect(results).toHaveLength(1);
    expect(results[0]!.entry.targetText).toBe("Ola mundu");
    expect(results[0]!.matchType).toBe("exact");
    expect(results[0]!.score).toBe(1.0);
    expect(results[0]!.band).toBe("100%");
  });

  it("returns empty array for no match", () => {
    const entries = [makeTMEntry()];
    const results = tmLookupExact("goodbye", entries);

    expect(results).toEqual([]);
  });

  it("returns multiple matches sorted by updatedAt descending", () => {
    const entries = [
      makeTMEntry({
        id: "old",
        bundleId: "b-old",
        updatedAt: "2026-01-01T00:00:00Z",
      }),
      makeTMEntry({
        id: "new",
        bundleId: "b-new",
        updatedAt: "2026-03-01T00:00:00Z",
      }),
    ];
    const results = tmLookupExact("hello world", entries);

    expect(results).toHaveLength(2);
    expect(results[0]!.entry.id).toBe("new");
    expect(results[1]!.entry.id).toBe("old");
  });

  it("returns empty array for empty entries", () => {
    expect(tmLookupExact("hello", [])).toEqual([]);
  });

  it("matches are case-sensitive on sourceNormalized (caller normalizes)", () => {
    const entries = [makeTMEntry({ sourceNormalized: "hello world" })];
    expect(tmLookupExact("Hello World", entries)).toEqual([]);
    expect(tmLookupExact("hello world", entries)).toHaveLength(1);
  });
});

describe("tmLookup", () => {
  it("returns exact match when available", () => {
    const entries = [makeTMEntry({ sourceNormalized: "hello world" })];
    const results = tmLookup("hello world", entries);

    expect(results).toHaveLength(1);
    expect(results[0]!.matchType).toBe("exact");
    expect(results[0]!.score).toBe(1.0);
  });

  it("falls back to fuzzy when no exact match", () => {
    // "hello big world today" (4 words) vs "hello world today" (3 words)
    // distance 1 in 4 words = 0.75 → meets default threshold
    const entries = [makeTMEntry({ sourceNormalized: "hello world today" })];
    const results = tmLookup("hello big world today", entries);

    expect(results).toHaveLength(1);
    expect(results[0]!.matchType).toBe("fuzzy");
    expect(results[0]!.score).toBeGreaterThanOrEqual(0.75);
  });

  it("prefers exact over fuzzy when both could match", () => {
    const entries = [
      makeTMEntry({ id: "exact", sourceNormalized: "hello world" }),
      makeTMEntry({ id: "fuzzy", sourceNormalized: "hello earth" }),
    ];
    const results = tmLookup("hello world", entries);

    expect(results[0]!.matchType).toBe("exact");
    expect(results[0]!.entry.id).toBe("exact");
  });

  it("returns empty array when nothing matches", () => {
    const entries = [
      makeTMEntry({ sourceNormalized: "completely different sentence here" }),
    ];
    const results = tmLookup("hello world", entries);
    expect(results).toEqual([]);
  });

  it("passes fuzzyOptions through to tmLookupFuzzy", () => {
    // "hello world today" (3 words) vs "hello big world today" (4 words)
    // distance 1 in 4 = 0.75 → below 0.80 threshold
    const entries = [
      makeTMEntry({ sourceNormalized: "hello big world today" }),
    ];
    const results = tmLookup("hello world today", entries, { threshold: 0.8 });
    expect(results).toEqual([]);
  });
});
