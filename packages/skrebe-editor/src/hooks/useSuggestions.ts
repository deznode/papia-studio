"use client";

/**
 * useSuggestions — manages suggestion candidates for annotations (spec 051,
 * T-15).
 *
 * ENHANCE (three couplings cut):
 *  1. `fetchAISuggestions` (was `@/services/suggestService`) → injected
 *     `fetchAISuggestions` callback. Absent → AI candidates are simply never
 *     fetched (static ALUPEC/glossary candidates still work).
 *  2. `setQuota` (was `@/lib/quota-store`) → injected `onRateLimit` callback.
 *  3. The CM6↔React `suggestionBridge` is no longer hard-imported as a
 *     module-global the hook mutates; the bridge **target** is injected
 *     (`bridge`), defaulting to the package-local `suggestionBridge`. The
 *     default is still a module singleton because the vanilla-DOM tooltip
 *     reaches it outside React — but the hook depends on the seam, not the
 *     global, so a host can supply its own bridge instance.
 *
 * NFR-1: this module is reachable from the root (`.`) entry, so it imports no
 * `@papia/llm-core` and no host services. The AI request payload fields
 * (`glossary` / `userWords` / `provider` / `modelId`) are passed through to the
 * injected fetcher opaquely and typed structurally here.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import type {
  Annotation,
  SuggestionCandidate,
  SuggestionSource,
} from "@papia/text-core";
import type { Variant } from "../lib/types";
import { suggestionBridge } from "../editor/suggestion-bridge";

/** Request shape forwarded to the injected AI fetcher (structural). */
export interface AISuggestRequest {
  text: string;
  context: string;
  sourceText: string;
  message: string;
  ruleId: string;
  variant: Variant;
  provider?: string;
  modelId?: string;
  /** Host-built glossary context; opaque to the package (llm-core-free). */
  glossary?: readonly unknown[];
  /** Host-built user-word context; opaque to the package. */
  userWords?: readonly unknown[];
}

/** Result shape returned by the injected AI fetcher (structural). */
export interface AISuggestResult {
  candidates: SuggestionCandidate[];
  /** Rate-limit envelope; forwarded verbatim to `onRateLimit`. */
  rateLimit?: unknown;
}

/** Injected transport — wraps the host's `/api/suggest` (or `/ai` adapter). */
export type AISuggestFetcher = (
  request: AISuggestRequest
) => Promise<AISuggestResult>;

/** Writable slots of the CM6↔React bridge that this hook owns. */
export interface SuggestionBridgeTarget {
  getCandidates: (annotationId: string) => SuggestionCandidate[];
  requestAISuggestions: (annotationId: string) => Promise<void>;
  isLoading: (annotationId: string) => boolean;
  hasFetchedAI: (annotationId: string) => boolean;
}

export interface UseSuggestionsOptions {
  annotations: Annotation[];
  sourceText: string;
  targetText: string;
  variant: Variant;
  provider?: string;
  modelId?: string;
  glossary?: readonly unknown[];
  userWords?: readonly unknown[];
  /** Injected AI transport; omit to disable AI candidate fetching. */
  fetchAISuggestions?: AISuggestFetcher;
  /** Injected rate-limit sink (was `quota-store.setQuota`). */
  onRateLimit?: (info: unknown) => void;
  /** Bridge target the tooltip reads; defaults to the package-local singleton. */
  bridge?: SuggestionBridgeTarget;
}

export interface UseSuggestionsResult {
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
 * Extracts static candidates (ALUPEC/glossary) synchronously from annotation
 * data, manages an AI candidate cache for on-demand fetches via the injected
 * transport, and updates the injected bridge so CodeMirror tooltips can read
 * state.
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
  fetchAISuggestions,
  onRateLimit,
  bridge = suggestionBridge,
}: UseSuggestionsOptions): UseSuggestionsResult {
  const aiCacheRef = useRef<Map<string, SuggestionCandidate[]>>(new Map());
  const fetchedIdsRef = useRef<Set<string>>(new Set());
  const loadingIdsRef = useRef<Set<string>>(new Set());
  const prevAnnotationsRef = useRef<Annotation[]>(annotations);

  // Keep injected transport/sink in refs so callbacks stay stable.
  const fetchRef = useRef(fetchAISuggestions);
  useEffect(() => {
    fetchRef.current = fetchAISuggestions;
  }, [fetchAISuggestions]);
  const onRateLimitRef = useRef(onRateLimit);
  useEffect(() => {
    onRateLimitRef.current = onRateLimit;
  }, [onRateLimit]);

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
      const fetcher = fetchRef.current;
      if (!fetcher) return; // AI disabled — no transport injected.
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

        const result = await fetcher({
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

        if (result.rateLimit) onRateLimitRef.current?.(result.rateLimit);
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

  // Update the injected bridge so CodeMirror tooltips can call into React state.
  useEffect(() => {
    bridge.getCandidates = getCandidates;
    bridge.requestAISuggestions = requestAISuggestions;
    bridge.isLoading = isLoading;
    bridge.hasFetchedAI = hasFetchedAI;
  }, [bridge, getCandidates, requestAISuggestions, isLoading, hasFetchedAI]);

  return {
    getCandidates,
    requestAISuggestions,
    isLoading,
    hasFetchedAI,
  };
}
