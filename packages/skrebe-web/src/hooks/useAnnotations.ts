'use client';

/**
 * useAnnotations Hook
 *
 * Runs quality checks on translation text and returns annotations.
 * Debounces checks to avoid blocking the editor during typing.
 */

import { useState, useEffect, useCallback, useRef } from 'react';
import {
  type Annotation,
  type CheckSummary,
  type DialectPreference,
  type GlossaryEntry,
  type UserWordEntry,
  createPipeline,
  createPreservationCheck,
  createGlossaryCheck,
  createLinter,
  ALL_ALUPEC_RULES,
} from '@papia/text-core';

interface UseAnnotationsOptions {
  /** Debounce delay in milliseconds (default: 300) */
  debounceMs?: number;
  /** Whether to run checks automatically on text change (default: true) */
  autoRun?: boolean;
  /** Optional glossary for terminology enforcement */
  glossary?: GlossaryEntry[];
  /** Dialect preference for linting */
  dialect?: DialectPreference;
  /** User-added words that suppress ALUPEC violations */
  userWords?: UserWordEntry[];
  /** Whether ALUPEC linting is enabled (default: true) */
  alupecEnabled?: boolean;
  /** Whether glossary enforcement is enabled (default: true) */
  glossaryEnabled?: boolean;
}

interface UseAnnotationsResult {
  /** Current annotations from last check run */
  annotations: Annotation[];
  /** Summary counts by severity */
  summary: CheckSummary | null;
  /** Whether a check is currently running */
  isChecking: boolean;
  /** Manually trigger a check run */
  runChecks: () => void;
  /** Clear all annotations */
  clearAnnotations: () => void;
}

/**
 * Hook that runs quality checks on translation text
 *
 * @param source - Source text (typically English)
 * @param target - Target text (Kriolu) to validate
 * @param options - Configuration options
 */
export function useAnnotations(
  source: string,
  target: string,
  options: UseAnnotationsOptions = {}
): UseAnnotationsResult {
  const {
    debounceMs = 300,
    autoRun = true,
    glossary,
    dialect,
    userWords,
    alupecEnabled = true,
    glossaryEnabled = true,
  } = options;

  const [annotations, setAnnotations] = useState<Annotation[]>([]);
  const [summary, setSummary] = useState<CheckSummary | null>(null);
  const [isChecking, setIsChecking] = useState(false);

  // Refs to avoid recreating pipeline on every render
  const pipelineRef = useRef<ReturnType<typeof createPipeline> | null>(null);
  const linterRef = useRef<ReturnType<typeof createLinter> | null>(null);

  // Initialize pipeline and linter once
  useEffect(() => {
    const pipeline = createPipeline();
    const linter = createLinter();

    // Register preservation check
    pipeline.register(createPreservationCheck());

    // Register glossary check
    pipeline.register(createGlossaryCheck());

    // Register all ALUPEC rules
    linter.registerAll(ALL_ALUPEC_RULES);

    pipelineRef.current = pipeline;
    linterRef.current = linter;

    return () => {
      pipelineRef.current = null;
      linterRef.current = null;
    };
  }, []);

  // Run checks function
  const runChecks = useCallback(() => {
    const pipeline = pipelineRef.current;
    const linter = linterRef.current;

    if (!pipeline || !linter) return;

    setIsChecking(true);

    // Use requestIdleCallback for non-blocking execution
    const runChecksInternal = () => {
      try {
        // Run preservation and glossary checks (source → target)
        // Pass glossaryEnabled flag to control glossary check inclusion
        const pipelineResult = pipeline.run({
          source,
          target,
          glossary: glossaryEnabled ? glossary : undefined,
        });

        // Filter out glossary annotations if glossary enforcement is disabled
        const pipelineAnnotations = glossaryEnabled
          ? pipelineResult.annotations
          : pipelineResult.annotations.filter((a) => a.type !== 'glossary');

        // Run ALUPEC linter on target text with dialect preference and user words
        // Only run if ALUPEC linting is enabled
        const alupecAnnotations = alupecEnabled
          ? linter.lint(target, { dialect, userWords })
          : [];

        // Combine all annotations
        const allAnnotations = [
          ...pipelineAnnotations,
          ...alupecAnnotations,
        ];

        // Sort by position
        allAnnotations.sort((a, b) => a.range.start - b.range.start);

        // Calculate summary with single pass
        const counts = allAnnotations.reduce(
          (acc, a) => {
            acc[a.severity]++;
            return acc;
          },
          { error: 0, warning: 0, info: 0 } as Record<string, number>
        );

        const newSummary: CheckSummary = {
          total: allAnnotations.length,
          errors: counts.error,
          warnings: counts.warning,
          info: counts.info,
          annotations: allAnnotations,
        };

        setAnnotations(allAnnotations);
        setSummary(newSummary);
      } catch (error) {
        console.error('Error running quality checks:', error);
      } finally {
        setIsChecking(false);
      }
    };

    // Use requestIdleCallback if available, otherwise setTimeout
    if (typeof requestIdleCallback !== 'undefined') {
      requestIdleCallback(runChecksInternal, { timeout: 1000 });
    } else {
      setTimeout(runChecksInternal, 0);
    }
  }, [source, target, glossary, dialect, userWords, alupecEnabled, glossaryEnabled]);

  // Clear annotations
  const clearAnnotations = useCallback(() => {
    setAnnotations([]);
    setSummary(null);
  }, []);

  // Debounced auto-run effect
  useEffect(() => {
    if (!autoRun) return;

    const timeoutId = setTimeout(() => {
      runChecks();
    }, debounceMs);

    return () => clearTimeout(timeoutId);
  }, [source, target, debounceMs, autoRun, runChecks]);

  return {
    annotations,
    summary,
    isChecking,
    runChecks,
    clearAnnotations,
  };
}
