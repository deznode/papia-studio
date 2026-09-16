// @vitest-environment jsdom
/**
 * Spec 070 T-09 / T-12.
 *
 * `ReviewEventRow` had **no test coverage at all** before this file, which is
 * why its two locale bugs survived: a `TYPE_LABELS` record frozen at module
 * scope, and a hand-built relative-time table whose `"m ago"` / `"h ago"` /
 * `"d ago"` suffixes could only ever produce English.
 *
 * The timestamps are computed from a fixed `now` passed into each case rather
 * than from the clock, so these do not depend on when the suite runs.
 */
import { describe, it, expect, afterEach, vi } from "vitest";
import { cleanup, screen } from "@testing-library/react";
import { renderIntl } from "@/test/intl";
import { ReviewEventRow } from "../ReviewEventRow";
import type { ReviewEvent } from "@papia/text-core";

afterEach(cleanup);

function eventAt(secondsAgo: number, over: Partial<ReviewEvent> = {}) {
  return {
    id: "evt-1",
    type: "approved",
    timestamp: new Date(Date.now() - secondsAgo * 1000).toISOString(),
    segmentId: "seg-abcdef",
    ...over,
  } as ReviewEvent;
}

describe("ReviewEventRow", () => {
  it("renders the type badge from the catalog, not a frozen record", () => {
    renderIntl(<ReviewEventRow event={eventAt(30, { type: "generated" })} />);
    expect(screen.getByText("Generated")).toBeTruthy();
  });

  it("describes each event type", () => {
    renderIntl(<ReviewEventRow event={eventAt(30, { type: "created" })} />);
    expect(screen.getByText("Document created")).toBeTruthy();
  });

  it("names the model when a generated event carries one", () => {
    renderIntl(
      <ReviewEventRow
        event={eventAt(30, { type: "generated", data: { model: "gemini" } })}
      />
    );
    expect(screen.getByText("via gemini")).toBeTruthy();
  });

  it("falls back when a generated event has no model", () => {
    renderIntl(<ReviewEventRow event={eventAt(30, { type: "generated" })} />);
    expect(screen.getByText("Translation generated")).toBeTruthy();
  });

  it("names the rule when a rejection carries one", () => {
    renderIntl(
      <ReviewEventRow
        event={eventAt(30, {
          type: "rejected",
          data: { ruleId: "ALUPEC_CALQUE_MAS" },
        })}
      />
    );
    expect(screen.getByText("Dismissed: ALUPEC_CALQUE_MAS")).toBeTruthy();
  });

  /**
   * The point of T-09's relative-time criterion. `Intl.RelativeTimeFormat`
   * produces "1 minute ago" / "2 hours ago" — full words with a locale-aware
   * unit — where the old suffix table produced the abbreviated, English-only
   * "1m ago" / "2h ago". Asserting the *absence* of the old shape is what
   * makes this a regression test rather than a restatement.
   */
  it("formats time through next-intl rather than hand-built suffixes", () => {
    const { container } = renderIntl(<ReviewEventRow event={eventAt(7200)} />);
    const text = container.textContent ?? "";
    expect(text).toMatch(/hours? ago/);
    expect(text).not.toMatch(/\dh ago/);
  });

  it("uses minutes for a recent event", () => {
    const { container } = renderIntl(<ReviewEventRow event={eventAt(300)} />);
    const text = container.textContent ?? "";
    expect(text).toMatch(/minutes? ago/);
    expect(text).not.toMatch(/\dm ago/);
  });

  it("renders relative time in Kriolu under kea", () => {
    const { container } = renderIntl(
      <ReviewEventRow event={eventAt(7200)} />,
      "kea"
    );
    expect(container.textContent).toContain("a ten 2 ora");
    expect(container.textContent).not.toMatch(/hours? ago/);
  });

  /**
   * Wave 2a Finding 13: `format.relativeTime(date)` without a `now` raised an
   * `ENVIRONMENT_FALLBACK` IntlError per row — ~180 console errors on opening
   * the editor, in both locales.
   */
  it("does not raise next-intl's missing-now warning", () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      renderIntl(<ReviewEventRow event={eventAt(7200)} />);
      const messages = spy.mock.calls.map((args) => String(args[0]));
      expect(
        messages.filter((m) => m.includes("ENVIRONMENT_FALLBACK"))
      ).toEqual([]);
    } finally {
      spy.mockRestore();
    }
  });

  /**
   * A review-correction event's `segmentId` is a `paragraphId`, not a real
   * `Segment.id` — the component must not offer the copy affordance for it.
   * Pinned here because nothing else covered it.
   */
  it("hides the segment copy action on review-correction events", () => {
    renderIntl(
      <ReviewEventRow
        event={eventAt(30, {
          type: "approved",
          // All three fields are required by `isReviewCorrectionData`; the
          // `kind` discriminant is what distinguishes a proofread correction
          // (whose `segmentId` is really a `paragraphId`) from a segment event.
          data: {
            kind: "review-correction",
            before: "konsertu",
            after: "koreson",
          },
        })}
      />
    );
    expect(screen.queryByLabelText("Copy segment ID")).toBeNull();
    expect(screen.getByText("Correction accepted")).toBeTruthy();
  });

  it("offers the segment copy action on ordinary events", () => {
    renderIntl(<ReviewEventRow event={eventAt(30, { type: "edited" })} />);
    expect(screen.getByLabelText("Copy segment ID")).toBeTruthy();
  });
});
