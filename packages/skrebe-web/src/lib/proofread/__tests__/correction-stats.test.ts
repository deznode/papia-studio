import { describe, expect, it } from "vitest";

import type { ReviewEvent } from "@papia/text-core";

import {
  DEFAULT_SUGGEST_TO_SAVE_THRESHOLD,
  computeCorrectionStats,
  selectReadyCandidates,
} from "@/lib/proofread/correction-stats";

let seq = 0;
function reviewEvent(
  type: "approved" | "rejected",
  paragraphId: string,
  before: string,
  after: string,
  timestamp?: string
): ReviewEvent {
  seq += 1;
  return {
    id: `evt-${seq}`,
    type,
    timestamp: timestamp ?? `2026-01-01T00:00:${String(seq).padStart(2, "0")}Z`,
    segmentId: paragraphId,
    data: { kind: "review-correction", paragraphId, before, after },
  };
}

describe("computeCorrectionStats", () => {
  it("aggregates matching approved corrections across distinct paragraphs into one stat", () => {
    const log: ReviewEvent[] = [
      reviewEvent("approved", "p1:0", "Kel é bo kaza.", "Kel é bu kaza."),
      reviewEvent("approved", "p2:10", "Es é bo idea.", "Es é bu idea."),
      reviewEvent(
        "approved",
        "p3:20",
        "Nu ta uza bo tempu.",
        "Nu ta uza bu tempu."
      ),
    ];
    const stats = computeCorrectionStats(log);
    expect(stats).toHaveLength(1);
    expect(stats[0]!.normBefore).toBe("bo");
    expect(stats[0]!.normAfter).toBe("bu");
    expect(stats[0]!.count).toBe(3);
    expect(stats[0]!.paragraphIds).toHaveLength(3);
    expect(stats[0]!.rejectedCount).toBe(0);
  });

  it("does not inflate the distinct-paragraph count when the same paragraphId recurs (edit instability guard)", () => {
    const log: ReviewEvent[] = [
      reviewEvent("approved", "p1:0", "Kel é bo kaza.", "Kel é bu kaza."),
      reviewEvent("approved", "p1:0", "Kel é bo kaza.", "Kel é bu kaza."),
      reviewEvent("approved", "p1:0", "Kel é bo kaza.", "Kel é bu kaza."),
    ];
    const stats = computeCorrectionStats(log);
    expect(stats[0]!.count).toBe(3);
    // Same paragraphId repeated 3x - only 1 distinct paragraph, so it must
    // never clear MIN_DISTINCT_PARAGRAPHS even though `count` hit threshold.
    expect(stats[0]!.paragraphIds).toHaveLength(1);
    expect(selectReadyCandidates(stats)).toHaveLength(0);
  });

  it("tracks rejectedCount separately from count", () => {
    const log: ReviewEvent[] = [
      reviewEvent("approved", "p1:0", "Kel é bo kaza.", "Kel é bu kaza."),
      reviewEvent("rejected", "p2:10", "Es é bo idea.", "Es é bu idea."),
    ];
    const stats = computeCorrectionStats(log);
    expect(stats[0]!.count).toBe(1);
    expect(stats[0]!.rejectedCount).toBe(1);
  });

  it("ignores events that aren't review-correction shaped", () => {
    const log: ReviewEvent[] = [
      {
        id: "e1",
        type: "accepted",
        timestamp: "2026-01-01T00:00:00Z",
        data: { ruleId: "X" },
      },
      { id: "e2", type: "created", timestamp: "2026-01-01T00:00:01Z" },
    ];
    expect(computeCorrectionStats(log)).toHaveLength(0);
  });

  it("tracks docIds when opts.docId is passed", () => {
    const log: ReviewEvent[] = [
      reviewEvent("approved", "p1:0", "Kel é bo kaza.", "Kel é bu kaza."),
    ];
    const stats = computeCorrectionStats(log, { docId: "doc-A" });
    expect(stats[0]!.docIds).toEqual(["doc-A"]);
  });
});

describe("selectReadyCandidates", () => {
  function buildLog(count: number, rejects = 0): ReviewEvent[] {
    const log: ReviewEvent[] = [];
    for (let i = 0; i < count; i++) {
      log.push(
        reviewEvent(
          "approved",
          `p${i}:${i * 10}`,
          "Kel é bo kaza.",
          "Kel é bu kaza."
        )
      );
    }
    for (let i = 0; i < rejects; i++) {
      log.push(
        reviewEvent(
          "rejected",
          `p${count + i}:${(count + i) * 10}`,
          "Kel é bo kaza.",
          "Kel é bu kaza."
        )
      );
    }
    return log;
  }

  it(`includes a candidate at the default threshold (${DEFAULT_SUGGEST_TO_SAVE_THRESHOLD}) across distinct paragraphs`, () => {
    const stats = computeCorrectionStats(
      buildLog(DEFAULT_SUGGEST_TO_SAVE_THRESHOLD)
    );
    expect(selectReadyCandidates(stats)).toHaveLength(1);
  });

  it("excludes a candidate one occurrence below threshold", () => {
    const stats = computeCorrectionStats(
      buildLog(DEFAULT_SUGGEST_TO_SAVE_THRESHOLD - 1)
    );
    expect(selectReadyCandidates(stats)).toHaveLength(0);
  });

  it("permanently suppresses a candidate with any rejected occurrence, regardless of accept count", () => {
    const stats = computeCorrectionStats(
      buildLog(DEFAULT_SUGGEST_TO_SAVE_THRESHOLD + 5, 1)
    );
    expect(selectReadyCandidates(stats)).toHaveLength(0);
  });

  it("respects a custom threshold override", () => {
    const stats = computeCorrectionStats(buildLog(2));
    expect(selectReadyCandidates(stats, { threshold: 2 })).toHaveLength(1);
  });

  it("excludes candidates already suppressed or saved", () => {
    const stats = computeCorrectionStats(
      buildLog(DEFAULT_SUGGEST_TO_SAVE_THRESHOLD)
    );
    stats[0]!.suppressedAt = "2026-01-02T00:00:00Z";
    expect(selectReadyCandidates(stats)).toHaveLength(0);

    const stats2 = computeCorrectionStats(
      buildLog(DEFAULT_SUGGEST_TO_SAVE_THRESHOLD)
    );
    stats2[0]!.savedAsRuleAt = "2026-01-02T00:00:00Z";
    expect(selectReadyCandidates(stats2)).toHaveLength(0);
  });
});
