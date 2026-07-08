import { describe, expect, it } from "vitest";

import {
  compareSegmentation,
  runThreshold,
  scoreTMQuery,
  splitSentences,
  summarizeThreshold,
  toEntry,
} from "./score-tm";
import type { TMEvalCases, TMQueryCase, TMQueryOutcome } from "./types";
import casesData from "./cases.json";

const cases = casesData as unknown as TMEvalCases;

const CORPUS = [
  { id: "c1", source: "The doctor will see you now." },
  { id: "c2", source: "Please send me the report by Friday." },
];
const entries = CORPUS.map(toEntry);

function score(query: TMQueryCase, threshold = 0.75): TMQueryOutcome {
  return scoreTMQuery(query, entries, threshold);
}

describe("toEntry", () => {
  it("normalizes the source for matching (lowercased, NFC)", () => {
    const e = toEntry({ id: "x", source: "  The  DOCTOR  will see you.  " });
    expect(e.sourceNormalized).toBe("the doctor will see you.");
    expect(e.id).toBe("x");
    expect(e.approved).toBe(true);
  });

  it("fills an inert synthetic target when none provided", () => {
    expect(toEntry({ id: "x", source: "hi" }).targetText).toBe("tm:x");
  });
});

describe("splitSentences", () => {
  it("splits on sentence-final punctuation", () => {
    expect(splitSentences("One thing. Two things! Three?")).toEqual([
      "One thing.",
      "Two things!",
      "Three?",
    ]);
  });

  it("drops empty fragments", () => {
    expect(splitSentences("   ")).toEqual([]);
  });
});

describe("scoreTMQuery classification", () => {
  it("exact match → true-positive", () => {
    const o = score({
      id: "q",
      kind: "exact",
      query: "The doctor will see you now.",
      expect: "c1",
    });
    expect(o.outcome).toBe("true-positive");
    expect(o.topId).toBe("c1");
    expect(o.topBand).toBe("100%");
    expect(o.correct).toBe(true);
  });

  it("near match (one differing word) → true-positive at 0.75", () => {
    const o = score({
      id: "q",
      kind: "synonym",
      query: "The doctor will see me now.",
      expect: "c1",
    });
    expect(o.outcome).toBe("true-positive");
    expect(o.topScore).toBeGreaterThanOrEqual(0.75);
  });

  it("unrelated query expecting no match → true-negative", () => {
    const o = score({
      id: "q",
      kind: "distractor",
      query: "Rockets launched into deep space.",
      expect: null,
    });
    expect(o.outcome).toBe("true-negative");
    expect(o.topId).toBeNull();
    expect(o.correct).toBe(true);
  });

  it("unrelated query that DID match → false-positive", () => {
    // Threshold 0 forces a match on the closest entry even when unrelated.
    const o = score(
      {
        id: "q",
        kind: "distractor",
        query: "Rockets launched into deep space.",
        expect: null,
      },
      0
    );
    expect(o.outcome).toBe("false-positive");
    expect(o.correct).toBe(false);
  });

  it("query expecting a match but finding none → false-negative", () => {
    const o = score({
      id: "q",
      kind: "exact",
      query: "Completely unrelated sentence here.",
      expect: "c1",
    });
    expect(o.outcome).toBe("false-negative");
    expect(o.correct).toBe(false);
  });

  it("matches the wrong entry → wrong-match", () => {
    // Expect c2 but the text is c1 verbatim → resolves to c1, not c2.
    const o = score({
      id: "q",
      kind: "exact",
      query: "The doctor will see you now.",
      expect: "c2",
    });
    expect(o.outcome).toBe("wrong-match");
    expect(o.topId).toBe("c1");
    expect(o.correct).toBe(false);
  });
});

describe("summarizeThreshold", () => {
  it("computes recall, precision, and band histogram", () => {
    const outcomes: TMQueryOutcome[] = [
      {
        id: "a",
        kind: "exact",
        expect: "c1",
        topId: "c1",
        topScore: 1,
        topBand: "100%",
        outcome: "true-positive",
        correct: true,
      },
      {
        id: "b",
        kind: "typo",
        expect: "c2",
        topId: "c2",
        topScore: 0.9,
        topBand: "85-94%",
        outcome: "true-positive",
        correct: true,
      },
      {
        id: "c",
        kind: "exact",
        expect: "c3",
        topId: null,
        topScore: 0,
        topBand: null,
        outcome: "false-negative",
        correct: false,
      },
      {
        id: "d",
        kind: "distractor",
        expect: null,
        topId: null,
        topScore: 0,
        topBand: null,
        outcome: "true-negative",
        correct: true,
      },
      {
        id: "e",
        kind: "distractor",
        expect: null,
        topId: "c9",
        topScore: 0.8,
        topBand: "75-84%",
        outcome: "false-positive",
        correct: false,
      },
    ];
    const m = summarizeThreshold(0.75, outcomes);
    expect(m.positives).toBe(3);
    expect(m.negatives).toBe(2);
    expect(m.recall).toBeCloseTo(2 / 3);
    expect(m.precision).toBeCloseTo(2 / 3); // 2 TP / (2 TP + 1 FP)
    expect(m.bandHistogram).toEqual({ "100%": 1, "85-94%": 1 });
  });
});

describe("regression guard — current corpus at threshold 0.75", () => {
  it("recall is perfect and precision is perfect (no false matches)", () => {
    const { metrics } = runThreshold(cases, 0.75);
    // 10 positives must all resolve to the right entry; 4 distractors must miss.
    expect(metrics.positives).toBe(10);
    expect(metrics.negatives).toBe(4);
    expect(metrics.recall).toBe(1);
    expect(metrics.precision).toBe(1);
    expect(metrics.falsePositives).toBe(0);
    expect(metrics.wrongMatches).toBe(0);
  });
});

describe("segmentation comparison — Tokenizer ROI direction", () => {
  it("sentence-level reuse strictly exceeds paragraph-level on multi-sentence cases", () => {
    const cmp = compareSegmentation(cases.segmentation, 0.75);
    expect(cmp.totalSentences).toBeGreaterThan(0);
    expect(cmp.sentenceReuseRate).toBeGreaterThan(cmp.paragraphReuseRate);
  });

  it("sentence-level reuse beats paragraph-level by a meaningful margin", () => {
    const cmp = compareSegmentation(cases.segmentation, 0.75);
    expect(
      cmp.sentenceReuseRate - cmp.paragraphReuseRate
    ).toBeGreaterThanOrEqual(0.15);
  });
});
