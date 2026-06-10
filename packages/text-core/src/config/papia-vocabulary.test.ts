import { describe, expect, it } from "vitest";
import {
  VOCABULARY_FILENAME,
  parseVocabulary,
  serializeVocabulary,
  sortWords,
  sortedInsert,
  vocabularyToUserWordEntries,
} from "./papia-vocabulary.js";

describe("VOCABULARY_FILENAME", () => {
  it("is the canonical project-root filename", () => {
    expect(VOCABULARY_FILENAME).toBe("papia.vocabulary.txt");
  });
});

describe("parseVocabulary", () => {
  it("captures # header lines and yields no words for a header-only file", () => {
    const result = parseVocabulary("# header line\n# another\n");
    expect(result.header).toEqual(["# header line", "# another"]);
    expect([...result.words]).toEqual([]);
  });

  it("captures words after a header", () => {
    const result = parseVocabulary("# banner\n\nMicroPython\nVS\nCode\n");
    expect(result.header).toEqual(["# banner"]);
    expect([...result.words]).toEqual(["MicroPython", "VS", "Code"]);
  });

  it("preserves case in the words set", () => {
    const result = parseVocabulary("macOS\n");
    expect([...result.words]).toEqual(["macOS"]);
  });

  it("trims trailing whitespace", () => {
    const result = parseVocabulary("VSCode   \n");
    expect([...result.words]).toEqual(["VSCode"]);
  });

  it("skips blank lines mid-document", () => {
    const result = parseVocabulary("A\n\nB\n\n\nC\n");
    expect([...result.words]).toEqual(["A", "B", "C"]);
  });

  it("treats # lines after the header as inline comments (skipped)", () => {
    const result = parseVocabulary("A\n# notes about B\nB\n");
    expect([...result.words]).toEqual(["A", "B"]);
  });

  it("strips inline trailing # comment from a word line", () => {
    const result = parseVocabulary(
      "MicroPython  # Python on microcontrollers\n"
    );
    expect([...result.words]).toEqual(["MicroPython"]);
  });

  it("does NOT strip a # in the middle of a non-whitespace-preceded token", () => {
    // Defensive: a token containing `#` with no preceding whitespace is kept
    // verbatim. Real-world hash-containing tokens are rare but possible (e.g.
    // `C#`); preserve the user's intent.
    const result = parseVocabulary("C#\n");
    expect([...result.words]).toEqual(["C#"]);
  });
});

describe("sortedInsert", () => {
  it("inserts a new word and returns sorted order", () => {
    const r = sortedInsert("MicroPython", new Set(["VS", "Code"]));
    expect(r.changed).toBe(true);
    expect(r.sorted).toEqual(["Code", "MicroPython", "VS"]);
  });

  it("is idempotent on case-insensitive duplicate", () => {
    const r = sortedInsert("vscode", new Set(["VSCode", "Code"]));
    expect(r.changed).toBe(false);
    expect(r.sorted).toEqual(["Code", "VSCode"]);
  });

  it("preserves original casing of existing entries on idempotent insert", () => {
    const r = sortedInsert("MACOS", new Set(["macOS"]));
    expect(r.changed).toBe(false);
    expect(r.sorted).toEqual(["macOS"]);
  });
});

describe("sortWords", () => {
  it("sorts using pt collator (case-insensitive)", () => {
    expect(sortWords(["Z", "a", "B"])).toEqual(["a", "B", "Z"]);
  });
});

describe("serializeVocabulary", () => {
  it("emits header lines followed by words with a single trailing newline", () => {
    const out = serializeVocabulary(
      ["# banner"],
      ["Code", "MicroPython", "VS"]
    );
    expect(out).toBe("# banner\nCode\nMicroPython\nVS\n");
  });

  it("returns empty string for empty input", () => {
    expect(serializeVocabulary([], [])).toBe("");
  });
});

describe("vocabularyToUserWordEntries", () => {
  it("maps parsed words to UserWordEntry[] with synthetic id + createdAt", () => {
    const parsed = parseVocabulary("MicroPython\nVS\nCode\n");
    const entries = vocabularyToUserWordEntries(parsed);
    expect(entries).toHaveLength(3);
    expect(entries.map((e) => e.word)).toEqual(["MicroPython", "VS", "Code"]);
    for (const e of entries) {
      expect(e.id).toMatch(/^[A-Za-z0-9_-]+$/); // nanoid shape
      expect(typeof e.createdAt).toBe("string");
      expect(e.source).toBe("imported");
    }
  });

  it("returns empty array when vocabulary is empty", () => {
    expect(
      vocabularyToUserWordEntries({ header: [], words: new Set() })
    ).toEqual([]);
  });
});
