"use client";

/**
 * useAnnotations — runs ALUPEC lint + preservation/glossary checks over the
 * open document (spec 051, T-15). Relocated verbatim from skrebe-web; it was
 * already decoupled (imports only `@papia/text-core`), so the move is a pure
 * REUSE with no service injection needed.
 */

import { useState, useEffect, useCallback, useRef } from "react";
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
} from "@papia/text-core";

export interface UseAnnotationsOptions {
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
  /**
   * Opt-in spec-strict "and" rules (`AND_COPULA` + `AND_NP_NUDGE`).
   * Default false — passed straight to `createLinter({ policy: { strictSpec } })`.
   */
  strictSpec?: boolean;
}

export interface UseAnnotationsResult {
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
    strictSpec = false,
  } = options;

  const [annotations, setAnnotations] = useState<Annotation[]>([]);
  const [summary, setSummary] = useState<CheckSummary | null>(null);
  const [isChecking, setIsChecking] = useState(false);

  const pipelineRef = useRef<ReturnType<typeof createPipeline> | null>(null);
  // The linter is state, not a ref, because its `strictSpec` policy is resolved
  // at construction time (registers AND_COPULA + AND_NP_NUDGE). Holding it in
  // state makes `runChecks` re-derive — and the auto-run effect re-fire — when
  // the policy changes, without listing `strictSpec` as an unused dependency.
  const [linter, setLinter] = useState<ReturnType<typeof createLinter> | null>(
    null
  );

  useEffect(() => {
    const pipeline = createPipeline();
    const nextLinter = createLinter({ policy: { strictSpec } });

    pipeline.register(createPreservationCheck());
    pipeline.register(createGlossaryCheck());
    nextLinter.registerAll(ALL_ALUPEC_RULES);

    pipelineRef.current = pipeline;
    setLinter(nextLinter);

    return () => {
      pipelineRef.current = null;
      // Intentionally do NOT setLinter(null) here: on a strictSpec change the
      // setup below immediately replaces it, and nulling first would add a
      // redundant render/check cycle (the !linter guard fires, then the real
      // check runs). The stale linter is simply overwritten.
    };
  }, [strictSpec]);

  const runChecks = useCallback(() => {
    const pipeline = pipelineRef.current;

    if (!pipeline || !linter) return;

    setIsChecking(true);

    const runChecksInternal = () => {
      try {
        const pipelineResult = pipeline.run({
          source,
          target,
          glossary: glossaryEnabled ? glossary : undefined,
        });

        const rawAlupecAnnotations = alupecEnabled
          ? linter.lint(target, { dialect, userWords })
          : [];

        // FR-006 (spec 056 / ADR-0028): the editor runs the glossary pipeline and
        // the ALUPEC linter separately, so the linter-side suppression cannot see
        // glossary `prefer` findings. Mirror it here — a `prefer` entry on a token
        // is an explicit user decision that outranks the frequency-driven ALUPEC
        // consistency rules, so drop any ALUPEC annotation covered by a
        // GLOSSARY_PREFER_* span.
        const preferSpans = pipelineResult.annotations.filter((a) =>
          a.rule_id?.startsWith("GLOSSARY_PREFER_")
        );
        const alupecAnnotations =
          preferSpans.length === 0
            ? rawAlupecAnnotations
            : rawAlupecAnnotations.filter(
                (a) =>
                  !preferSpans.some(
                    (p) =>
                      a.range.start >= p.range.start &&
                      a.range.end <= p.range.end
                  )
              );

        const allAnnotations = [
          ...pipelineResult.annotations,
          ...alupecAnnotations,
        ].sort((a, b) => a.range.start - b.range.start);

        const counts = allAnnotations.reduce(
          (acc, a) => {
            acc[a.severity]++;
            return acc;
          },
          { error: 0, warning: 0, info: 0 } as {
            error: number;
            warning: number;
            info: number;
          }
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
        console.error("Error running quality checks:", error);
      } finally {
        setIsChecking(false);
      }
    };

    if (typeof requestIdleCallback !== "undefined") {
      requestIdleCallback(runChecksInternal, { timeout: 1000 });
    } else {
      setTimeout(runChecksInternal, 0);
    }
  }, [
    source,
    target,
    glossary,
    dialect,
    userWords,
    alupecEnabled,
    glossaryEnabled,
    // The linter instance carries the strictSpec policy; re-running when it is
    // rebuilt lets a policy change take effect.
    linter,
  ]);

  const clearAnnotations = useCallback(() => {
    setAnnotations([]);
    setSummary(null);
  }, []);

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
