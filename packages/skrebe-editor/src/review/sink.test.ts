// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import { LANGUAGE, normalizeTMKey } from "@papia/text-core";

import {
  BilingualSink,
  MonolingualSink,
  type ReviewEventDraft,
  type ReviewedUnit,
} from "./sink";
import type { TMServiceLike } from "../hooks/useTMIngestion";

function tmStub() {
  const upsert = vi.fn(async () => undefined);
  const deleteBySegment = vi.fn(async () => undefined);
  const service: TMServiceLike = { upsert, deleteBySegment };
  return { service, upsert, deleteBySegment };
}

const bilingualUnit: ReviewedUnit = {
  paragraphId: "h1:0",
  bundleId: "b1",
  segmentId: "seg-1",
  sourceText: "Good morning",
};

describe("BilingualSink", () => {
  it("upserts a TM entry on approval (conf 1.0, approved, English-keyed)", async () => {
    const { service, upsert } = tmStub();
    const sink = new BilingualSink(service);

    await sink.onReviewed(bilingualUnit, "Bon dia", "Bon dia, mundu");

    expect(upsert).toHaveBeenCalledTimes(1);
    expect(upsert).toHaveBeenCalledWith({
      sourceText: "Good morning",
      targetText: "Bon dia, mundu",
      sourceNormalized: normalizeTMKey("Good morning"),
      confidence: 1.0,
      approved: true,
      bundleId: "b1",
      segmentId: "seg-1",
      sourceLanguage: LANGUAGE.ENGLISH,
      targetLanguage: LANGUAGE.KRIOLU,
    });
  });

  it("alignment/keying guard: skips upsert when sourceText or segmentId is absent", async () => {
    const { service, upsert } = tmStub();
    const sink = new BilingualSink(service);

    await sink.onReviewed({ paragraphId: "h1:0", bundleId: "b1" }, "a", "b");
    await sink.onReviewed(
      { paragraphId: "h1:0", bundleId: "b1", segmentId: "seg-1" },
      "a",
      "b"
    ); // no sourceText
    await sink.onReviewed(
      { paragraphId: "h1:0", bundleId: "b1", sourceText: "src" },
      "a",
      "b"
    ); // no segmentId

    expect(upsert).not.toHaveBeenCalled();
  });

  it("unapprove deletes the TM entry by segment key", async () => {
    const { service, deleteBySegment } = tmStub();
    const sink = new BilingualSink(service);

    await sink.onUnreviewed(bilingualUnit);

    expect(deleteBySegment).toHaveBeenCalledWith("b1", "seg-1");
  });
});

describe("MonolingualSink", () => {
  it("emits a structured review-correction event (no TM effect)", async () => {
    const events: ReviewEventDraft[] = [];
    const sink = new MonolingualSink((e) => events.push(e));

    await sink.onReviewed(
      { paragraphId: "h7:3", bundleId: "b1" },
      "kasa branku",
      "kasa branka"
    );

    expect(events).toHaveLength(1);
    expect(events[0]).toEqual({
      type: "approved",
      segmentId: "h7:3",
      data: {
        kind: "review-correction",
        paragraphId: "h7:3",
        before: "kasa branku",
        after: "kasa branka",
      },
    });
  });

  it("has no onUnreviewed (append-only log)", () => {
    const sink = new MonolingualSink(() => undefined);
    expect(sink.onUnreviewed).toBeUndefined();
  });
});
