/**
 * Tests for word-extraction helpers.
 */

import { describe, it, expect } from "vitest";
import { getFullWord } from "./word-utils.js";

describe("getFullWord", () => {
  it("expands a fragment to the surrounding ASCII word", () => {
    // "qu" inside "Joaquim" → the whole name.
    const text = "Olá, meu nome é Joaquim e eu estou.";
    const start = text.indexOf("qu");
    expect(getFullWord(text, start, start + 2)).toBe("Joaquim");
  });

  it("does not split a word at its diacritics", () => {
    // ASCII `\w` would stop at the accented `ú`; the Unicode class keeps the
    // word whole.
    const text = "N ten un nhambú na kintal.";
    const start = text.indexOf("nh");
    expect(getFullWord(text, start, start + 2)).toBe("nhambú");
  });

  it("returns the match unchanged when it is already a full word", () => {
    const text = "kaza";
    expect(getFullWord(text, 0, 4)).toBe("kaza");
  });

  it("stops at whitespace and punctuation", () => {
    const text = "foo, bar";
    const start = text.indexOf("ba");
    expect(getFullWord(text, start, start + 2)).toBe("bar");
  });
});
