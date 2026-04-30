"use client";

import { useCallback, useEffect, useMemo, useRef } from "react";
import type { DocumentBundle } from "@papia/text-core";
import { deriveSegments, normalizeTMKey, LANGUAGE } from "@papia/text-core";
import { TranslationMemoryService } from "@/lib/storage/translation-memory";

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
 * Event-driven: the editor page calls handleApproval/handleUnapproval
 * directly from the review event handler, not via useEffect diffing.
 *
 * Uses a ref for bundle to keep callbacks stable (avoids cascading
 * re-renders through handleReviewEvent → useSegments → EditorView).
 */
export function useTMIngestion(
  bundle: DocumentBundle | null
): UseTMIngestionResult {
  // Ref keeps callbacks stable — bundle changes don't recreate them
  const bundleRef = useRef(bundle);
  useEffect(() => {
    bundleRef.current = bundle;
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

      const { sourceParas: sp, targetParas: tp } = parasRef.current;

      if (sp.length !== tp.length) {
        console.warn(
          `[TM] Skipping ingestion: source has ${sp.length} paragraphs, target has ${tp.length}. Counts must match.`
        );
        return;
      }

      const storedSegments = b.target?.segments ?? [];
      const segmentIndex = storedSegments.findIndex((s) => s.id === segmentId);
      if (segmentIndex === -1) {
        console.warn(`[TM] Segment ${segmentId} not found in bundle`);
        return;
      }

      const sourcePara = sp[segmentIndex];
      const targetPara = tp[segmentIndex];
      if (!sourcePara || !targetPara) {
        console.warn(`[TM] Paragraph at index ${segmentIndex} not found`);
        return;
      }

      TranslationMemoryService.upsert({
        sourceText: sourcePara.text,
        targetText: targetPara.text,
        sourceNormalized: normalizeTMKey(sourcePara.text),
        confidence: 1.0,
        approved: true,
        bundleId: b.meta.id,
        segmentId,
        sourceLanguage: LANGUAGE.ENGLISH,
        targetLanguage: LANGUAGE.KRIOLU,
      }).catch((err) => {
        console.error("[TM] Failed to store entry:", err);
      });
    },
    [] // stable — reads from bundleRef and parasRef
  );

  const handleUnapproval = useCallback(
    (segmentId: string) => {
      const b = bundleRef.current;
      if (!b) return;

      TranslationMemoryService.deleteBySegment(b.meta.id, segmentId).catch(
        (err) => {
          console.error("[TM] Failed to delete entry:", err);
        }
      );
    },
    [] // stable — reads from bundleRef
  );

  return { handleApproval, handleUnapproval, isAligned };
}
