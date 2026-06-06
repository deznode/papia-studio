/**
 * Internal app types co-moved with the editor surface (spec 051, W2).
 *
 * These were originally defined inside skrebe-web hooks/types. The panels need
 * them now (W2/T-10); the hooks that produce them are injected in W3 (T-15) and
 * will import these definitions from here rather than re-declaring them, so the
 * type has a single home across the move.
 *
 * NOT the public API — `src/types.ts` owns `SkrebeEditorProps` & friends. The
 * public `variant` prop is `DialectPreference` (text-core); the editor surface
 * internally uses the capitalized host `Variant` until the controller (W3)
 * reconciles the two.
 */

import type { ReviewEventType } from "@papia/text-core";

/** Host dialect label used by the editor surface (≠ text-core `DialectPreference`). */
export type Variant = "Sotavento" | "Barlavento";

/** Review-log filter selection (co-moved from `useReviewLog`). */
export type FilterValue = "all" | ReviewEventType;

/** Aggregate review-log counts (co-moved from `useReviewLog`). */
export interface ReviewLogStats {
  total: number;
  byType: Record<ReviewEventType, number>;
}

/**
 * One diff hunk, `[type, text]` where type is -1 (delete) / 0 (equal) /
 * 1 (insert). Co-moved from `useVersionHistory`; matches `fast-diff`'s tuple.
 */
export type DiffSegment = [type: -1 | 0 | 1, text: string];
