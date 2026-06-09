"use client";

/**
 * useSegments — derives paragraph segments + approval state from the bundle
 * (spec 051, T-15). Relocated verbatim from skrebe-web; already decoupled
 * (`@papia/text-core` only). Mutations flow through the injected
 * `onBundleChange` updater, so it is controlled-mode correct as-is.
 */

import { useRef, useMemo, useCallback, useEffect } from "react";
import type { DocumentBundle, Segment, ReviewEvent } from "@papia/text-core";
import { deriveSegments, reconcileSegments } from "@papia/text-core";

/** Segment with paragraph position data for editor decorations */
export interface SegmentWithPosition extends Segment {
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
  /** Segments with paragraph position data */
  segments: SegmentWithPosition[];
  /** Approve a segment by ID */
  approveSegment: (id: string) => void;
  /** Unapprove a segment by ID (sets to edited) */
  unapproveSegment: (id: string) => void;
  /** Count of approved segments */
  approvedCount: number;
  /** Total segment count */
  totalCount: number;
  /** Find the segment at a given character position */
  getSegmentAtPosition: (pos: number) => SegmentWithPosition | null;
}

export function useSegments({
  bundle,
  onBundleChange,
  onReviewEvent,
  debounceMs = 500,
}: UseSegmentsOptions): UseSegmentsResult {
  const debounceTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const prevTextRef = useRef<string | null>(null);

  // Derive segments with position data from stored segments + current text
  const segments = useMemo<SegmentWithPosition[]>(() => {
    if (!bundle) return [];

    const text = bundle.target?.text ?? "";
    const stored = bundle.target?.segments ?? [];
    const paragraphs = deriveSegments(text);

    // Match paragraphs to stored segments
    const { segments: reconciledSegments } = reconcileSegments(
      paragraphs,
      stored
    );

    // Merge position data
    return reconciledSegments.map((seg, i) => {
      const para = paragraphs[i];
      return {
        ...seg,
        paragraphIndex: para?.index ?? i,
        start: para?.start ?? 0,
        end: para?.end ?? 0,
      };
    });
  }, [bundle]);

  // Keep a ref to onReviewEvent to avoid stale closures in the debounce timer
  const onReviewEventRef = useRef(onReviewEvent);
  useEffect(() => {
    onReviewEventRef.current = onReviewEvent;
  }, [onReviewEvent]);

  // Debounced reconciliation: watch text changes and persist segments to bundle
  const targetText = bundle?.target?.text;
  useEffect(() => {
    if (targetText === undefined) return;

    // Skip on first render
    if (prevTextRef.current === null) {
      prevTextRef.current = targetText;
      return;
    }

    if (targetText === prevTextRef.current) return;
    prevTextRef.current = targetText;

    if (debounceTimer.current) {
      clearTimeout(debounceTimer.current);
    }

    debounceTimer.current = setTimeout(() => {
      // Use functional updater to get fresh bundle state
      onBundleChange((prev) => {
        const prevTarget = prev.target;
        if (!prevTarget) return prev;

        const paragraphs = deriveSegments(prevTarget.text);
        const stored = prevTarget.segments ?? [];
        const { segments: newSegments, transitions } = reconcileSegments(
          paragraphs,
          stored
        );

        // Emit review events for status transitions
        for (const t of transitions) {
          onReviewEventRef.current({
            type: "edited",
            segmentId: t.segmentId,
            data: { from: t.from, to: t.to },
          });
        }

        return { ...prev, target: { ...prevTarget, segments: newSegments } };
      });
    }, debounceMs);

    return () => {
      if (debounceTimer.current) {
        clearTimeout(debounceTimer.current);
      }
    };
  }, [targetText, debounceMs, onBundleChange]);

  const approveSegment = useCallback(
    (id: string) => {
      onBundleChange((prev) => {
        const prevTarget = prev.target;
        if (!prevTarget) return prev;
        const stored = prevTarget.segments ?? [];
        const newSegments = stored.map((s) =>
          s.id === id ? { ...s, status: "approved" as const } : s
        );
        return { ...prev, target: { ...prevTarget, segments: newSegments } };
      });

      onReviewEvent({
        type: "approved",
        segmentId: id,
      });
    },
    [onBundleChange, onReviewEvent]
  );

  const unapproveSegment = useCallback(
    (id: string) => {
      onBundleChange((prev) => {
        const prevTarget = prev.target;
        if (!prevTarget) return prev;
        const stored = prevTarget.segments ?? [];
        const newSegments = stored.map((s) =>
          s.id === id ? { ...s, status: "edited" as const } : s
        );
        return { ...prev, target: { ...prevTarget, segments: newSegments } };
      });
    },
    [onBundleChange]
  );

  const approvedCount = useMemo(
    () => segments.filter((s) => s.status === "approved").length,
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
