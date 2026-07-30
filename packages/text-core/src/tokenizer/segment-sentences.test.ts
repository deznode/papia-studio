import { describe, it, expect } from "vitest";
import { segmentSentences } from "./segment-sentences.js";

/** Helper: verify offset invariants for all sentences */
function verifyOffsets(
  input: string,
  sentences: ReturnType<typeof segmentSentences>
) {
  for (let i = 0; i < sentences.length; i++) {
    const s = sentences[i];
    expect(s!.index).toBe(i);
    expect(input.slice(s!.start, s!.end)).toBe(s!.text);
  }
}

describe("segmentSentences", () => {
  describe("basic splitting", () => {
    it("splits two sentences ending with periods", () => {
      const input = "Hello. World.";
      const result = segmentSentences(input);
      expect(result).toHaveLength(2);
      expect(result[0]!.text).toBe("Hello.");
      expect(result[1]!.text).toBe("World.");
      verifyOffsets(input, result);
    });

    it("splits sentences ending with ! and ?", () => {
      const input = "Hello! World?";
      const result = segmentSentences(input);
      expect(result).toHaveLength(2);
      expect(result[0]!.text).toBe("Hello!");
      expect(result[1]!.text).toBe("World?");
      verifyOffsets(input, result);
    });

    it("splits three sentences", () => {
      const input = "One. Two. Three.";
      const result = segmentSentences(input);
      expect(result).toHaveLength(3);
      expect(result[0]!.text).toBe("One.");
      expect(result[1]!.text).toBe("Two.");
      expect(result[2]!.text).toBe("Three.");
      verifyOffsets(input, result);
    });

    it("handles mixed punctuation across sentences", () => {
      const input = "First. Second! Third?";
      const result = segmentSentences(input);
      expect(result).toHaveLength(3);
      expect(result[0]!.text).toBe("First.");
      expect(result[1]!.text).toBe("Second!");
      expect(result[2]!.text).toBe("Third?");
      verifyOffsets(input, result);
    });
  });

  describe("abbreviations", () => {
    it("does not split on Sr.", () => {
      const input = "O Sr. Silva ta bai.";
      const result = segmentSentences(input);
      expect(result).toHaveLength(1);
      expect(result[0]!.text).toBe("O Sr. Silva ta bai.");
      verifyOffsets(input, result);
    });

    it("does not split on Sra.", () => {
      const input = "Sra. Maria ta mora li.";
      const result = segmentSentences(input);
      expect(result).toHaveLength(1);
      expect(result[0]!.text).toBe("Sra. Maria ta mora li.");
      verifyOffsets(input, result);
    });

    it("does not split on Dr.", () => {
      const input = "Dr. Jones ta trata el.";
      const result = segmentSentences(input);
      expect(result).toHaveLength(1);
      expect(result[0]!.text).toBe("Dr. Jones ta trata el.");
      verifyOffsets(input, result);
    });

    it("does not split on etc.", () => {
      const input = "E ten livru, etc. na mesa.";
      const result = segmentSentences(input);
      expect(result).toHaveLength(1);
      expect(result[0]!.text).toBe("E ten livru, etc. na mesa.");
      verifyOffsets(input, result);
    });

    it("does not split on p.", () => {
      const input = "Ver p. 42 di livru.";
      const result = segmentSentences(input);
      expect(result).toHaveLength(1);
      expect(result[0]!.text).toBe("Ver p. 42 di livru.");
      verifyOffsets(input, result);
    });

    it("does not split on fig.", () => {
      const input = "Ver fig. 3.";
      const result = segmentSentences(input);
      expect(result).toHaveLength(1);
      expect(result[0]!.text).toBe("Ver fig. 3.");
      verifyOffsets(input, result);
    });

    it("handles abbreviation case-insensitively", () => {
      const input = "O SR. Silva ta bai.";
      const result = segmentSentences(input);
      expect(result).toHaveLength(1);
      verifyOffsets(input, result);
    });
  });

  describe("decimals", () => {
    it("does not split on decimal number 3.14", () => {
      const input = "E kusta 3.14 eskudus.";
      const result = segmentSentences(input);
      expect(result).toHaveLength(1);
      expect(result[0]!.text).toBe("E kusta 3.14 eskudus.");
      verifyOffsets(input, result);
    });

    it("does not split on large decimal 25.000", () => {
      const input = "Ten 25.000 pesoa.";
      const result = segmentSentences(input);
      expect(result).toHaveLength(1);
      expect(result[0]!.text).toBe("Ten 25.000 pesoa.");
      verifyOffsets(input, result);
    });
  });

  describe("ellipsis", () => {
    it("splits on ellipsis followed by more text", () => {
      const input = "E ta pensa... ma e bai.";
      const result = segmentSentences(input);
      expect(result).toHaveLength(2);
      expect(result[0]!.text).toBe("E ta pensa...");
      expect(result[1]!.text).toBe("ma e bai.");
      verifyOffsets(input, result);
    });

    it("handles ellipsis at end of text", () => {
      const input = "Sabi...";
      const result = segmentSentences(input);
      expect(result).toHaveLength(1);
      expect(result[0]!.text).toBe("Sabi...");
      verifyOffsets(input, result);
    });

    it("handles more than three dots as single ellipsis", () => {
      const input = "Wait..... Really?";
      const result = segmentSentences(input);
      expect(result).toHaveLength(2);
      expect(result[0]!.text).toBe("Wait.....");
      expect(result[1]!.text).toBe("Really?");
      verifyOffsets(input, result);
    });
  });

  describe("multiple end punctuation", () => {
    it("treats ?! as single boundary", () => {
      const input = "Verdadi?! E ta bai.";
      const result = segmentSentences(input);
      expect(result).toHaveLength(2);
      expect(result[0]!.text).toBe("Verdadi?!");
      expect(result[1]!.text).toBe("E ta bai.");
      verifyOffsets(input, result);
    });

    it("treats !! as single boundary", () => {
      const input = "Nau!! E ka ta bai.";
      const result = segmentSentences(input);
      expect(result).toHaveLength(2);
      expect(result[0]!.text).toBe("Nau!!");
      expect(result[1]!.text).toBe("E ka ta bai.");
      verifyOffsets(input, result);
    });

    it("treats ?!? as single boundary", () => {
      const input = "What?!? Incredible.";
      const result = segmentSentences(input);
      expect(result).toHaveLength(2);
      expect(result[0]!.text).toBe("What?!?");
      expect(result[1]!.text).toBe("Incredible.");
      verifyOffsets(input, result);
    });
  });

  describe("no final punctuation", () => {
    it("returns entire input as one sentence", () => {
      const input = "Single sentence";
      const result = segmentSentences(input);
      expect(result).toHaveLength(1);
      expect(result[0]!.text).toBe("Single sentence");
      verifyOffsets(input, result);
    });

    it("handles sentence followed by unpunctuated text", () => {
      const input = "First. Second sentence without punctuation";
      const result = segmentSentences(input);
      expect(result).toHaveLength(2);
      expect(result[0]!.text).toBe("First.");
      expect(result[1]!.text).toBe("Second sentence without punctuation");
      verifyOffsets(input, result);
    });
  });

  describe("edge cases", () => {
    it("returns empty array for empty string", () => {
      expect(segmentSentences("")).toEqual([]);
    });

    it("returns empty array for whitespace-only string", () => {
      expect(segmentSentences("   ")).toEqual([]);
      expect(segmentSentences("\t\n")).toEqual([]);
    });

    it("handles a single word", () => {
      const input = "Hello";
      const result = segmentSentences(input);
      expect(result).toHaveLength(1);
      expect(result[0]!.text).toBe("Hello");
      expect(result[0]!.index).toBe(0);
      verifyOffsets(input, result);
    });

    it("handles a single punctuated sentence", () => {
      const input = "Hello.";
      const result = segmentSentences(input);
      expect(result).toHaveLength(1);
      expect(result[0]!.text).toBe("Hello.");
      verifyOffsets(input, result);
    });

    it("handles multiple spaces between sentences", () => {
      const input = "Hello.   World.";
      const result = segmentSentences(input);
      expect(result).toHaveLength(2);
      expect(result[0]!.text).toBe("Hello.");
      expect(result[1]!.text).toBe("World.");
      verifyOffsets(input, result);
    });
  });

  describe("offset verification", () => {
    it("offsets are correct for all basic cases", () => {
      const input = "Hello. World.";
      const result = segmentSentences(input);
      expect(result[0]!.start).toBe(0);
      expect(result[0]!.end).toBe(6);
      expect(result[1]!.start).toBe(7);
      expect(result[1]!.end).toBe(13);
      verifyOffsets(input, result);
    });

    it("indices are sequential starting from zero", () => {
      const input = "One. Two. Three.";
      const result = segmentSentences(input);
      expect(result[0]!.index).toBe(0);
      expect(result[1]!.index).toBe(1);
      expect(result[2]!.index).toBe(2);
    });

    it("offsets work with ellipsis split", () => {
      const input = "E ta pensa... ma e bai.";
      const result = segmentSentences(input);
      expect(input.slice(result[0]!.start, result[0]!.end)).toBe(
        "E ta pensa..."
      );
      expect(input.slice(result[1]!.start, result[1]!.end)).toBe("ma e bai.");
    });

    it("offsets work with consecutive punctuation", () => {
      const input = "Verdadi?! E ta bai.";
      const result = segmentSentences(input);
      expect(input.slice(result[0]!.start, result[0]!.end)).toBe("Verdadi?!");
      expect(input.slice(result[1]!.start, result[1]!.end)).toBe("E ta bai.");
    });
  });
});
