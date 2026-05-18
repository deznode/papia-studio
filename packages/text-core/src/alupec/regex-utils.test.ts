import { describe, it, expect } from "vitest";
import {
  unicodeWord,
  UNICODE_WORD_BEFORE,
  UNICODE_WORD_AFTER,
} from "./regex-utils.js";

function build(escaped: string, flags = "giu"): RegExp {
  return new RegExp(unicodeWord(escaped), flags);
}

describe("unicodeWord", () => {
  it("does not match inside ASCII-letter words", () => {
    const re = build("ka");
    expect(re.test("kasa")).toBe(false);
    re.lastIndex = 0;
    expect(re.test("oka")).toBe(false);
  });

  it("does not match inside words with non-ASCII letters", () => {
    expect(build("sa").test("saúdi")).toBe(false);
    expect(build("ka").test("kachupa")).toBe(false);
    expect(build("ka").test("Pakaná")).toBe(false);
  });

  it("matches at string start and end", () => {
    expect(build("ka").test("ka")).toBe(true);
    expect(build("ka").test("ka ta vai")).toBe(true);
    expect(build("ka").test("vai ka")).toBe(true);
  });

  it("matches when surrounded by whitespace or ASCII punctuation", () => {
    expect(build("ka").test(" ka ")).toBe(true);
    expect(build("ka").test("(ka)")).toBe(true);
    expect(build("ka").test("ka,")).toBe(true);
    expect(build("ka").test(".ka.")).toBe(true);
  });

  it("matches when surrounded by non-ASCII punctuation", () => {
    expect(build("ka").test("«ka»")).toBe(true);
    expect(build("ka").test("—ka—")).toBe(true);
  });

  it("supports escaped multi-word markers", () => {
    const re = build("sa\\s+ta");
    expect(re.test("el sa ta kume")).toBe(true);
    re.lastIndex = 0;
    expect(re.test("sata")).toBe(false);
    expect(build("sa\\s+ta").test("sa ta")).toBe(true);
  });

  it("returns a usable string for new RegExp", () => {
    expect(typeof unicodeWord("x")).toBe("string");
    expect(unicodeWord("x")).toContain("\\p{L}");
    expect(unicodeWord("x")).toContain("\\p{N}");
    expect(unicodeWord("x")).toContain("\\p{M}");
  });

  it("does not match inside NFD-decomposed words", () => {
    // `sádi` in NFD: "sa" + combining acute (U+0301) + "di".
    // The boundary check at offset 2 must reject the combining mark, otherwise
    // the helper reintroduces the same false-positive class it set out to
    // eliminate.
    const nfd = "sádi";
    expect(build("sa").test(nfd)).toBe(false);
    expect(build("di").test(nfd)).toBe(false);
  });
});

describe("UNICODE_WORD_BEFORE (leading boundary only)", () => {
  function buildPrefix(escaped: string, flags = "giu"): RegExp {
    return new RegExp(UNICODE_WORD_BEFORE + escaped, flags);
  }

  it("matches at word start across ASCII and non-ASCII neighbors", () => {
    expect(buildPrefix("ch(?=[aeiou])").test("chiga")).toBe(true);
    expect(buildPrefix("ch(?=[aeiou])").test("Chada")).toBe(true);
  });

  it("does not match mid-word when preceded by a letter", () => {
    expect(buildPrefix("ch(?=[aeiou])").test("merchant")).toBe(false);
    expect(buildPrefix("ch(?=[aeiou])").test("Anchorage")).toBe(false);
  });

  it("does not match when preceded by a non-ASCII letter", () => {
    expect(buildPrefix("ch(?=[aeiou])").test("Açúchada")).toBe(false);
  });
});

describe("UNICODE_WORD_AFTER (trailing boundary only)", () => {
  function buildSuffix(escaped: string, flags = "giu"): RegExp {
    return new RegExp(escaped + UNICODE_WORD_AFTER, flags);
  }

  it("matches when followed by whitespace or punctuation", () => {
    expect(buildSuffix("ka").test("ka.")).toBe(true);
    expect(buildSuffix("ka").test("ka ")).toBe(true);
  });

  it("does not match when followed by an ASCII or non-ASCII letter", () => {
    expect(buildSuffix("ka").test("kasa")).toBe(false);
    expect(buildSuffix("sa").test("saúdi")).toBe(false);
  });
});
