'use client';

import { useCallback, useMemo, useRef } from 'react';
import type { DocumentBundle } from '@papia/text-core';
import { deriveSegments, normalizeText, LANGUAGE } from '@papia/text-core';
import { TranslationMemoryService } from '@/lib/storage/translation-memory';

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
  bundleRef.current = bundle;

  const isAligned = useMemo(() => {
    if (!bundle) return true;
    const sourceParas = deriveSegments(bundle.source.text);
    const targetParas = deriveSegments(bundle.target.text);
    return sourceParas.length === targetParas.length;
  }, [bundle?.source.text, bundle?.target.text]);

  const handleApproval = useCallback(
    (segmentId: string) => {
      const b = bundleRef.current;
      if (!b) return;

      const sourceParas = deriveSegments(b.source.text);
      const targetParas = deriveSegments(b.target.text);

      // Guard: paragraph counts must match
      if (sourceParas.length !== targetParas.length) {
        console.warn(
          `[TM] Skipping ingestion: source has ${sourceParas.length} paragraphs, target has ${targetParas.length}. Counts must match.`
        );
        return;
      }

      // Find the segment's index in stored segments
      const storedSegments = b.target.segments ?? [];
      const segmentIndex = storedSegments.findIndex(
        (s) => s.id === segmentId
      );
      if (segmentIndex === -1) {
        console.warn(`[TM] Segment ${segmentId} not found in bundle`);
        return;
      }

      // Use positional alignment: segment index → paragraph index
      const sourcePara = sourceParas[segmentIndex];
      const targetPara = targetParas[segmentIndex];
      if (!sourcePara || !targetPara) {
        console.warn(
          `[TM] Paragraph at index ${segmentIndex} not found`
        );
        return;
      }

      // Normalize and store
      TranslationMemoryService.upsert({
        sourceText: sourcePara.text,
        targetText: targetPara.text,
        sourceNormalized: normalizeText(sourcePara.text),
        confidence: 1.0,
        approved: true,
        bundleId: b.meta.id,
        segmentId,
        sourceLanguage: LANGUAGE.ENGLISH,
        targetLanguage: LANGUAGE.KRIOLU,
      }).catch((err) => {
        console.error('[TM] Failed to store entry:', err);
      });
    },
    [] // stable — reads from bundleRef
  );

  const handleUnapproval = useCallback(
    (segmentId: string) => {
      const b = bundleRef.current;
      if (!b) return;

      TranslationMemoryService.deleteBySegment(
        b.meta.id,
        segmentId
      ).catch((err) => {
        console.error('[TM] Failed to delete entry:', err);
      });
    },
    [] // stable — reads from bundleRef
  );

  return { handleApproval, handleUnapproval, isAligned };
}
