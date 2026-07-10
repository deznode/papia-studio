"use client";

/**
 * useTMIngestion — writes translation-memory entries when a segment is approved
 * (spec 051, T-15).
 *
 * ENHANCE: the host version imported `TranslationMemoryService` from
 * `@/lib/storage/translation-memory` (a Dexie wrapper) directly. That coupling
 * is cut here — the service is **injected** as `TMServiceLike`. When absent (no
 * host TM), ingestion is a no-op, which is correct for lint-only / TM-less
 * consumers (presence-driven, mirrors the FR-006 adapter posture).
 */

import { useCallback, useEffect, useMemo, useRef } from "react";
import type { DocumentBundle } from "@papia/text-core";
import {
  deriveSegments,
  normalizeTMKey,
  alignSentencePairs,
  LANGUAGE,
} from "@papia/text-core";

/** One TM entry written on approval. Structural — no Dexie types leak in. */
export interface TMUpsertEntry {
  sourceText: string;
  targetText: string;
  sourceNormalized: string;
  confidence: number;
  approved: boolean;
  bundleId: string;
  segmentId: string;
  sentenceIndex?: number;
  sourceLanguage: string;
  targetLanguage: string;
}

/**
 * Injected translation-memory sink. The host wires this to its Dexie-backed
 * `TranslationMemoryService` (or any store); the package never imports it.
 */
export interface TMServiceLike {
  upsert(entry: TMUpsertEntry): Promise<unknown>;
  deleteBySegment(bundleId: string, segmentId: string): Promise<unknown>;
}

/**
 * Why an approval did not produce a TM entry. Surfaced to the host so it can
 * tell the user their approval was NOT remembered (instead of failing silently).
 * - `not-aligned`: source/target paragraph counts differ (the common case).
 * - `segment-not-found`: the approved segment id isn't in the bundle.
 * - `paragraph-missing`: no source/target paragraph at the segment's index.
 */
export type TMIngestionSkipReason =
  | "not-aligned"
  | "segment-not-found"
  | "paragraph-missing";

export interface TMIngestionSkip {
  segmentId: string;
  reason: TMIngestionSkipReason;
}

/**
 * Map a skip to a user-facing message. Lives next to the reason type so the
 * `switch` is exhaustive — adding a `TMIngestionSkipReason` is a compile error
 * here until it has a message, instead of silently collapsing into a generic
 * one at each host. Hosts pass this straight to their toast.
 */
export function tmIngestionSkipMessage(skip: TMIngestionSkip): string {
  switch (skip.reason) {
    case "not-aligned":
      return "Approved, but not saved to translation memory — the source and translation have different paragraph counts.";
    case "segment-not-found":
    case "paragraph-missing":
      return "Approved, but not saved to translation memory.";
  }
}

export interface UseTMIngestionResult {
  /** Call from handleReviewEvent when type === 'approved' */
  handleApproval: (segmentId: string) => void;
  /** Call when unapproving or when reconciler demotes approved→edited */
  handleUnapproval: (segmentId: string) => void;
  /** False when source/target paragraph counts differ */
  isAligned: boolean;
}

/**
 * Hook for TM ingestion on segment approval/unapproval.
 *
 * Event-driven: the controller calls handleApproval/handleUnapproval directly
 * from the review event handler, not via useEffect diffing.
 *
 * Uses a ref for bundle to keep callbacks stable (avoids cascading re-renders
 * through onReviewEvent → useSegments → EditorView).
 *
 * @param bundle  the open document (or null)
 * @param tmService  injected TM sink; when omitted, ingestion is a no-op.
 * @param onSkip  notified when an approval did NOT produce a TM entry (only
 *   when a `tmService` is present — a TM-less host has nothing to skip). The
 *   host wires this to a toast so the user knows their approval wasn't saved.
 */
export function useTMIngestion(
  bundle: DocumentBundle | null,
  tmService?: TMServiceLike,
  onSkip?: (skip: TMIngestionSkip) => void
): UseTMIngestionResult {
  // Ref keeps callbacks stable — bundle changes don't recreate them
  const bundleRef = useRef(bundle);
  useEffect(() => {
    bundleRef.current = bundle;
  });

  // Ref so the injected service is read at call time without re-binding callbacks
  const tmServiceRef = useRef(tmService);
  useEffect(() => {
    tmServiceRef.current = tmService;
  });

  // Ref so the skip callback is read at call time without re-binding callbacks
  const onSkipRef = useRef(onSkip);
  useEffect(() => {
    onSkipRef.current = onSkip;
  });

  // Derive paragraphs once; reused by both isAligned and handleApproval
  const { sourceParas, targetParas } = useMemo(() => {
    if (!bundle) return { sourceParas: [], targetParas: [] };
    return {
      sourceParas: deriveSegments(bundle.source?.text ?? ""),
      targetParas: deriveSegments(bundle.target?.text ?? ""),
    };
  }, [bundle]);

  const isAligned = sourceParas.length === targetParas.length;

  // Ref so handleApproval reads current segments without dependency
  const parasRef = useRef({ sourceParas, targetParas });
  useEffect(() => {
    parasRef.current = { sourceParas, targetParas };
  });

  const handleApproval = useCallback(
    (segmentId: string) => {
      const b = bundleRef.current;
      if (!b) return;
      const tm = tmServiceRef.current;
      if (!tm) return;

      const { sourceParas: sp, targetParas: tp } = parasRef.current;

      const skip = (reason: TMIngestionSkipReason) =>
        onSkipRef.current?.({ segmentId, reason });

      if (sp.length !== tp.length) {
        console.warn(
          `[TM] Skipping ingestion: source has ${sp.length} paragraphs, target has ${tp.length}. Counts must match.`
        );
        skip("not-aligned");
        return;
      }

      const storedSegments = b.target?.segments ?? [];
      const segmentIndex = storedSegments.findIndex((s) => s.id === segmentId);
      if (segmentIndex === -1) {
        console.warn(`[TM] Segment ${segmentId} not found in bundle`);
        skip("segment-not-found");
        return;
      }

      const sourcePara = sp[segmentIndex];
      const targetPara = tp[segmentIndex];
      if (!sourcePara || !targetPara) {
        console.warn(`[TM] Paragraph at index ${segmentIndex} not found`);
        skip("paragraph-missing");
        return;
      }

      const pairs = alignSentencePairs(sourcePara.text, targetPara.text);

      // Serialized, and de-duplicated by TM key. `upsert` dedups on
      // sourceNormalized+bundleId with a non-atomic read-then-write, and the
      // `sourceNormalized` index is not unique — so firing these concurrently
      // lets two sentences that normalize identically ("Thank you." twice)
      // both observe "no existing" and both insert. Sentence grain makes such
      // repeats ordinary where paragraph grain made them rare.
      void (async () => {
        const seen = new Set<string>();
        for (const pair of pairs) {
          const sourceNormalized = normalizeTMKey(pair.source);
          if (seen.has(sourceNormalized)) continue;
          seen.add(sourceNormalized);
          try {
            await tm.upsert({
              sourceText: pair.source,
              targetText: pair.target,
              sourceNormalized,
              confidence: 1.0,
              approved: true,
              bundleId: b.meta.id,
              segmentId,
              sentenceIndex: pair.sentenceIndex,
              sourceLanguage: LANGUAGE.ENGLISH,
              targetLanguage: LANGUAGE.KRIOLU,
            });
          } catch (err) {
            console.error("[TM] Failed to store entry:", err);
          }
        }
      })();
    },
    [] // stable — reads from bundleRef, parasRef, tmServiceRef
  );

  const handleUnapproval = useCallback(
    (segmentId: string) => {
      const b = bundleRef.current;
      if (!b) return;
      const tm = tmServiceRef.current;
      if (!tm) return;

      tm.deleteBySegment(b.meta.id, segmentId).catch((err) => {
        console.error("[TM] Failed to delete entry:", err);
      });
    },
    [] // stable — reads from bundleRef, tmServiceRef
  );

  return { handleApproval, handleUnapproval, isAligned };
}
