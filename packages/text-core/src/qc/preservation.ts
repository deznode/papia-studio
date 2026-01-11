/**
 * PreservationCheck - Verifies preserved content from source to target
 *
 * Ensures numbers, URLs, emails, handles, dates, and IDs from the
 * source text appear in the target translation.
 */

import { nanoid } from 'nanoid';
import type { Check, CheckContext } from './types';
import type { Annotation } from '../annotations';

/**
 * Patterns for extractable content that should be preserved
 */
const PRESERVATION_PATTERNS = {
  /** Numbers with optional decimal separators */
  number: /\b\d+(?:[.,]\d+)*\b/g,

  /** URLs (http/https) */
  url: /https?:\/\/[^\s)>\]]+/g,

  /** Email addresses */
  email: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g,

  /** Social media handles */
  handle: /@\w+/g,

  /** ISO dates and common date formats */
  date: /\b\d{4}-\d{2}-\d{2}\b|\b(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s+\d{1,2}(?:,?\s+\d{4})?\b/gi,

  /** Reference IDs (e.g., ABC-123, #456) */
  id: /\b[A-Z]+-\d+\b|#\d+/g,
} as const;

type PreservationType = keyof typeof PRESERVATION_PATTERNS;

/**
 * Human-readable names for preservation types
 */
const TYPE_NAMES: Record<PreservationType, string> = {
  number: 'number',
  url: 'URL',
  email: 'email',
  handle: 'handle',
  date: 'date',
  id: 'ID',
};

/**
 * Extract all matches for a pattern from text
 */
function extractMatches(text: string, pattern: RegExp): Set<string> {
  const matches = new Set<string>();
  const regex = new RegExp(pattern.source, pattern.flags);
  let match;

  while ((match = regex.exec(text)) !== null) {
    matches.add(match[0]);

    // Prevent infinite loop on zero-length matches
    if (match[0].length === 0) {
      regex.lastIndex++;
    }
  }

  return matches;
}

/**
 * PreservationCheck implementation
 *
 * Checks that important content from source text appears in target.
 * Missing content is flagged as info-level annotations.
 */
export class PreservationCheck implements Check {
  readonly id = 'preservation';
  readonly name = 'Preservation Check';

  /**
   * Run the preservation check
   */
  run(context: CheckContext): Annotation[] {
    const { source, target } = context;
    const annotations: Annotation[] = [];

    for (const [type, pattern] of Object.entries(PRESERVATION_PATTERNS)) {
      const sourceMatches = extractMatches(source, pattern);
      const targetMatches = extractMatches(target, pattern);

      for (const match of sourceMatches) {
        if (!targetMatches.has(match)) {
          annotations.push(this.createMissingAnnotation(
            type as PreservationType,
            match,
            target.length
          ));
        }
      }
    }

    return annotations;
  }

  /**
   * Create annotation for missing preserved content
   */
  private createMissingAnnotation(
    type: PreservationType,
    value: string,
    targetLength: number
  ): Annotation {
    const typeName = TYPE_NAMES[type];

    return {
      id: nanoid(),
      type: 'preservation',
      severity: 'info',
      range: {
        side: 'target',
        // Position at end of target since we can't determine exact location
        start: targetLength,
        end: targetLength,
      },
      message: `Missing ${typeName} from source: ${value}`,
      rule_id: `PRESERVATION_${type.toUpperCase()}`,
      data: {
        found: undefined,
        expected: value,
      },
      createdAt: new Date().toISOString(),
    };
  }
}

/**
 * Create a new PreservationCheck instance
 */
export function createPreservationCheck(): PreservationCheck {
  return new PreservationCheck();
}
