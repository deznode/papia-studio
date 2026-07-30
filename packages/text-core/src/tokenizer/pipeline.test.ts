import { describe, it, expect } from "vitest";
import { tokenize } from "./pipeline.js";
import { normalizeText } from "./normalize.js";

function verifyOffsets(text: string, result: ReturnType<typeof tokenize>) {
  for (const s of result.sentences) {
    expect(text.slice(s.start, s.end)).toBe(s.text);
  }
  for (const t of result.tokens) {
    expect(text.slice(t.start, t.end)).toBe(t.text);
  }
}

describe("tokenize", () => {
  describe("full pipeline integration", () => {
    it("tokenizes a Kriolu sentence with MWE", () => {
      const input = "N ta bai kasa pa modi N ten trabadju.";
      const result = tokenize(input);

      expect(result.sentences).toHaveLength(1);

      const phraseToken = result.tokens.find((t) => t.type === "phrase");
      expect(phraseToken).toBeDefined();
      expect(phraseToken!.text).toBe("pa modi");

      const wordTexts = result.tokens
        .filter((t) => t.type === "word")
        .map((t) => t.text);
      expect(wordTexts).toContain("N");
      expect(wordTexts).toContain("ta");
      expect(wordTexts).toContain("bai");
      expect(wordTexts).toContain("kasa");

      verifyOffsets(normalizeText(input), result);
    });

    it("tokenizes multiple sentences", () => {
      const input = "E bai kasa. E ta kume.";
      const result = tokenize(input);

      expect(result.sentences).toHaveLength(2);
      expect(result.sentences[0]!.text).toBe("E bai kasa.");
      expect(result.sentences[1]!.text).toBe("E ta kume.");

      verifyOffsets(normalizeText(input), result);
    });
  });

  describe("normalization", () => {
    it("normalizes smart quotes and extra spaces", () => {
      const input = "\u201CHello\u201D   world.";
      const result = tokenize(input);
      const normalized = normalizeText(input);

      expect(result.sentences).toHaveLength(1);
      expect(result.tokens.some((t) => t.text === '"')).toBe(true);

      verifyOffsets(normalized, result);
    });

    it("normalizes line endings before tokenizing", () => {
      const input = "Hello.\r\nWorld.";
      const result = tokenize(input);
      const normalized = normalizeText(input);

      expect(result.sentences).toHaveLength(2);
      verifyOffsets(normalized, result);
    });
  });

  describe("empty and whitespace input", () => {
    it("returns empty result for empty string", () => {
      const result = tokenize("");
      expect(result).toEqual({ sentences: [], tokens: [] });
    });

    it("returns empty result for whitespace-only", () => {
      const result = tokenize("   ");
      expect(result).toEqual({ sentences: [], tokens: [] });
    });
  });

  describe("Kriolu MWE detection", () => {
    it("detects sta ta as progressive marker", () => {
      const input = "E sta ta bai kasa.";
      const result = tokenize(input);

      const phrases = result.tokens.filter((t) => t.type === "phrase");
      expect(phrases).toHaveLength(1);
      expect(phrases[0]!.text).toBe("sta ta");

      verifyOffsets(normalizeText(input), result);
    });

    it("detects txeu bes", () => {
      const input = "Txeu bes e ta bai.";
      const result = tokenize(input);

      const phrases = result.tokens.filter((t) => t.type === "phrase");
      expect(phrases).toHaveLength(1);
      expect(phrases[0]!.text).toBe("Txeu bes");

      verifyOffsets(normalizeText(input), result);
    });

    it("detects multiple MWEs across sentences", () => {
      const input = "E bai pa modi e ten trabadju. Dja ki e txiga, e senta.";
      const result = tokenize(input);

      expect(result.sentences).toHaveLength(2);

      const phrases = result.tokens.filter((t) => t.type === "phrase");
      expect(phrases).toHaveLength(2);
      expect(phrases[0]!.text).toBe("pa modi");
      expect(phrases[1]!.text).toBe("Dja ki");

      verifyOffsets(normalizeText(input), result);
    });
  });

  describe("offset consistency", () => {
    it("all token offsets map back to the normalized text", () => {
      const input = "O Sr. Silva ta bai kasa. E sta ta kume.";
      const normalized = normalizeText(input);
      const result = tokenize(input);

      verifyOffsets(normalized, result);
    });

    it("sentence offsets are consistent", () => {
      const input = "Primeira frazi. Segunda frazi. Tersera frazi.";
      const normalized = normalizeText(input);
      const result = tokenize(input);

      expect(result.sentences).toHaveLength(3);
      for (let i = 0; i < result.sentences.length; i++) {
        expect(result.sentences[i]!.index).toBe(i);
      }
      verifyOffsets(normalized, result);
    });

    it("handles single word input", () => {
      const result = tokenize("hello");
      expect(result.sentences).toHaveLength(1);
      expect(result.tokens).toHaveLength(1);
      expect(result.tokens[0]).toEqual({
        text: "hello",
        start: 0,
        end: 5,
        type: "word",
      });
    });
  });

  describe("punctuation handling", () => {
    it("treats punctuation as separate tokens", () => {
      const input = "E bai kasa, e ta kume.";
      const result = tokenize(input);

      const punctTokens = result.tokens.filter((t) => t.type === "punctuation");
      expect(punctTokens.map((t) => t.text)).toEqual([",", "."]);

      verifyOffsets(normalizeText(input), result);
    });

    it("handles ellipsis in sentences", () => {
      const input = "E ta pensa... ma e bai.";
      const result = tokenize(input);

      expect(result.sentences).toHaveLength(2);
      verifyOffsets(normalizeText(input), result);
    });
  });
});
