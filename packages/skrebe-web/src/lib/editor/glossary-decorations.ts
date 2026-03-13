/**
 * Glossary Decorations Extension for CodeMirror
 *
 * Provides inline highlighting for glossary terms in the source editor.
 * Follows the same StateField + StateEffect pattern as lint-decorations.ts.
 */

import { StateField, StateEffect, RangeSetBuilder } from '@codemirror/state';
import { Decoration, DecorationSet, EditorView, hoverTooltip } from '@codemirror/view';
import type { GlossaryEntry } from '@papia/text-core';

// ── Module-level singletons (critical: must NOT be per-render) ──────────────

/**
 * StateEffect to update glossary entries in the editor
 */
export const setGlossaryTerms = StateEffect.define<GlossaryEntry[]>();

/**
 * Decoration marks for glossary terms
 */
const glossaryMark = Decoration.mark({ class: 'cm-glossary-term' });
const glossaryAvoidMark = Decoration.mark({ class: 'cm-glossary-term cm-glossary-term-avoid' });

// ── Shared data field ───────────────────────────────────────────────────────

/**
 * StateField that stores raw glossary entries for position-based lookup.
 * Readable by both decorations and future autocomplete.
 */
export const glossaryDataField = StateField.define<GlossaryEntry[]>({
  create() {
    return [];
  },

  update(entries, transaction) {
    for (const effect of transaction.effects) {
      if (effect.is(setGlossaryTerms)) {
        return effect.value;
      }
    }
    return entries;
  },
});

// ── Decoration field ────────────────────────────────────────────────────────

/**
 * Escape a string for use in a regular expression
 */
function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Build decoration ranges from glossary entries and document text.
 *
 * Pure function: entries + text → sorted {from, to, policy}[] ranges.
 * Exported for unit testing.
 */
export function buildGlossaryDecorations(
  entries: GlossaryEntry[],
  docText: string
): { from: number; to: number; policy: GlossaryEntry['policy'] }[] {
  if (entries.length === 0 || docText.length === 0) return [];

  const ranges: { from: number; to: number; policy: GlossaryEntry['policy'] }[] = [];

  for (const entry of entries) {
    if (!entry.source.trim()) continue;

    const escaped = escapeRegExp(entry.source);
    // Case-insensitive whole-word boundary match
    const regex = new RegExp(`\\b${escaped}\\b`, 'gi');
    let match: RegExpExecArray | null;

    while ((match = regex.exec(docText)) !== null) {
      ranges.push({
        from: match.index,
        to: match.index + match[0].length,
        policy: entry.policy,
      });
    }
  }

  // Sort by start position (required for RangeSetBuilder)
  ranges.sort((a, b) => a.from - b.from || a.to - b.to);

  // Deduplicate overlapping ranges (keep the longer match)
  const deduped: typeof ranges = [];
  for (const range of ranges) {
    const prev = deduped[deduped.length - 1];
    if (prev && range.from < prev.to) {
      // Overlapping — keep whichever is longer
      if (range.to - range.from > prev.to - prev.from) {
        deduped[deduped.length - 1] = range;
      }
      continue;
    }
    deduped.push(range);
  }

  return deduped;
}

/**
 * StateField that tracks glossary term decorations in the source editor.
 *
 * Updates decorations when:
 * - setGlossaryTerms effect is dispatched (full rebuild)
 * - Document changes (maps existing decorations to new positions)
 */
export const glossaryDecoField = StateField.define<DecorationSet>({
  create() {
    return Decoration.none;
  },

  update(decorations, transaction) {
    // Check for setGlossaryTerms effect → full rebuild
    for (const effect of transaction.effects) {
      if (effect.is(setGlossaryTerms)) {
        const docText = transaction.state.doc.toString();
        const ranges = buildGlossaryDecorations(effect.value, docText);

        const builder = new RangeSetBuilder<Decoration>();
        for (const range of ranges) {
          const mark = range.policy === 'avoid' ? glossaryAvoidMark : glossaryMark;
          builder.add(range.from, range.to, mark);
        }
        return builder.finish();
      }
    }

    // Rebuild decorations on document change (not just position-map)
    // so that new/removed text gets fresh matches.
    if (transaction.docChanged) {
      const entries = transaction.state.field(glossaryDataField);
      if (entries.length === 0) return Decoration.none;

      const docText = transaction.state.doc.toString();
      const ranges = buildGlossaryDecorations(entries, docText);
      const builder = new RangeSetBuilder<Decoration>();
      for (const range of ranges) {
        const mark = range.policy === 'avoid' ? glossaryAvoidMark : glossaryMark;
        builder.add(range.from, range.to, mark);
      }
      return builder.finish();
    }

    return decorations;
  },

  provide: (field) => EditorView.decorations.from(field),
});

// ── Hover tooltip ───────────────────────────────────────────────────────────

/**
 * Find glossary entries matching text at a given position
 */
function findGlossaryEntriesAtPosition(
  entries: GlossaryEntry[],
  docText: string,
  pos: number
): GlossaryEntry[] {
  const matches: GlossaryEntry[] = [];

  for (const entry of entries) {
    if (!entry.source.trim()) continue;

    const escaped = escapeRegExp(entry.source);
    const regex = new RegExp(`\\b${escaped}\\b`, 'gi');
    let match: RegExpExecArray | null;

    while ((match = regex.exec(docText)) !== null) {
      if (pos >= match.index && pos < match.index + match[0].length) {
        matches.push(entry);
        break;
      }
    }
  }

  return matches;
}

/**
 * Hover tooltip showing glossary term details (target terms + policy)
 */
export const glossaryTooltip = hoverTooltip(
  (view, pos) => {
    const entries = view.state.field(glossaryDataField);
    if (entries.length === 0) return null;

    const docText = view.state.doc.toString();
    const matchedEntries = findGlossaryEntriesAtPosition(entries, docText, pos);

    if (matchedEntries.length === 0) return null;

    // Find the range that covers pos for tooltip positioning
    const firstEntry = matchedEntries[0];
    const escaped = escapeRegExp(firstEntry.source);
    const regex = new RegExp(`\\b${escaped}\\b`, 'gi');
    let tooltipPos = pos;
    let tooltipEnd = pos;
    let match: RegExpExecArray | null;

    while ((match = regex.exec(docText)) !== null) {
      if (pos >= match.index && pos < match.index + match[0].length) {
        tooltipPos = match.index;
        tooltipEnd = match.index + match[0].length;
        break;
      }
    }

    return {
      pos: tooltipPos,
      end: tooltipEnd,
      above: true,
      create: () => {
        const dom = document.createElement('div');
        dom.className = 'cm-tooltip cm-glossary-tooltip';

        for (const entry of matchedEntries) {
          const row = document.createElement('div');
          row.className = 'cm-glossary-tooltip-entry';

          // Policy badge
          const badge = document.createElement('span');
          badge.className = `cm-glossary-tooltip-policy cm-glossary-tooltip-policy-${entry.policy}`;
          badge.textContent = entry.policy.toUpperCase();
          row.appendChild(badge);

          // Target terms
          const targets = document.createElement('span');
          targets.className = 'cm-glossary-tooltip-targets';
          targets.textContent = entry.targets.join(', ');
          row.appendChild(targets);

          dom.appendChild(row);

          // Notes (if any)
          if (entry.notes) {
            const notes = document.createElement('div');
            notes.className = 'cm-glossary-tooltip-notes';
            notes.textContent = entry.notes;
            dom.appendChild(notes);
          }
        }

        return { dom };
      },
    };
  },
  {
    hoverTime: 300,
    hideOnChange: true,
  }
);

// ── React-facing dispatch helper ────────────────────────────────────────────

/**
 * Update glossary terms in an EditorView.
 * Call this from React when glossary entries change.
 */
export function updateGlossaryTerms(
  view: EditorView,
  entries: GlossaryEntry[]
): void {
  view.dispatch({
    effects: setGlossaryTerms.of(entries),
  });
}
