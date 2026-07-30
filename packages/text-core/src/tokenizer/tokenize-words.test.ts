import { describe, it, expect } from "vitest";
import { tokenizeWords } from "./tokenize-words.js";
import type { Token } from "./types.js";

/**
 * Helper: verify that every token's text matches its offset slice in the input.
 */
function verifyOffsets(text: string, tokens: Token[]): void {
  for (const t of tokens) {
    expect(text.slice(t.start, t.end)).toBe(t.text);
  }
}

describe("tokenizeWords", () => {
  describe("basic word splitting", () => {
    it("splits two words with correct offsets", () => {
      const text = "hello world";
      const tokens = tokenizeWords(text);

      expect(tokens).toHaveLength(2);
      expect(tokens[0]).toEqual({
        text: "hello",
        start: 0,
        end: 5,
        type: "word",
      });
      expect(tokens[1]).toEqual({
        text: "world",
        start: 6,
        end: 11,
        type: "word",
      });
      verifyOffsets(text, tokens);
    });

    it("splits three words with multiple spaces", () => {
      const text = "one   two  three";
      const tokens = tokenizeWords(text);

      expect(tokens).toHaveLength(3);
      expect(tokens[0]).toEqual({
        text: "one",
        start: 0,
        end: 3,
        type: "word",
      });
      expect(tokens[1]).toEqual({
        text: "two",
        start: 6,
        end: 9,
        type: "word",
      });
      expect(tokens[2]).toEqual({
        text: "three",
        start: 11,
        end: 16,
        type: "word",
      });
      verifyOffsets(text, tokens);
    });
  });

  describe("punctuation detachment", () => {
    it("detaches trailing comma and period", () => {
      const text = "hello, world.";
      const tokens = tokenizeWords(text);

      expect(tokens).toHaveLength(4);
      expect(tokens[0]).toEqual({
        text: "hello",
        start: 0,
        end: 5,
        type: "word",
      });
      expect(tokens[1]).toEqual({
        text: ",",
        start: 5,
        end: 6,
        type: "punctuation",
      });
      expect(tokens[2]).toEqual({
        text: "world",
        start: 7,
        end: 12,
        type: "word",
      });
      expect(tokens[3]).toEqual({
        text: ".",
        start: 12,
        end: 13,
        type: "punctuation",
      });
      verifyOffsets(text, tokens);
    });

    it("detaches trailing exclamation mark", () => {
      const text = "Hello!";
      const tokens = tokenizeWords(text);

      expect(tokens).toHaveLength(2);
      expect(tokens[0]).toEqual({
        text: "Hello",
        start: 0,
        end: 5,
        type: "word",
      });
      expect(tokens[1]).toEqual({
        text: "!",
        start: 5,
        end: 6,
        type: "punctuation",
      });
      verifyOffsets(text, tokens);
    });

    it("detaches trailing semicolon", () => {
      const text = "yes; no";
      const tokens = tokenizeWords(text);

      expect(tokens).toHaveLength(3);
      expect(tokens[0]).toEqual({
        text: "yes",
        start: 0,
        end: 3,
        type: "word",
      });
      expect(tokens[1]).toEqual({
        text: ";",
        start: 3,
        end: 4,
        type: "punctuation",
      });
      expect(tokens[2]).toEqual({ text: "no", start: 5, end: 7, type: "word" });
      verifyOffsets(text, tokens);
    });

    it("detaches trailing colon", () => {
      const text = "note:";
      const tokens = tokenizeWords(text);

      expect(tokens).toHaveLength(2);
      expect(tokens[0]).toEqual({
        text: "note",
        start: 0,
        end: 4,
        type: "word",
      });
      expect(tokens[1]).toEqual({
        text: ":",
        start: 4,
        end: 5,
        type: "punctuation",
      });
      verifyOffsets(text, tokens);
    });
  });

  describe("quotes", () => {
    it("detaches surrounding double quotes", () => {
      const text = '"Hello"';
      const tokens = tokenizeWords(text);

      expect(tokens).toHaveLength(3);
      expect(tokens[0]).toEqual({
        text: '"',
        start: 0,
        end: 1,
        type: "punctuation",
      });
      expect(tokens[1]).toEqual({
        text: "Hello",
        start: 1,
        end: 6,
        type: "word",
      });
      expect(tokens[2]).toEqual({
        text: '"',
        start: 6,
        end: 7,
        type: "punctuation",
      });
      verifyOffsets(text, tokens);
    });

    it("detaches leading single quote", () => {
      const text = "'hello";
      const tokens = tokenizeWords(text);

      expect(tokens).toHaveLength(2);
      expect(tokens[0]).toEqual({
        text: "'",
        start: 0,
        end: 1,
        type: "punctuation",
      });
      expect(tokens[1]).toEqual({
        text: "hello",
        start: 1,
        end: 6,
        type: "word",
      });
      verifyOffsets(text, tokens);
    });
  });

  describe("consecutive punctuation", () => {
    it("groups trailing ?! as a single punctuation token", () => {
      const text = "Really?!";
      const tokens = tokenizeWords(text);

      expect(tokens).toHaveLength(2);
      expect(tokens[0]).toEqual({
        text: "Really",
        start: 0,
        end: 6,
        type: "word",
      });
      expect(tokens[1]).toEqual({
        text: "?!",
        start: 6,
        end: 8,
        type: "punctuation",
      });
      verifyOffsets(text, tokens);
    });

    it("groups trailing ellipsis as a single punctuation token", () => {
      const text = "Wait...";
      const tokens = tokenizeWords(text);

      expect(tokens).toHaveLength(2);
      expect(tokens[0]).toEqual({
        text: "Wait",
        start: 0,
        end: 4,
        type: "word",
      });
      expect(tokens[1]).toEqual({
        text: "...",
        start: 4,
        end: 7,
        type: "punctuation",
      });
      verifyOffsets(text, tokens);
    });

    it("handles standalone punctuation cluster as a single token", () => {
      const text = "...";
      const tokens = tokenizeWords(text);

      expect(tokens).toHaveLength(1);
      expect(tokens[0]).toEqual({
        text: "...",
        start: 0,
        end: 3,
        type: "punctuation",
      });
      verifyOffsets(text, tokens);
    });
  });

  describe("parentheses", () => {
    it("detaches surrounding parentheses", () => {
      const text = "(hello)";
      const tokens = tokenizeWords(text);

      expect(tokens).toHaveLength(3);
      expect(tokens[0]).toEqual({
        text: "(",
        start: 0,
        end: 1,
        type: "punctuation",
      });
      expect(tokens[1]).toEqual({
        text: "hello",
        start: 1,
        end: 6,
        type: "word",
      });
      expect(tokens[2]).toEqual({
        text: ")",
        start: 6,
        end: 7,
        type: "punctuation",
      });
      verifyOffsets(text, tokens);
    });

    it("detaches surrounding square brackets", () => {
      const text = "[word]";
      const tokens = tokenizeWords(text);

      expect(tokens).toHaveLength(3);
      expect(tokens[0]).toEqual({
        text: "[",
        start: 0,
        end: 1,
        type: "punctuation",
      });
      expect(tokens[1]).toEqual({
        text: "word",
        start: 1,
        end: 5,
        type: "word",
      });
      expect(tokens[2]).toEqual({
        text: "]",
        start: 5,
        end: 6,
        type: "punctuation",
      });
      verifyOffsets(text, tokens);
    });
  });

  describe("apostrophes in words", () => {
    it("keeps trailing apostrophe with Kriolu N' pronoun", () => {
      const text = "N' ta bai";
      const tokens = tokenizeWords(text);

      expect(tokens).toHaveLength(3);
      expect(tokens[0]).toEqual({ text: "N'", start: 0, end: 2, type: "word" });
      expect(tokens[1]).toEqual({ text: "ta", start: 3, end: 5, type: "word" });
      expect(tokens[2]).toEqual({
        text: "bai",
        start: 6,
        end: 9,
        type: "word",
      });
      verifyOffsets(text, tokens);
    });

    it("keeps apostrophe inside contractions", () => {
      const text = "don't";
      const tokens = tokenizeWords(text);

      expect(tokens).toHaveLength(1);
      expect(tokens[0]).toEqual({
        text: "don't",
        start: 0,
        end: 5,
        type: "word",
      });
      verifyOffsets(text, tokens);
    });

    it("keeps apostrophe in possessives", () => {
      const text = "cat's";
      const tokens = tokenizeWords(text);

      expect(tokens).toHaveLength(1);
      expect(tokens[0]).toEqual({
        text: "cat's",
        start: 0,
        end: 5,
        type: "word",
      });
      verifyOffsets(text, tokens);
    });
  });

  describe("empty and whitespace input", () => {
    it("returns empty array for empty string", () => {
      expect(tokenizeWords("")).toEqual([]);
    });

    it("returns empty array for whitespace-only string", () => {
      expect(tokenizeWords("   ")).toEqual([]);
    });

    it("returns empty array for tabs and newlines", () => {
      expect(tokenizeWords("\t\n  ")).toEqual([]);
    });
  });

  describe("single word", () => {
    it("returns one word token", () => {
      const text = "hello";
      const tokens = tokenizeWords(text);

      expect(tokens).toHaveLength(1);
      expect(tokens[0]).toEqual({
        text: "hello",
        start: 0,
        end: 5,
        type: "word",
      });
      verifyOffsets(text, tokens);
    });
  });

  describe("offset verification", () => {
    it("offsets are correct for all tokens in a complex sentence", () => {
      const text = '"Hello," she said, "world!"';
      const tokens = tokenizeWords(text);

      verifyOffsets(text, tokens);

      // Verify all tokens are contiguous when sorted by start
      const sorted = [...tokens].sort((a, b) => a.start - b.start);
      for (let i = 0; i < sorted.length; i++) {
        expect(sorted[i]!.start).toBeGreaterThanOrEqual(0);
        expect(sorted[i]!.end).toBeLessThanOrEqual(text.length);
        expect(sorted[i]!.end).toBeGreaterThan(sorted[i]!.start);
      }
    });

    it("offsets match slice for mixed punctuation and words", () => {
      const text = "(wait... really?!)";
      const tokens = tokenizeWords(text);

      verifyOffsets(text, tokens);
    });
  });

  describe("ALUPEC words", () => {
    it("tokenizes Kriolu words without special characters", () => {
      const text = "kaza bonitu";
      const tokens = tokenizeWords(text);

      expect(tokens).toHaveLength(2);
      expect(tokens[0]).toEqual({
        text: "kaza",
        start: 0,
        end: 4,
        type: "word",
      });
      expect(tokens[1]).toEqual({
        text: "bonitu",
        start: 5,
        end: 11,
        type: "word",
      });
      verifyOffsets(text, tokens);
    });

    it("tokenizes Kriolu sentence with punctuation", () => {
      const text = "N' ta papia kriolu.";
      const tokens = tokenizeWords(text);

      expect(tokens).toHaveLength(5);
      expect(tokens[0]).toEqual({ text: "N'", start: 0, end: 2, type: "word" });
      expect(tokens[1]).toEqual({ text: "ta", start: 3, end: 5, type: "word" });
      expect(tokens[2]).toEqual({
        text: "papia",
        start: 6,
        end: 11,
        type: "word",
      });
      expect(tokens[3]).toEqual({
        text: "kriolu",
        start: 12,
        end: 18,
        type: "word",
      });
      expect(tokens[4]).toEqual({
        text: ".",
        start: 18,
        end: 19,
        type: "punctuation",
      });
      verifyOffsets(text, tokens);
    });
  });

  describe("edge cases", () => {
    it("handles word with leading and trailing punctuation", () => {
      const text = '"word",';
      const tokens = tokenizeWords(text);

      expect(tokens).toHaveLength(3);
      expect(tokens[0]).toEqual({
        text: '"',
        start: 0,
        end: 1,
        type: "punctuation",
      });
      expect(tokens[1]).toEqual({
        text: "word",
        start: 1,
        end: 5,
        type: "word",
      });
      expect(tokens[2]).toEqual({
        text: '",',
        start: 5,
        end: 7,
        type: "punctuation",
      });
      verifyOffsets(text, tokens);
    });

    it("handles multiple punctuation-only chunks", () => {
      const text = "... !";
      const tokens = tokenizeWords(text);

      expect(tokens).toHaveLength(2);
      expect(tokens[0]).toEqual({
        text: "...",
        start: 0,
        end: 3,
        type: "punctuation",
      });
      expect(tokens[1]).toEqual({
        text: "!",
        start: 4,
        end: 5,
        type: "punctuation",
      });
      verifyOffsets(text, tokens);
    });

    it("handles question mark", () => {
      const text = "Why?";
      const tokens = tokenizeWords(text);

      expect(tokens).toHaveLength(2);
      expect(tokens[0]).toEqual({
        text: "Why",
        start: 0,
        end: 3,
        type: "word",
      });
      expect(tokens[1]).toEqual({
        text: "?",
        start: 3,
        end: 4,
        type: "punctuation",
      });
      verifyOffsets(text, tokens);
    });

    it("handles text with leading whitespace", () => {
      const text = "  hello";
      const tokens = tokenizeWords(text);

      expect(tokens).toHaveLength(1);
      expect(tokens[0]).toEqual({
        text: "hello",
        start: 2,
        end: 7,
        type: "word",
      });
      verifyOffsets(text, tokens);
    });

    it("handles text with trailing whitespace", () => {
      const text = "hello  ";
      const tokens = tokenizeWords(text);

      expect(tokens).toHaveLength(1);
      expect(tokens[0]).toEqual({
        text: "hello",
        start: 0,
        end: 5,
        type: "word",
      });
      verifyOffsets(text, tokens);
    });
  });
});
