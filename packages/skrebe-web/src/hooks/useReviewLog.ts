"use client";

import { useState, useMemo } from "react";
import type { ReviewEvent, ReviewEventType } from "@papia/text-core";

export type FilterValue = "all" | ReviewEventType;

interface UseReviewLogOptions {
  reviewLog: ReviewEvent[];
}

export interface ReviewLogStats {
  total: number;
  byType: Record<ReviewEventType, number>;
}

interface UseReviewLogResult {
  /** Filtered events sorted newest-first */
  events: ReviewEvent[];
  /** Current filter value */
  filter: FilterValue;
  /** Update filter */
  setFilter: (value: FilterValue) => void;
  /** Stats computed from the full (unfiltered) event list */
  stats: ReviewLogStats;
}

const EVENT_TYPES: ReviewEventType[] = [
  "created",
  "generated",
  "edited",
  "accepted",
  "rejected",
  "approved",
];

export function useReviewLog({
  reviewLog,
}: UseReviewLogOptions): UseReviewLogResult {
  const [filter, setFilter] = useState<FilterValue>("all");

  // Stats from full event list (not filtered)
  const stats = useMemo<ReviewLogStats>(() => {
    const byType = Object.fromEntries(EVENT_TYPES.map((t) => [t, 0])) as Record<
      ReviewEventType,
      number
    >;

    for (const event of reviewLog) {
      byType[event.type] = (byType[event.type] ?? 0) + 1;
    }

    return { total: reviewLog.length, byType };
  }, [reviewLog]);

  // Filtered + sorted events (newest first)
  const events = useMemo(() => {
    const filtered =
      filter === "all" ? reviewLog : reviewLog.filter((e) => e.type === filter);

    return [...filtered].sort(
      (a, b) =>
        new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
    );
  }, [reviewLog, filter]);

  return { events, filter, setFilter, stats };
}
