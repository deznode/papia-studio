"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type {
  Annotation,
  SuggestionCandidate,
  SuggestionSource,
} from "@papia/text-core";
import type { GlossaryContext, UserWordContext } from "@/lib/prompts";
import type { AIProvider } from "@/lib/ai-providers";
import { fetchAISuggestions } from "@/services/suggestService";
import { setQuota } from "@/lib/quota-store";
import { suggestionBridge } from "@/lib/editor/lint-decorations";
import type { Variant } from "@/types";

interface UseSuggestionsOptions {
  annotations: Annotation[];
  sourceText: string;
  targetText: string;
  variant: Variant;
  provider?: AIProvider;
  modelId?: string;
  glossary?: GlossaryContext[];
  userWords?: UserWordContext[];
}

interface UseSuggestionsResult {
  getCandidates: (annotationId: string) => SuggestionCandidate[];
  requestAISuggestions: (annotationId: string) => Promise<void>;
  isLoading: (annotationId: string) => boolean;
  hasFetchedAI: (annotationId: string) => boolean;
}

/**
 * Source priority for deduplication: higher wins when text matches.
 */
const SOURCE_PRIORITY: Record<SuggestionSource, number> = {
  tm: 4,
  alupec: 3,
  glossary: 2,
  ai: 1,
};

/**
 * Extract static candidates from an annotation's data fields.
 *
 * - `data.expected` maps to a source based on annotation type (alupec or glossary)
 * - `data.candidates` maps plain strings to the annotation's source type
 */
export function extractStaticCandidates(
  annotation: Annotation
): SuggestionCandidate[] {
  const candidates: SuggestionCandidate[] = [];
  const source: SuggestionSource =
    annotation.type === "glossary" ? "glossary" : "alupec";

  if (annotation.data?.expected) {
    candidates.push({ text: annotation.data.expected, source });
  }

  if (annotation.data?.candidates) {
    for (const text of annotation.data.candidates) {
      candidates.push({ text, source });
    }
  }

  return candidates;
}

/**
 * Deduplicate candidates by normalized text, keeping the highest-priority source.
 */
export function deduplicateCandidates(
  candidates: SuggestionCandidate[]
): SuggestionCandidate[] {
  const seen = new Map<string, SuggestionCandidate>();

  for (const c of candidates) {
    const key = c.text.toLowerCase().trim();
    const existing = seen.get(key);

    if (
      !existing ||
      SOURCE_PRIORITY[c.source] > SOURCE_PRIORITY[existing.source]
    ) {
      seen.set(key, c);
    }
  }

  return Array.from(seen.values());
}

/**
 * Hook that manages suggestion candidates for annotations.
 *
 * Extracts static candidates (ALUPEC/glossary) synchronously from annotation data,
 * manages an AI candidate cache for on-demand LLM fetches, and updates the
 * module-level `suggestionBridge` so CodeMirror tooltips can read state.
 */
export function useSuggestions({
  annotations,
  sourceText,
  targetText,
  variant,
  provider,
  modelId,
  glossary,
  userWords,
}: UseSuggestionsOptions): UseSuggestionsResult {
  const aiCacheRef = useRef<Map<string, SuggestionCandidate[]>>(new Map());
  const fetchedIdsRef = useRef<Set<string>>(new Set());
  const loadingIdsRef = useRef<Set<string>>(new Set());
  const prevAnnotationsRef = useRef<Annotation[]>(annotations);

  // State for triggering re-renders when loading status changes
  const [loadingIds, setLoadingIds] = useState<Set<string>>(new Set());

  // Clear AI cache when annotations array reference changes (text was edited, checks re-ran)
  useEffect(() => {
    if (prevAnnotationsRef.current !== annotations) {
      aiCacheRef.current = new Map();
      fetchedIdsRef.current = new Set();
      loadingIdsRef.current = new Set();
      setLoadingIds(new Set());
      prevAnnotationsRef.current = annotations;
    }
  }, [annotations]);

  // Build a lookup map for annotations by ID
  const annotationMapRef = useRef<Map<string, Annotation>>(new Map());
  useEffect(() => {
    const map = new Map<string, Annotation>();
    for (const ann of annotations) {
      map.set(ann.id, ann);
    }
    annotationMapRef.current = map;
  }, [annotations]);

  const getCandidates = useCallback(
    (annotationId: string): SuggestionCandidate[] => {
      const annotation = annotationMapRef.current.get(annotationId);
      if (!annotation) return [];

      const staticCandidates = extractStaticCandidates(annotation);
      const aiCandidates = aiCacheRef.current.get(annotationId) ?? [];

      return deduplicateCandidates([...staticCandidates, ...aiCandidates]);
    },
    []
  );

  const requestAISuggestions = useCallback(
    async (annotationId: string): Promise<void> => {
      if (fetchedIdsRef.current.has(annotationId)) return;
      if (loadingIdsRef.current.has(annotationId)) return;

      const annotation = annotationMapRef.current.get(annotationId);
      if (!annotation) return;

      loadingIdsRef.current.add(annotationId);
      setLoadingIds((prev) => new Set(prev).add(annotationId));

      try {
        const contextStart = Math.max(0, annotation.range.start - 100);
        const contextEnd = Math.min(
          targetText.length,
          annotation.range.end + 100
        );

        const result = await fetchAISuggestions({
          text: targetText.slice(annotation.range.start, annotation.range.end),
          context: targetText.slice(contextStart, contextEnd),
          sourceText,
          message: annotation.message,
          ruleId: annotation.rule_id,
          variant,
          provider,
          modelId,
          glossary,
          userWords,
        });

        if (result.rateLimit) setQuota(result.rateLimit);
        aiCacheRef.current.set(annotationId, result.candidates);
        fetchedIdsRef.current.add(annotationId);
      } catch {
        // Mark as fetched (with empty result) to prevent retries
        fetchedIdsRef.current.add(annotationId);
      } finally {
        loadingIdsRef.current.delete(annotationId);
        setLoadingIds((prev) => {
          const next = new Set(prev);
          next.delete(annotationId);
          return next;
        });
      }
    },
    [sourceText, targetText, variant, provider, modelId, glossary, userWords]
  );

  const isLoading = useCallback(
    (annotationId: string): boolean => loadingIds.has(annotationId),
    [loadingIds]
  );

  const hasFetchedAI = useCallback(
    (annotationId: string): boolean => fetchedIdsRef.current.has(annotationId),
    []
  );

  // Update the module-level bridge so CodeMirror tooltips can call into React state
  useEffect(() => {
    suggestionBridge.getCandidates = getCandidates;
    suggestionBridge.requestAISuggestions = requestAISuggestions;
    suggestionBridge.isLoading = isLoading;
    suggestionBridge.hasFetchedAI = hasFetchedAI;
  }, [getCandidates, requestAISuggestions, isLoading, hasFetchedAI]);

  return {
    getCandidates,
    requestAISuggestions,
    isLoading,
    hasFetchedAI,
  };
}
