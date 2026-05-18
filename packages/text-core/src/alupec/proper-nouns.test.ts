import { describe, it, expect } from "vitest";
import { PROPER_NOUNS, isProperNoun } from "./proper-nouns.js";

describe("PROPER_NOUNS", () => {
  it("seeds the six brands documented in the field retrospective", () => {
    for (const brand of [
      "chatgpt",
      "chrome",
      "cherokee",
      "chia",
      "chicago",
      "chechen",
    ]) {
      expect(PROPER_NOUNS.has(brand)).toBe(true);
    }
  });

  it("stores entries in lowercase", () => {
    for (const entry of PROPER_NOUNS) {
      expect(entry).toBe(entry.toLowerCase());
    }
  });
});

describe("isProperNoun", () => {
  it("recognizes seed brands case-insensitively", () => {
    for (const variant of ["ChatGPT", "chatgpt", "CHATGPT", "CHATgpt"]) {
      expect(isProperNoun(variant)).toBe(true);
    }
    expect(isProperNoun("Chrome")).toBe(true);
    expect(isProperNoun("CHROME")).toBe(true);
    expect(isProperNoun("Cherokee")).toBe(true);
    expect(isProperNoun("Chia")).toBe(true);
    expect(isProperNoun("Chicago")).toBe(true);
    expect(isProperNoun("Chechen")).toBe(true);
  });

  it("returns false for non-allowlisted tokens", () => {
    expect(isProperNoun("chiga")).toBe(false);
    expect(isProperNoun("chora")).toBe(false);
    expect(isProperNoun("chefo")).toBe(false);
    expect(isProperNoun("Chada")).toBe(false);
  });

  it("returns false for the empty string", () => {
    expect(isProperNoun("")).toBe(false);
  });
});
