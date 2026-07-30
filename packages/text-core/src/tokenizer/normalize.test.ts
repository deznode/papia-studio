import { describe, it, expect } from "vitest";
import { normalizeText, normalizeTMKey } from "./normalize.js";

describe("normalizeText", () => {
  describe("smart quotes", () => {
    it("converts left/right double quotes to straight quotes", () => {
      expect(normalizeText("\u201CHello\u201D")).toBe('"Hello"');
    });

    it("converts left/right single quotes to straight quotes", () => {
      expect(normalizeText("\u2018world\u2019")).toBe("'world'");
    });
  });

  describe("whitespace normalization", () => {
    it("collapses multiple spaces to single space", () => {
      expect(normalizeText("hello   world")).toBe("hello world");
    });

    it("preserves single newlines", () => {
      expect(normalizeText("line one\nline two")).toBe("line one\nline two");
    });

    it("preserves double newlines (paragraph breaks)", () => {
      expect(normalizeText("para one\n\npara two")).toBe(
        "para one\n\npara two"
      );
    });

    it("does not collapse spaces across newlines", () => {
      expect(normalizeText("hello\n  world")).toBe("hello\nworld");
    });

    it("normalizes tab characters to spaces", () => {
      expect(normalizeText("hello\tworld")).toBe("hello world");
    });

    it("preserves triple+ newlines", () => {
      expect(normalizeText("a\n\n\nb")).toBe("a\n\n\nb");
    });
  });

  describe("line endings", () => {
    it("converts \\r\\n to \\n", () => {
      expect(normalizeText("hello\r\nworld")).toBe("hello\nworld");
    });

    it("converts standalone \\r to \\n", () => {
      expect(normalizeText("hello\rworld")).toBe("hello\nworld");
    });
  });

  describe("trailing whitespace", () => {
    it("trims trailing whitespace per line", () => {
      expect(normalizeText("hello   \nworld  ")).toBe("hello\nworld");
    });

    it("trims trailing whitespace before paragraph breaks", () => {
      expect(normalizeText("para one  \n\npara two  ")).toBe(
        "para one\n\npara two"
      );
    });
  });

  describe("Unicode NFC normalization", () => {
    it("normalizes decomposed diacritics to composed form", () => {
      const decomposed = "e\u0301";
      const composed = "\u00E9";
      expect(normalizeText(decomposed)).toBe(composed);
    });

    it("leaves already-composed characters unchanged", () => {
      expect(normalizeText("\u00E9")).toBe("\u00E9");
    });
  });

  describe("idempotency", () => {
    it("produces the same result when applied twice", () => {
      const inputs = [
        "\u201CHello\u201D  world\r\n  test  \n\nfoo  ",
        "e\u0301 simple text",
        "already clean text",
        "",
        "   ",
      ];
      for (const input of inputs) {
        const once = normalizeText(input);
        const twice = normalizeText(once);
        expect(twice).toBe(once);
      }
    });
  });

  describe("edge cases", () => {
    it("returns empty string for empty input", () => {
      expect(normalizeText("")).toBe("");
    });

    it("returns empty string for whitespace-only input", () => {
      expect(normalizeText("   ")).toBe("");
    });

    it("handles mixed smart quotes and whitespace", () => {
      expect(normalizeText("\u201CHello\u201D   \u2018world\u2019")).toBe(
        "\"Hello\" 'world'"
      );
    });
  });
});

describe("normalizeTMKey", () => {
  it("lowercases text in addition to standard normalization", () => {
    expect(normalizeTMKey("Hello World")).toBe("hello world");
  });

  it("matches same sentence with different capitalization", () => {
    expect(normalizeTMKey("Good morning")).toBe(normalizeTMKey("Good Morning"));
    expect(normalizeTMKey("HELLO")).toBe(normalizeTMKey("hello"));
  });

  it("applies all normalizeText transformations plus lowercase", () => {
    expect(normalizeTMKey("\u201CHello\u201D   World")).toBe('"hello" world');
  });

  it("returns empty string for empty input", () => {
    expect(normalizeTMKey("")).toBe("");
  });
});
