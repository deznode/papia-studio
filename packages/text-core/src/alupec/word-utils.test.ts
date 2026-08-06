/**
 * Tests for word-extraction helpers.
 */

import { describe, it, expect } from "vitest";
import { getFullWord, getFullWordRange } from "./word-utils.js";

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

describe("getFullWordRange", () => {
  it("returns the offsets of the surrounding word", () => {
    const text = "Es e un koraçon grandi.";
    const start = text.indexOf("ç");
    expect(getFullWordRange(text, start, start + 1)).toEqual({
      start: text.indexOf("koraçon"),
      end: text.indexOf("koraçon") + "koraçon".length,
    });
  });

  it("expands across the diacritic itself, not up to it", () => {
    // The offending character in the editor's most common finding IS the
    // non-ALUPEC letter, so an ASCII word class would refuse to cross it and
    // the range would stop dead at `kora`.
    const text = "koraçon";
    const c = text.indexOf("ç");
    expect(getFullWordRange(text, c, c + 1)).toEqual({ start: 0, end: 7 });
  });

  it("leaves a range that is already a whole word alone", () => {
    const text = "kaza";
    expect(getFullWordRange(text, 0, 4)).toEqual({ start: 0, end: 4 });
  });

  it("absorbs an adjacent word when the range abuts one", () => {
    // Expansion runs outward from BOTH edges, so a range sitting on the comma
    // in "foo, bar" swallows "foo" — the left edge touches a word character.
    // Inherited from `getFullWord`, which the linter's allowlist checks rely
    // on; documented here rather than "fixed" so the two cannot drift.
    const text = "foo, bar";
    expect(getFullWordRange(text, 3, 4)).toEqual({ start: 0, end: 4 });
  });

  it("leaves a range with no adjacent word characters alone", () => {
    const text = "foo , bar";
    expect(getFullWordRange(text, 4, 5)).toEqual({ start: 4, end: 5 });
  });

  it("covers every word a multi-word range touches", () => {
    const text = "un bon dia";
    // From inside "un" to inside "dia" → the whole span, both ends completed.
    expect(getFullWordRange(text, 1, 8)).toEqual({ start: 0, end: 10 });
  });

  it("agrees with getFullWord", () => {
    const text = "N ten un nhambú na kintal.";
    const start = text.indexOf("nh");
    const range = getFullWordRange(text, start, start + 2);
    expect(text.slice(range.start, range.end)).toBe(
      getFullWord(text, start, start + 2)
    );
  });
});
