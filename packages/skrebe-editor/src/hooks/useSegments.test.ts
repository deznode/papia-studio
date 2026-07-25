// @vitest-environment jsdom
/**
 * useSegments — spec 058 T-09 review-axis retirement onto `review.units`.
 * Verifies status is sourced from `review.units[paragraphId]`, approval writes
 * it (keeping `Segment.id` for the TM path), and the v0.3→v0.4 migration's
 * segment-id-keyed units bridge to the content-hash paragraphId.
 */
import { describe, it, expect } from "vitest";
import { renderHook, act, waitFor } from "@testing-library/react";
import {
  paragraphHash,
  paragraphId as buildParagraphId,
  type DocumentBundle,
  type ReviewRecord,
} from "@papia/text-core";

import { useSegments } from "./useSegments";

const ISO = "2026-01-01T00:00:00.000Z";

function makeBundle(over: Partial<DocumentBundle> = {}): DocumentBundle {
  return {
    version: "0.4",
    meta: { id: "b1", title: "Doc", createdAt: ISO, updatedAt: ISO },
    target: { text: "Hello world" },
    reviewLog: [],
    versions: [],
    glossary: [],
    ...over,
  } as DocumentBundle;
}

async function pidOf(text: string, startOffset = 0): Promise<string> {
  return buildParagraphId({ hash: await paragraphHash(text), startOffset });
}

const noop = () => {};

describe("useSegments — review.units status axis (spec 058 T-09)", () => {
  it("derives `reviewed` status from review.units[paragraphId]", async () => {
    const text = "Hello world";
    const pid = await pidOf(text);
    const bundle = makeBundle({
      target: { text },
      review: {
        units: { [pid]: { status: "reviewed" } },
        pendingProposals: [],
      },
    });

    const { result } = renderHook(() =>
      useSegments({ bundle, onBundleChange: noop, onReviewEvent: noop })
    );

    await waitFor(() => expect(result.current.segments.length).toBe(1), {
      timeout: 1000,
    });
    expect(result.current.segments[0]!.status).toBe("reviewed");
    expect(result.current.segments[0]!.paragraphId).toBe(pid);
    expect(result.current.approvedCount).toBe(1);
  });

  it("approveSegment writes review.units[paragraphId]=reviewed (id kept for TM)", async () => {
    const text = "Hello world";
    const pid = await pidOf(text);
    let current = makeBundle({
      target: { text, segments: [{ id: "seg1", text, status: "draft" }] },
      review: { units: {}, pendingProposals: [] },
    });
    const onBundleChange = (u: (p: DocumentBundle) => DocumentBundle) => {
      current = u(current);
    };
    const approvedEvents: string[] = [];

    const { result, rerender } = renderHook(
      (b: DocumentBundle) =>
        useSegments({
          bundle: b,
          onBundleChange,
          onReviewEvent: (e) => {
            if (e.type === "approved" && e.segmentId)
              approvedEvents.push(e.segmentId);
          },
        }),
      { initialProps: current }
    );

    await waitFor(() => expect(result.current.segments.length).toBe(1), {
      timeout: 1000,
    });
    const segId = result.current.segments[0]!.id;
    act(() => result.current.approveSegment(segId));

    expect((current.review as ReviewRecord).units[pid]?.status).toBe(
      "reviewed"
    );
    // TM path still keys off the stable Segment.id.
    expect(approvedEvents).toEqual([segId]);

    rerender(current);
    await waitFor(
      () => expect(result.current.segments[0]!.status).toBe("reviewed"),
      { timeout: 1000 }
    );

    act(() => result.current.unapproveSegment(segId));
    expect((current.review as ReviewRecord).units[pid]?.status).toBe("edited");
  });

  it("bridges a migrated segment-id-keyed review unit to the paragraphId", async () => {
    // v0.3→v0.4 migration keys review.units by the legacy Segment.id; the
    // runtime should still surface that status under the content-hash key.
    const text = "Hello world";
    const bundle = makeBundle({
      target: { text, segments: [{ id: "seg1", text, status: "draft" }] },
      review: { units: { seg1: { status: "reviewed" } }, pendingProposals: [] },
    });

    const { result } = renderHook(() =>
      useSegments({ bundle, onBundleChange: noop, onReviewEvent: noop })
    );

    await waitFor(() => expect(result.current.segments.length).toBe(1), {
      timeout: 1000,
    });
    expect(result.current.segments[0]!.status).toBe("reviewed");
  });
});
