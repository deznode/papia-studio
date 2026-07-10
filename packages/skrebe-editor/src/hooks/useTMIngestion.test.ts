import { describe, it, expect, vi } from "vitest";
import { renderHook } from "@testing-library/react";
import type { DocumentBundle } from "@papia/text-core";

import { useTMIngestion, type TMServiceLike } from "./useTMIngestion";

/** Minimal bundle covering the fields useTMIngestion reads. */
function makeBundle(source: string, target: string): DocumentBundle {
  return {
    meta: { id: "bundle-1" },
    source: { text: source },
    target: {
      text: target,
      segments: [{ id: "seg-1", text: target, status: "approved" }],
    },
  } as unknown as DocumentBundle;
}

function makeTMService(): TMServiceLike {
  return {
    upsert: vi.fn().mockResolvedValue(undefined),
    deleteBySegment: vi.fn().mockResolvedValue(undefined),
  };
}

describe("useTMIngestion — approval ingestion", () => {
  it("ingests and does NOT report a skip when source/target are aligned", () => {
    const tm = makeTMService();
    const onSkip = vi.fn();
    // 1 source paragraph, 1 target paragraph → aligned.
    const bundle = makeBundle("The clinic opens at eight.", "Klinika ta abri.");

    const { result } = renderHook(() => useTMIngestion(bundle, tm, onSkip));

    result.current.handleApproval("seg-1");

    expect(tm.upsert).toHaveBeenCalledTimes(1);
    expect(onSkip).not.toHaveBeenCalled();
    expect(result.current.isAligned).toBe(true);
  });

  it("reports a 'not-aligned' skip and does NOT ingest when paragraph counts differ", () => {
    const tm = makeTMService();
    const onSkip = vi.fn();
    // 2 source paragraphs, 1 target paragraph → misaligned.
    const bundle = makeBundle(
      "The clinic opens at eight.\n\nBring your ID card.",
      "Klinika ta abri."
    );

    const { result } = renderHook(() => useTMIngestion(bundle, tm, onSkip));

    result.current.handleApproval("seg-1");

    expect(tm.upsert).not.toHaveBeenCalled();
    expect(onSkip).toHaveBeenCalledWith({
      segmentId: "seg-1",
      reason: "not-aligned",
    });
    expect(result.current.isAligned).toBe(false);
  });

  it("reports a 'segment-not-found' skip when the segment id is unknown", () => {
    const tm = makeTMService();
    const onSkip = vi.fn();
    const bundle = makeBundle("The clinic opens at eight.", "Klinika ta abri.");

    const { result } = renderHook(() => useTMIngestion(bundle, tm, onSkip));

    result.current.handleApproval("does-not-exist");

    expect(tm.upsert).not.toHaveBeenCalled();
    expect(onSkip).toHaveBeenCalledWith({
      segmentId: "does-not-exist",
      reason: "segment-not-found",
    });
  });

  it("never reports a skip when no TM service is wired (lint-only host)", () => {
    const onSkip = vi.fn();
    const bundle = makeBundle(
      "The clinic opens at eight.\n\nBring your ID card.",
      "Klinika ta abri."
    );

    const { result } = renderHook(() =>
      useTMIngestion(bundle, undefined, onSkip)
    );

    result.current.handleApproval("seg-1");

    // Presence-driven: with no sink, ingestion is a no-op end to end.
    expect(onSkip).not.toHaveBeenCalled();
  });

  it("writes one TM entry per sentence when source/target sentence counts match", async () => {
    const tm = makeTMService();
    const bundle = makeBundle("Sent one. Sent two.", "Frazi un. Frazi dos.");

    const { result } = renderHook(() => useTMIngestion(bundle, tm));

    result.current.handleApproval("seg-1");

    // Ingestion is serialized, so the writes land across microtasks.
    await vi.waitFor(() => expect(tm.upsert).toHaveBeenCalledTimes(2), {
      timeout: 500,
    });
    const calls = (tm.upsert as any).mock.calls;
    expect(calls[0][0]).toMatchObject({
      sourceText: "Sent one.",
      targetText: "Frazi un.",
      sentenceIndex: 0,
    });
    expect(calls[1][0]).toMatchObject({
      sourceText: "Sent two.",
      targetText: "Frazi dos.",
      sentenceIndex: 1,
    });
  });

  it("writes each distinct TM key once when a paragraph repeats a sentence", async () => {
    const tm = makeTMService();
    // "Obrigadu." twice — same normalized key. Concurrent upserts would both
    // miss the dedup read and insert; serialized + de-duplicated writes once.
    const bundle = makeBundle(
      "Thank you. Come in. Thank you.",
      "Obrigadu. Entra. Obrigadu."
    );

    const { result } = renderHook(() => useTMIngestion(bundle, tm));

    result.current.handleApproval("seg-1");

    await vi.waitFor(() => expect(tm.upsert).toHaveBeenCalledTimes(2), {
      timeout: 500,
    });
    const sources = (tm.upsert as any).mock.calls.map(
      (c: unknown[]) => (c[0] as { sourceText: string }).sourceText
    );
    expect(sources).toEqual(["Thank you.", "Come in."]);
  });

  it("writes one paragraph entry (no sentenceIndex) when sentence counts differ", () => {
    const tm = makeTMService();
    const bundle = makeBundle("Sent one. Sent two.", "Frazi un sô.");

    const { result } = renderHook(() => useTMIngestion(bundle, tm));

    result.current.handleApproval("seg-1");

    const calls = (tm.upsert as any).mock.calls;
    expect(calls).toHaveLength(1);
    expect(calls[0][0]).toMatchObject({
      sourceText: "Sent one. Sent two.",
      targetText: "Frazi un sô.",
    });
    expect(calls[0][0].sentenceIndex).toBeUndefined();
  });
});
