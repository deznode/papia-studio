import { describe, it, expect } from "vitest";
import { detectPhrases, MWE_LIST } from "./phrases.js";
import type { Token } from "./types.js";

/**
 * Build a token array from a string. Words become 'word' tokens and
 * standalone punctuation characters (. , ; ! ? :) become 'punctuation' tokens.
 * Offsets are computed based on single-space separation.
 */
function makeTokens(text: string): Token[] {
  const parts = text.split(/\s+/).filter((p) => p.length > 0);
  const tokens: Token[] = [];
  let offset = 0;

  for (let i = 0; i < parts.length; i++) {
    if (i > 0) offset++; // account for space separator
    const part = parts[i]!;
    const isPunctuation = /^[.,;!?:]+$/.test(part);
    tokens.push({
      text: part,
      start: offset,
      end: offset + part.length,
      type: isPunctuation ? "punctuation" : "word",
    });
    offset += part.length;
  }

  return tokens;
}

describe("detectPhrases", () => {
  describe("basic phrase detection", () => {
    it('merges "pa modi" into a single phrase token', () => {
      const tokens = makeTokens("N ta bai kasa pa modi N ten trabadju");
      const result = detectPhrases(tokens);

      const phrase = result.find((t) => t.type === "phrase");
      expect(phrase).toBeDefined();
      expect(phrase!.text).toBe("pa modi");
      expect(result.length).toBe(tokens.length - 1); // one fewer token after merge
    });

    it("sets correct start/end offsets for merged phrase", () => {
      const tokens = makeTokens("N ta bai kasa pa modi N ten trabadju");
      const result = detectPhrases(tokens);

      const phrase = result.find((t) => t.type === "phrase")!;
      const paToken = tokens.find((t) => t.text === "pa")!;
      const modiToken = tokens.find((t) => t.text === "modi")!;
      expect(phrase.start).toBe(paToken.start);
      expect(phrase.end).toBe(modiToken.end);
    });
  });

  describe("case insensitivity", () => {
    it("matches uppercase variant and preserves original casing", () => {
      const tokens = makeTokens("Pa Modi e bai");
      const result = detectPhrases(tokens);

      const phrase = result.find((t) => t.type === "phrase");
      expect(phrase).toBeDefined();
      expect(phrase!.text).toBe("Pa Modi");
    });

    it("matches mixed case", () => {
      const tokens = makeTokens("PA MODI e bai");
      const result = detectPhrases(tokens);

      const phrase = result.find((t) => t.type === "phrase");
      expect(phrase).toBeDefined();
      expect(phrase!.text).toBe("PA MODI");
    });
  });

  describe("multiple phrases", () => {
    it('merges both "pa modi" and "dja ki" in one pass', () => {
      const tokens = makeTokens("dja ki e bai pa modi ten");
      const result = detectPhrases(tokens);

      const phrases = result.filter((t) => t.type === "phrase");
      expect(phrases).toHaveLength(2);
      expect(phrases[0]!.text).toBe("dja ki");
      expect(phrases[1]!.text).toBe("pa modi");
    });
  });

  describe("no phrases present", () => {
    it("returns all tokens unchanged when no MWE matches", () => {
      const tokens = makeTokens("N ta bai kasa");
      const result = detectPhrases(tokens);

      expect(result).toEqual(tokens);
      expect(result.every((t) => t.type === "word")).toBe(true);
    });
  });

  describe("punctuation prevents merging", () => {
    it("does not merge when punctuation sits between MWE words", () => {
      const tokens = makeTokens("pa . modi");
      const result = detectPhrases(tokens);

      expect(result.every((t) => t.type !== "phrase")).toBe(true);
      expect(result).toHaveLength(3);
    });

    it("does not merge across sentence boundary (period)", () => {
      const tokens = makeTokens("kasa pa . Modi bai");
      const result = detectPhrases(tokens);

      expect(result.find((t) => t.type === "phrase")).toBeUndefined();
    });
  });

  describe("phrase at start of token list", () => {
    it("detects phrase starting at index 0", () => {
      const tokens = makeTokens("pa modi e bai");
      const result = detectPhrases(tokens);

      expect(result[0]!.type).toBe("phrase");
      expect(result[0]!.text).toBe("pa modi");
      expect(result[0]!.start).toBe(0);
    });
  });

  describe("phrase at end of token list", () => {
    it("detects phrase at the last position", () => {
      const tokens = makeTokens("E bai pa modi");
      const result = detectPhrases(tokens);

      const last = result[result.length - 1];
      expect(last!.type).toBe("phrase");
      expect(last!.text).toBe("pa modi");
    });
  });

  describe("adjacent phrases", () => {
    it("merges two consecutive phrases", () => {
      const tokens = makeTokens("dja ki sta ta bai");
      const result = detectPhrases(tokens);

      expect(result[0]!.type).toBe("phrase");
      expect(result[0]!.text).toBe("dja ki");
      expect(result[1]!.type).toBe("phrase");
      expect(result[1]!.text).toBe("sta ta");
      expect(result[2]!.type).toBe("word");
      expect(result[2]!.text).toBe("bai");
      expect(result).toHaveLength(3);
    });
  });

  describe("all MWE entries", () => {
    it.each(MWE_LIST)('detects "%s" as a phrase', (mwe) => {
      const tokens = makeTokens(`antes ${mwe} depois`);
      const result = detectPhrases(tokens);

      const phrase = result.find((t) => t.type === "phrase");
      expect(phrase).toBeDefined();
      expect(phrase!.text).toBe(mwe);
    });
  });

  describe("offset correctness", () => {
    it("phrase.start equals first constituent start, phrase.end equals last constituent end", () => {
      const tokens = makeTokens("bai pa modi agora");
      const result = detectPhrases(tokens);

      const phrase = result.find((t) => t.type === "phrase")!;
      // "bai" = [0,3], "pa" = [4,6], "modi" = [7,11], "agora" = [12,17]
      expect(phrase.start).toBe(4);
      expect(phrase.end).toBe(11);
    });

    it("non-merged tokens retain their original offsets", () => {
      const tokens = makeTokens("bai pa modi agora");
      const result = detectPhrases(tokens);

      // "bai" should be unchanged
      expect(result[0]!.start).toBe(0);
      expect(result[0]!.end).toBe(3);
      // "agora" should be unchanged
      expect(result[2]!.start).toBe(12);
      expect(result[2]!.end).toBe(17);
    });
  });

  describe("empty input", () => {
    it("returns empty array for empty input", () => {
      expect(detectPhrases([])).toEqual([]);
    });
  });

  describe("MWE_LIST export", () => {
    it("is an array of strings", () => {
      expect(Array.isArray(MWE_LIST)).toBe(true);
      expect(MWE_LIST.every((e) => typeof e === "string")).toBe(true);
    });

    it("contains expected entries", () => {
      expect(MWE_LIST).toContain("pa modi");
      expect(MWE_LIST).toContain("dja ki");
      expect(MWE_LIST).toContain("sta ta");
      expect(MWE_LIST).toContain("sa ta");
      expect(MWE_LIST).toContain("pa ki");
      expect(MWE_LIST).toContain("txeu bes");
    });

    it("has at least 6 entries", () => {
      expect(MWE_LIST.length).toBeGreaterThanOrEqual(6);
    });
  });

  describe("immutability", () => {
    it("does not mutate the input token array", () => {
      const tokens = makeTokens("pa modi e bai");
      const original = tokens.map((t) => ({ ...t }));
      detectPhrases(tokens);

      expect(tokens).toEqual(original);
      expect(tokens).toHaveLength(original.length);
    });
  });
});
