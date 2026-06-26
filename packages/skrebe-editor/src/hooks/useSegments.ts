"use client";

/**
 * useSegments — derives paragraph review state from the bundle (spec 051 T-15;
 * spec 058 T-09 full retirement of the `Segment.status` review axis).
 *
 * The durable review status now lives in `bundle.review.units[paragraphId]`
 * (`paragraphId = hash:offset`), shared by both modes. `Segment` is still
 * reconciled by text for a stable `id` — but only because the bilingual TM
 * auto-write keys its entries by `Segment.id` (`useTMIngestion`); the status
 * axis no longer reads `Segment.status`.
 *
 * Because `paragraphId` is a SHA-1 hash, the segment list is derived
 * asynchronously into state (one microtask behind the text), mirroring the
 * proofread overlay's async paragraph identity. Mutations flow through the
 * injected `onBundleChange`, so it stays controlled-mode correct.
 */

import { useRef, useMemo, useCallback, useEffect, useState } from "react";
import type {
  DocumentBundle,
  ReviewEvent,
  ReviewRecord,
  ReviewStatus,
  ReviewUnitState,
} from "@papia/text-core";
import {
  deriveSegments,
  deriveReviewUnits,
  reconcileReview,
  reconcileSegments,
  paragraphHash,
  paragraphId as buildParagraphId,
} from "@papia/text-core";

/** Paragraph under review, with position data + identities for decorations. */
export interface SegmentWithPosition {
  /** Stable segment id (TM dedup/delete key — `useTMIngestion`). */
  id: string;
  /** Content-hash review identity (`hash:offset`) — `review.units` key. */
  paragraphId: string;
  /** Paragraph text. */
  text: string;
  /** Durable review status, sourced from `review.units` (spec 058). */
  status: ReviewStatus;
  paragraphIndex: number;
  start: number;
  end: number;
}

export interface UseSegmentsOptions {
  bundle: DocumentBundle | null;
  onBundleChange: (updater: (prev: DocumentBundle) => DocumentBundle) => void;
  onReviewEvent: (event: Omit<ReviewEvent, "id" | "timestamp">) => void;
  debounceMs?: number;
}

export interface UseSegmentsResult {
  /** Segments with paragraph position + review status. */
  segments: SegmentWithPosition[];
  /** Mark a paragraph `reviewed` by segment id. */
  approveSegment: (id: string) => void;
  /** Demote a paragraph `reviewed` → `edited` by segment id. */
  unapproveSegment: (id: string) => void;
  /** Count of `reviewed` segments. */
  approvedCount: number;
  /** Total segment count. */
  totalCount: number;
  /** Find the segment at a given character position. */
  getSegmentAtPosition: (pos: number) => SegmentWithPosition | null;
}

/**
 * Reconstruct the prior `reconcileReview` input from a persisted `review.units`
 * map. Document order (hence the `index` the positional-downgrade pass needs)
 * is recovered from the `:offset` suffix of each `paragraphId`. Keys that are
 * not in `hash:offset` shape (e.g. legacy segment-id keys seeded by the v0.3→
 * v0.4 migration) sort to the end and won't content-match — they're bridged
 * separately in the live derivation below, then superseded on first persist.
 */
function reviewUnitsToPrior(units: ReviewRecord["units"]): ReviewUnitState[] {
  return Object.entries(units)
    .map(([pid, u]) => {
      const colon = pid.lastIndexOf(":");
      const offset = colon === -1 ? Number.NaN : Number(pid.slice(colon + 1));
      return {
        paragraphId: pid,
        status: u.status,
        ignored: u.ignored,
        offset: Number.isFinite(offset) ? offset : Number.MAX_SAFE_INTEGER,
      };
    })
    .sort((a, b) => a.offset - b.offset)
    .map((u, index) => ({
      paragraphId: u.paragraphId,
      index,
      status: u.status,
      ignored: u.ignored,
    }));
}

/** Rebuild a `ReviewRecord` with new `units`, preserving the other fields. */
function withUnits(
  prevReview: ReviewRecord | undefined,
  units: ReviewRecord["units"]
): ReviewRecord {
  const next: ReviewRecord = {
    units,
    pendingProposals: prevReview?.pendingProposals ?? [],
  };
  if (prevReview?.lastRunAt) next.lastRunAt = prevReview.lastRunAt;
  return next;
}

export function useSegments({
  bundle,
  onBundleChange,
  onReviewEvent,
  debounceMs = 500,
}: UseSegmentsOptions): UseSegmentsResult {
  const debounceTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const prevTextRef = useRef<string | null>(null);

  const [segments, setSegments] = useState<SegmentWithPosition[]>([]);

  const targetText = bundle?.target?.text;
  const storedSegments = bundle?.target?.segments;
  const reviewUnits = bundle?.review?.units;

  // Derive segments (positions + stable id + `review.units` status) async.
  // `reconcileSegments` gives the stable `Segment.id` the TM path keys on; the
  // status comes from `review.units[paragraphId]`, falling back to the migrated
  // `review.units[segmentId]` key for v0.3→v0.4-upgraded bundles (bridged here,
  // superseded by the paragraphId key on the next persist).
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const text = targetText ?? "";
      const paragraphs = deriveSegments(text);
      if (paragraphs.length === 0) {
        if (!cancelled) setSegments([]);
        return;
      }
      const { segments: recon } = reconcileSegments(
        paragraphs,
        storedSegments ?? []
      );
      const units = reviewUnits ?? {};
      const out = await Promise.all(
        paragraphs.map(async (para, i) => {
          const hash = await paragraphHash(para.text);
          const pid = buildParagraphId({ hash, startOffset: para.start });
          const segId = recon[i]?.id ?? pid;
          const unit = units[pid] ?? units[segId];
          return {
            id: segId,
            paragraphId: pid,
            text: para.text,
            status: (unit?.status ?? "draft") as ReviewStatus,
            paragraphIndex: para.index,
            start: para.start,
            end: para.end,
          } satisfies SegmentWithPosition;
        })
      );
      if (!cancelled) setSegments(out);
    })();
    return () => {
      cancelled = true;
    };
  }, [targetText, storedSegments, reviewUnits]);

  // Stable snapshot for the (stable) approve/unapprove callbacks.
  const segmentsRef = useRef(segments);
  useEffect(() => {
    segmentsRef.current = segments;
  }, [segments]);

  // Keep a ref to onReviewEvent to avoid stale closures in the debounce timer.
  const onReviewEventRef = useRef(onReviewEvent);
  useEffect(() => {
    onReviewEventRef.current = onReviewEvent;
  }, [onReviewEvent]);

  // Debounced reconciliation: on text change, (a) refresh the stable segment
  // ids for the TM path, and (b) downgrade `reviewed` → `edited` for edited
  // paragraphs via `reconcileReview`, persisting the new `review.units` and
  // emitting `edited` review events (which fire the TM unapproval).
  useEffect(() => {
    if (targetText === undefined) return;

    if (prevTextRef.current === null) {
      prevTextRef.current = targetText;
      return;
    }
    if (targetText === prevTextRef.current) return;
    prevTextRef.current = targetText;

    if (debounceTimer.current) clearTimeout(debounceTimer.current);

    debounceTimer.current = setTimeout(() => {
      void (async () => {
        const current = await deriveReviewUnits(targetText);
        onBundleChange((prev) => {
          const prevTarget = prev.target;
          if (!prevTarget) return prev;

          // (a) Stable ids for TM keying (status is not read off these).
          const paragraphs = deriveSegments(prevTarget.text);
          const { segments: newSegments } = reconcileSegments(
            paragraphs,
            prevTarget.segments ?? []
          );

          // (b) Review-status reconciliation onto `review.units`.
          const prevReview = prev.review;
          const prior = reviewUnitsToPrior(prevReview?.units ?? {});
          const { units, transitions } = reconcileReview(current, prior);

          for (const t of transitions) {
            onReviewEventRef.current({
              type: "edited",
              segmentId: t.paragraphId,
              data: { from: t.from, to: t.to, paragraphId: t.paragraphId },
            });
          }

          return {
            ...prev,
            target: { ...prevTarget, segments: newSegments },
            review: withUnits(prevReview, units),
          };
        });
      })();
    }, debounceMs);

    return () => {
      if (debounceTimer.current) clearTimeout(debounceTimer.current);
    };
  }, [targetText, debounceMs, onBundleChange]);

  /** Look up a segment's paragraphId by its stable id (current snapshot). */
  const paragraphIdFor = (id: string): string | null =>
    segmentsRef.current.find((s) => s.id === id)?.paragraphId ?? null;

  const setUnitStatus = useCallback(
    (paragraphId: string, status: ReviewStatus) => {
      onBundleChange((prev) => {
        const prevReview = prev.review;
        const units: ReviewRecord["units"] = { ...(prevReview?.units ?? {}) };
        const existing = units[paragraphId];
        units[paragraphId] = existing ? { ...existing, status } : { status };
        return { ...prev, review: withUnits(prevReview, units) };
      });
    },
    [onBundleChange]
  );

  const approveSegment = useCallback(
    (id: string) => {
      const pid = paragraphIdFor(id);
      if (pid) setUnitStatus(pid, "reviewed");
      // TM auto-write keys on the stable segment id (unchanged path).
      onReviewEvent({ type: "approved", segmentId: id });
    },
    [setUnitStatus, onReviewEvent]
  );

  const unapproveSegment = useCallback(
    (id: string) => {
      const pid = paragraphIdFor(id);
      if (pid) setUnitStatus(pid, "edited");
    },
    [setUnitStatus]
  );

  const approvedCount = useMemo(
    () => segments.filter((s) => s.status === "reviewed").length,
    [segments]
  );

  const totalCount = segments.length;

  const getSegmentAtPosition = useCallback(
    (pos: number): SegmentWithPosition | null => {
      return segments.find((s) => pos >= s.start && pos < s.end) ?? null;
    },
    [segments]
  );

  return {
    segments,
    approveSegment,
    unapproveSegment,
    approvedCount,
    totalCount,
    getSegmentAtPosition,
  };
}
