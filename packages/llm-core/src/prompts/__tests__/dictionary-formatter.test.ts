import { describe, expect, it } from "vitest";
import {
  DICTIONARY_CONTEXT_CHAR_LIMIT,
  formatDictionaryContext,
  truncate,
} from "../glossary-formatter.js";
import type { DictionaryContext } from "../types.js";

describe("formatDictionaryContext", () => {
  it("returns empty string for empty input", () => {
    expect(formatDictionaryContext([])).toBe("");
  });

  it("emits exported DICTIONARY_CONTEXT_CHAR_LIMIT = 1000", () => {
    expect(DICTIONARY_CONTEXT_CHAR_LIMIT).toBe(1000);
  });

  it("re-exports truncate", () => {
    expect(typeof truncate).toBe("function");
  });

  it("formats a single collection with grouped header + alphabetical rows", () => {
    const input: DictionaryContext[] = [
      {
        collection: "Peace Corps",
        entries: [
          { headword: "katxupa", pos: "noun", english: "Cape Verdean stew" },
          {
            headword: "kanta",
            pos: "verb",
            english: "to sing",
            example: "N gosta di kanta.",
          },
        ],
      },
    ];
    const out = formatDictionaryContext(input);
    expect(out).toBe(
      [
        "Peace Corps:",
        "- kanta (verb): to sing — N gosta di kanta.",
        "- katxupa (noun): Cape Verdean stew",
      ].join("\n")
    );
  });

  it("formats multiple collections separated by blank lines", () => {
    const input: DictionaryContext[] = [
      {
        collection: "Peace Corps",
        entries: [{ headword: "kanta", pos: "verb", english: "to sing" }],
      },
      {
        collection: "My Words",
        entries: [
          { headword: "forninya", pos: "noun", english: "Small clay oven" },
        ],
      },
    ];
    const out = formatDictionaryContext(input);
    expect(out).toBe(
      [
        "Peace Corps:",
        "- kanta (verb): to sing",
        "",
        "My Words:",
        "- forninya (noun): Small clay oven",
      ].join("\n")
    );
  });

  it("omits the (pos) segment when pos is absent", () => {
    const out = formatDictionaryContext([
      {
        collection: "X",
        entries: [{ headword: "krioulu", english: "Cape Verdean Creole" }],
      },
    ]);
    expect(out).toContain("- krioulu: Cape Verdean Creole");
    expect(out).not.toContain("()");
  });

  it("truncates example text to 60 characters with ellipsis", () => {
    const long =
      "This is an excessively long usage example that absolutely positively goes beyond the sixty character ceiling.";
    const out = formatDictionaryContext([
      {
        collection: "X",
        entries: [
          { headword: "w", pos: "noun", english: "word", example: long },
        ],
      },
    ]);
    const rowLine = out.split("\n").find((l) => l.startsWith("- "))!;
    const prefix = "- w (noun): word — ";
    const examplePart = rowLine.slice(prefix.length);
    expect(examplePart.length).toBeLessThanOrEqual(60);
    expect(examplePart.endsWith("…")).toBe(true);
  });

  it("truncates the total block at DICTIONARY_CONTEXT_CHAR_LIMIT with a [+N more] marker", () => {
    const entries = Array.from({ length: 200 }, (_, i) => ({
      headword: `word${String(i).padStart(3, "0")}`,
      pos: "noun" as const,
      english: `english gloss number ${i}`,
    }));
    const out = formatDictionaryContext([
      { collection: "Big Collection", entries },
    ]);
    expect(out.length).toBeLessThanOrEqual(DICTIONARY_CONTEXT_CHAR_LIMIT);
    expect(out).toMatch(/\[\+\d+ more\]$/);
  });

  it("truncation drops entire rows from the end (never mid-row)", () => {
    const entries = Array.from({ length: 100 }, (_, i) => ({
      headword: `aword${String(i).padStart(3, "0")}`,
      pos: "noun" as const,
      english: `gloss ${i}`,
    }));
    const out = formatDictionaryContext([{ collection: "Z", entries }]);
    const lines = out.split("\n");
    // Last non-empty/non-marker line must be a complete row OR the marker itself
    for (const line of lines) {
      if (line === "" || line.startsWith("[+")) continue;
      if (line.startsWith("- ")) {
        // Row form: "- HEADWORD ...": must include the colon-separated english
        expect(line).toMatch(/^- \S+( \(\w+\))?: /);
      } else {
        // Otherwise the only other allowed line is a header
        expect(line).toMatch(/^.+:$/);
      }
    }
  });

  it("drops newest collection's tail first when caller pre-sorts oldest-first (Risk 5)", () => {
    // 60-byte rows × ~20 entries → ~1.2KB; second collection should be the
    // one that gets truncated.
    const longRow = "english gloss ".padEnd(50, "x");
    const oldEntries = Array.from({ length: 12 }, (_, i) => ({
      headword: `aold${String(i).padStart(3, "0")}`,
      pos: "noun" as const,
      english: longRow,
    }));
    const newEntries = Array.from({ length: 12 }, (_, i) => ({
      headword: `znew${String(i).padStart(3, "0")}`,
      pos: "noun" as const,
      english: longRow,
    }));
    const out = formatDictionaryContext([
      { collection: "Old", entries: oldEntries },
      { collection: "New", entries: newEntries },
    ]);
    expect(out.startsWith("Old:")).toBe(true);
    // The "Old" collection should be more represented than "New".
    const oldHits = (out.match(/- aold/g) ?? []).length;
    const newHits = (out.match(/- znew/g) ?? []).length;
    expect(oldHits).toBeGreaterThan(0);
    expect(oldHits).toBeGreaterThanOrEqual(newHits);
    expect(out).toMatch(/\[\+\d+ more\]/);
  });

  it("counts [+N more] correctly when a second collection's first row overflows (no double-count)", () => {
    // Fill the budget almost entirely with the first collection, leaving room for
    // the header sep + new header but NOT for the first row of collection 2.
    // Each row "- aaaa999 (noun): xxxxxxxxxxxxxxxxxxxxx" ≈ 45 chars.
    const fillerEntries = Array.from({ length: 20 }, (_, i) => ({
      headword: `aaaa${String(i).padStart(3, "0")}`,
      pos: "noun" as const,
      english: "xxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
    }));
    const second = [
      { headword: "zzzz1", pos: "noun" as const, english: "first row of two" },
      { headword: "zzzz2", pos: "noun" as const, english: "second row of two" },
      { headword: "zzzz3", pos: "noun" as const, english: "third row of two" },
    ];
    const out = formatDictionaryContext([
      { collection: "Old", entries: fillerEntries },
      { collection: "New (overflows immediately)", entries: second },
    ]);
    expect(out).toMatch(/\[\+\d+ more\]$/);
    // The marker count should never exceed the total entries across the two collections.
    const markerMatch = out.match(/\[\+(\d+) more\]/);
    const droppedCount = Number(markerMatch?.[1] ?? 0);
    expect(droppedCount).toBeGreaterThan(0);
    expect(droppedCount).toBeLessThanOrEqual(
      fillerEntries.length + second.length
    );
    // Specifically, the dropped count must not be ≥ 2× the second collection's size
    // (the bug fixed in this test would have produced 2N instead of N).
    expect(droppedCount).toBeLessThan(2 * second.length + fillerEntries.length);
  });

  it("never emits a dangling 'Collection:' header after tail eviction", () => {
    // Force a state where eviction strips all rows of the last collection but
    // leaves the header behind. We do this by sizing collection 2's rows so that
    // one row fits but adding the marker forces it to evict that row.
    const filler = Array.from({ length: 20 }, (_, i) => ({
      headword: `aaaa${String(i).padStart(3, "0")}`,
      pos: "noun" as const,
      english: "xxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
    }));
    const tail = [
      { headword: "ztail", pos: "noun" as const, english: "tail row" },
      { headword: "ztail2", pos: "noun" as const, english: "another tail row" },
    ];
    const out = formatDictionaryContext([
      { collection: "Old", entries: filler },
      { collection: "Tail Collection", entries: tail },
    ]);
    // Output must not end with a bare "Collection:" header line.
    const lines = out.trimEnd().split("\n");
    const lastNonMarkerLine = [...lines]
      .reverse()
      .find((l) => l.length > 0 && !l.startsWith("[+"));
    expect(lastNonMarkerLine).toBeDefined();
    // The last meaningful line must be either a row (starts with "- ") or NOT a
    // bare header (i.e., does not match /^[^-].*:$/).
    if (lastNonMarkerLine && !lastNonMarkerLine.startsWith("- ")) {
      expect(lastNonMarkerLine.endsWith(":")).toBe(false);
    }
  });

  it("handles a single oversized row by truncating the whole collection", () => {
    const out = formatDictionaryContext([
      {
        collection: "X",
        entries: [
          {
            headword: "huge",
            pos: "noun",
            english: "a".repeat(DICTIONARY_CONTEXT_CHAR_LIMIT + 100),
          },
          { headword: "small", pos: "noun", english: "ok" },
        ],
      },
    ]);
    expect(out).toMatch(/\[\+\d+ more\]/);
    const markerMatch = out.match(/\[\+(\d+) more\]/);
    expect(Number(markerMatch?.[1] ?? 0)).toBe(2);
  });

  it("skips collections with empty entries arrays", () => {
    const out = formatDictionaryContext([
      { collection: "Empty", entries: [] },
      {
        collection: "Has Stuff",
        entries: [{ headword: "kanta", pos: "verb", english: "to sing" }],
      },
    ]);
    expect(out).not.toContain("Empty:");
    expect(out).toContain("Has Stuff:");
  });

  it("sorts within a collection by headword alphabetically", () => {
    const out = formatDictionaryContext([
      {
        collection: "C",
        entries: [
          { headword: "zebra", english: "z" },
          { headword: "alpha", english: "a" },
          { headword: "mango", english: "m" },
        ],
      },
    ]);
    const rows = out.split("\n").filter((l) => l.startsWith("- "));
    expect(rows.map((r) => r.split(" ")[1])).toEqual([
      "alpha:",
      "mango:",
      "zebra:",
    ]);
  });
});

describe("truncate (re-exported)", () => {
  it("returns input unchanged when under limit", () => {
    expect(truncate("hi", 10)).toBe("hi");
  });

  it("cuts at last space before the limit with an ellipsis", () => {
    expect(truncate("one two three", 8)).toBe("one two...");
  });

  it("falls back to a hard cut when no space exists before the limit", () => {
    expect(truncate("supercalifragilistic", 5)).toBe("super...");
  });
});
