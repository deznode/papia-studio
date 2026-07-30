/**
 * CheckPipeline - Orchestrates multiple quality checks
 *
 * Handles running checks, aggregating results, and resolving
 * overlapping annotations (highest severity wins).
 */

import type { Check, CheckContext, CheckSummary } from "./types.js";
import type { Annotation, Severity } from "../annotations.js";

/** Severity priority for overlap resolution (higher = more important) */
const SEVERITY_PRIORITY: Record<Severity, number> = {
  error: 3,
  warning: 2,
  info: 1,
};

/**
 * Orchestrates multiple quality checks and aggregates results
 */
export class CheckPipeline {
  private checks: Check[] = [];

  /**
   * Register a check to run
   */
  register(check: Check): this {
    this.checks.push(check);
    return this;
  }

  /**
   * Register multiple checks at once
   */
  registerAll(checks: Check[]): this {
    this.checks.push(...checks);
    return this;
  }

  /**
   * Get all registered checks
   */
  getChecks(): readonly Check[] {
    return this.checks;
  }

  /**
   * Clear all registered checks
   */
  clear(): void {
    this.checks = [];
  }

  /**
   * Run all registered checks and aggregate results
   */
  run(context: CheckContext): CheckSummary {
    const allAnnotations: Annotation[] = [];

    for (const check of this.checks) {
      const results = check.run(context);
      allAnnotations.push(...results);
    }

    // Resolve overlapping annotations (highest severity wins)
    const resolved = this.resolveOverlaps(allAnnotations);

    // Sort by position (start, then end)
    resolved.sort((a, b) => {
      if (a.range.start !== b.range.start) {
        return a.range.start - b.range.start;
      }
      return a.range.end - b.range.end;
    });

    return {
      total: resolved.length,
      errors: resolved.filter((a) => a.severity === "error").length,
      warnings: resolved.filter((a) => a.severity === "warning").length,
      info: resolved.filter((a) => a.severity === "info").length,
      annotations: resolved,
    };
  }

  /**
   * When annotations overlap, keep the highest severity
   *
   * Two annotations overlap if they share any character positions
   * on the same side (source or target).
   */
  private resolveOverlaps(annotations: Annotation[]): Annotation[] {
    if (annotations.length <= 1) {
      return annotations;
    }

    // Group by side (source vs target)
    const bySide = new Map<string, Annotation[]>();
    for (const ann of annotations) {
      const side = ann.range.side;
      if (!bySide.has(side)) {
        bySide.set(side, []);
      }
      bySide.get(side)!.push(ann);
    }

    const result: Annotation[] = [];

    // Process each side independently
    for (const [, sideAnnotations] of bySide) {
      // Sort by start position
      const sorted = [...sideAnnotations].sort(
        (a, b) => a.range.start - b.range.start
      );

      const kept: Annotation[] = [];

      for (const current of sorted) {
        // Check if current overlaps with any kept annotation
        let dominated = false;

        for (let i = kept.length - 1; i >= 0; i--) {
          const existing = kept[i]!;

          // Check for overlap
          if (this.overlaps(current, existing)) {
            const currentPriority = SEVERITY_PRIORITY[current.severity];
            const existingPriority = SEVERITY_PRIORITY[existing.severity];

            if (currentPriority > existingPriority) {
              // Current has higher priority, remove existing
              kept.splice(i, 1);
            } else {
              // Existing has higher or equal priority, skip current
              dominated = true;
              break;
            }
          }
        }

        if (!dominated) {
          kept.push(current);
        }
      }

      result.push(...kept);
    }

    return result;
  }

  /**
   * Check if two annotations overlap
   */
  private overlaps(a: Annotation, b: Annotation): boolean {
    // Must be on same side
    if (a.range.side !== b.range.side) {
      return false;
    }

    // Check if ranges intersect
    return a.range.start < b.range.end && b.range.start < a.range.end;
  }
}

/**
 * Create a new CheckPipeline instance
 */
export function createPipeline(): CheckPipeline {
  return new CheckPipeline();
}
