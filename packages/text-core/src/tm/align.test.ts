import { describe, expect, it } from "vitest";
import { alignSentencePairs } from "./align.js";

describe("alignSentencePairs", () => {
  it("pairs sentences positionally when counts match (>= 2)", () => {
    const pairs = alignSentencePairs(
      "The clinic opens at eight. Payment is cash only.",
      "Klinika ta abri oitu ora. Pagamentu na dinheru sô."
    );
    expect(pairs).toEqual([
      {
        source: "The clinic opens at eight.",
        target: "Klinika ta abri oitu ora.",
        sentenceIndex: 0,
      },
      {
        source: "Payment is cash only.",
        target: "Pagamentu na dinheru sô.",
        sentenceIndex: 1,
      },
    ]);
  });

  it("falls back to one whole-paragraph pair when counts differ", () => {
    const pairs = alignSentencePairs(
      "It rained. We stayed home. The road flooded.",
      "Txobe txeu i nu fika na kasa." // 1 target sentence vs 3 source
    );
    expect(pairs).toEqual([
      {
        source: "It rained. We stayed home. The road flooded.",
        target: "Txobe txeu i nu fika na kasa.",
      },
    ]);
    expect(pairs[0]!.sentenceIndex).toBeUndefined();
  });

  it("returns a whole-paragraph pair for a single-sentence paragraph", () => {
    const pairs = alignSentencePairs(
      "The doctor will see you now.",
      "Duturu ta odjau gosi."
    );
    expect(pairs).toHaveLength(1);
    expect(pairs[0]!.sentenceIndex).toBeUndefined();
    expect(pairs[0]!.source).toBe("The doctor will see you now.");
  });
});
