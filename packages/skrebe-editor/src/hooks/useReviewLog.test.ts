// @vitest-environment jsdom
import { describe, it, expect } from "vitest";
import { renderHook, act } from "@testing-library/react";
import type { ReviewEvent } from "@papia/text-core";
import { useReviewLog } from "./useReviewLog";

function makeEvent(
  type: ReviewEvent["type"],
  timestamp: string,
  overrides: Partial<ReviewEvent> = {}
): ReviewEvent {
  return {
    id: `evt-${type}-${timestamp}`,
    type,
    timestamp,
    ...overrides,
  };
}

const SAMPLE_EVENTS: ReviewEvent[] = [
  makeEvent("created", "2026-01-01T10:00:00Z"),
  makeEvent("generated", "2026-01-01T10:05:00Z", {
    data: { model: "gemini-2.5-flash" },
  }),
  makeEvent("edited", "2026-01-01T10:10:00Z", { segmentId: "seg-1" }),
  makeEvent("accepted", "2026-01-01T10:15:00Z", {
    data: { ruleId: "ALUPEC_CALQUE" },
  }),
  makeEvent("rejected", "2026-01-01T10:20:00Z", {
    data: { ruleId: "GLOSSARY_TERM" },
  }),
  makeEvent("approved", "2026-01-01T10:25:00Z", { segmentId: "seg-2" }),
  makeEvent("generated", "2026-01-01T10:30:00Z", {
    data: { model: "gemini-2.5-flash" },
  }),
];

describe("useReviewLog", () => {
  describe("filtering", () => {
    it('filter "all" returns all events', () => {
      const { result } = renderHook(() =>
        useReviewLog({ reviewLog: SAMPLE_EVENTS })
      );

      expect(result.current.filter).toBe("all");
      expect(result.current.events).toHaveLength(SAMPLE_EVENTS.length);
    });

    it("filter by specific type returns only matching events", () => {
      const { result } = renderHook(() =>
        useReviewLog({ reviewLog: SAMPLE_EVENTS })
      );

      act(() => {
        result.current.setFilter("generated");
      });

      expect(result.current.filter).toBe("generated");
      expect(result.current.events).toHaveLength(2);
      expect(result.current.events.every((e) => e.type === "generated")).toBe(
        true
      );
    });

    it("filter by type with no matches returns empty array", () => {
      const events = [makeEvent("created", "2026-01-01T10:00:00Z")];
      const { result } = renderHook(() => useReviewLog({ reviewLog: events }));

      act(() => {
        result.current.setFilter("approved");
      });

      expect(result.current.events).toHaveLength(0);
    });

    it("filter can be changed back to all", () => {
      const { result } = renderHook(() =>
        useReviewLog({ reviewLog: SAMPLE_EVENTS })
      );

      act(() => {
        result.current.setFilter("edited");
      });
      expect(result.current.events).toHaveLength(1);

      act(() => {
        result.current.setFilter("all");
      });
      expect(result.current.events).toHaveLength(SAMPLE_EVENTS.length);
    });
  });

  describe("sorting", () => {
    it("events are sorted newest-first", () => {
      const { result } = renderHook(() =>
        useReviewLog({ reviewLog: SAMPLE_EVENTS })
      );

      const timestamps = result.current.events.map((e) => e.timestamp);
      for (let i = 0; i < timestamps.length - 1; i++) {
        expect(new Date(timestamps[i]!).getTime()).toBeGreaterThanOrEqual(
          new Date(timestamps[i + 1]!).getTime()
        );
      }
    });

    it("filtered events are also sorted newest-first", () => {
      const { result } = renderHook(() =>
        useReviewLog({ reviewLog: SAMPLE_EVENTS })
      );

      act(() => {
        result.current.setFilter("generated");
      });

      const timestamps = result.current.events.map((e) => e.timestamp);
      expect(new Date(timestamps[0]!).getTime()).toBeGreaterThan(
        new Date(timestamps[1]!).getTime()
      );
    });
  });

  describe("stats", () => {
    it("stats.total matches event count", () => {
      const { result } = renderHook(() =>
        useReviewLog({ reviewLog: SAMPLE_EVENTS })
      );

      expect(result.current.stats.total).toBe(SAMPLE_EVENTS.length);
    });

    it("stats.byType counts each event type correctly", () => {
      const { result } = renderHook(() =>
        useReviewLog({ reviewLog: SAMPLE_EVENTS })
      );

      expect(result.current.stats.byType.created).toBe(1);
      expect(result.current.stats.byType.generated).toBe(2);
      expect(result.current.stats.byType.edited).toBe(1);
      expect(result.current.stats.byType.accepted).toBe(1);
      expect(result.current.stats.byType.rejected).toBe(1);
      expect(result.current.stats.byType.approved).toBe(1);
    });

    it("stats are computed from full list, not filtered", () => {
      const { result } = renderHook(() =>
        useReviewLog({ reviewLog: SAMPLE_EVENTS })
      );

      act(() => {
        result.current.setFilter("generated");
      });

      // Stats should still reflect the full event list
      expect(result.current.stats.total).toBe(SAMPLE_EVENTS.length);
      expect(result.current.stats.byType.created).toBe(1);
    });

    it("empty event list produces zero stats", () => {
      const { result } = renderHook(() => useReviewLog({ reviewLog: [] }));

      expect(result.current.stats.total).toBe(0);
      expect(result.current.stats.byType.created).toBe(0);
      expect(result.current.stats.byType.generated).toBe(0);
      expect(result.current.stats.byType.edited).toBe(0);
      expect(result.current.stats.byType.accepted).toBe(0);
      expect(result.current.stats.byType.rejected).toBe(0);
      expect(result.current.stats.byType.approved).toBe(0);
    });
  });
});
