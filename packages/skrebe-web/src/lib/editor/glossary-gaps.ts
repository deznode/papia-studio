/**
 * Glossary Gap Detection
 *
 * Computes which glossary source terms have their translations
 * covered in the target text. Used to drive yellow "missing" underlines
 * on source terms whose translations are absent from the target editor.
 */

import type { GlossaryEntry } from '@papia/text-core';

/**
 * Escape a string for use in a regular expression
 */
function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Compute which glossary source terms are "covered" — i.e., their
 * expected translations appear in the target text.
 *
 * Coverage rules by policy:
 * - must: covered if ANY target term found (whole-word, case-insensitive)
 * - should: covered only if the preferred target (targets[0]) found
 * - avoid: skipped (not part of coverage)
 *
 * @returns Set of `entry.source.toLowerCase()` for covered entries
 */
export function computeCoveredSources(
  entries: GlossaryEntry[],
  targetText: string
): Set<string> {
  const covered = new Set<string>();

  if (!targetText.trim()) return covered;

  for (const entry of entries) {
    if (entry.policy === 'avoid') continue;
    if (!entry.source.trim() || entry.targets.length === 0) continue;

    if (entry.policy === 'must') {
      // Covered if ANY target term is found
      const found = entry.targets.some((target) => {
        if (!target.trim()) return false;
        const escaped = escapeRegExp(target);
        const regex = new RegExp(`\\b${escaped}\\b`, 'i');
        return regex.test(targetText);
      });
      if (found) covered.add(entry.source.toLowerCase());
    } else if (entry.policy === 'should') {
      // Covered only if preferred (first) target is found
      const preferred = entry.targets[0];
      if (!preferred?.trim()) continue;
      const escaped = escapeRegExp(preferred);
      const regex = new RegExp(`\\b${escaped}\\b`, 'i');
      if (regex.test(targetText)) {
        covered.add(entry.source.toLowerCase());
      }
    }
  }

  return covered;
}

/**
 * Guard: returns true if two Sets contain the same elements.
 * Prevents unnecessary StateEffect dispatches.
 */
export function setsEqual<T>(a: Set<T>, b: Set<T>): boolean {
  if (a.size !== b.size) return false;
  for (const item of a) {
    if (!b.has(item)) return false;
  }
  return true;
}
