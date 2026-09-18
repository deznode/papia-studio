/**
 * Glossary Decorations Extension for CodeMirror
 *
 * Provides inline highlighting for glossary terms in the source editor.
 * Follows the same StateField + StateEffect pattern as lint-decorations.ts.
 *
 * Supports three visual states:
 * - Default (blue): must/should term with translation present in target
 * - Missing (yellow): must/should term with translation missing from target
 * - Avoid (red): term that should not be used
 */

import { extensionLabels } from "./extension-labels";
import { StateField, StateEffect, RangeSetBuilder } from "@codemirror/state";
import {
  Decoration,
  DecorationSet,
  EditorView,
  hoverTooltip,
} from "@codemirror/view";
import type { GlossaryEntry } from "@papia/text-core";
import { escapeRegExp } from "@/lib/utils";

// ── Module-level singletons (critical: must NOT be per-render) ──────────────

/**
 * StateEffect to update glossary entries in the editor
 */
export const setGlossaryTerms = StateEffect.define<GlossaryEntry[]>();

/**
 * StateEffect to update target coverage (set of covered source terms)
 */
export const setTargetCoverage = StateEffect.define<Set<string>>();

/**
 * Decoration marks for glossary terms
 */
const glossaryMark = Decoration.mark({ class: "cm-glossary-term" });
const glossaryAvoidMark = Decoration.mark({
  class: "cm-glossary-term cm-glossary-term-avoid",
});
const glossaryMissingMark = Decoration.mark({
  class: "cm-glossary-term cm-glossary-term--missing",
});

// ── Shared render field ─────────────────────────────────────────────────────

interface GlossaryRenderData {
  entries: GlossaryEntry[];
  coveredSources: Set<string>;
}

/**
 * StateField that stores glossary entries and target coverage data.
 * Responds to both setGlossaryTerms and setTargetCoverage effects.
 */
export const glossaryRenderField = StateField.define<GlossaryRenderData>({
  create() {
    return { entries: [], coveredSources: new Set<string>() };
  },

  update(data, transaction) {
    let newData = data;
    for (const effect of transaction.effects) {
      if (effect.is(setGlossaryTerms)) {
        newData = { ...newData, entries: effect.value };
      }
      if (effect.is(setTargetCoverage)) {
        newData = { ...newData, coveredSources: effect.value };
      }
    }
    return newData;
  },
});

// ── Decoration field ────────────────────────────────────────────────────────

/**
 * Build decoration ranges from glossary entries and document text.
 *
 * Pure function: entries + text → sorted {from, to, policy, isCovered}[] ranges.
 * Exported for unit testing.
 */
export function buildGlossaryDecorations(
  entries: GlossaryEntry[],
  docText: string,
  coveredSources?: Set<string>
): {
  from: number;
  to: number;
  policy: GlossaryEntry["policy"];
  isCovered: boolean;
}[] {
  if (entries.length === 0 || docText.length === 0) return [];

  const ranges: {
    from: number;
    to: number;
    policy: GlossaryEntry["policy"];
    isCovered: boolean;
  }[] = [];
  const coverage = coveredSources ?? new Set<string>();

  for (const entry of entries) {
    if (!entry.source.trim()) continue;

    const escaped = escapeRegExp(entry.source);
    // Case-insensitive whole-word boundary match
    const regex = new RegExp(`\\b${escaped}\\b`, "gi");
    let match: RegExpExecArray | null;
    const isCovered =
      entry.policy === "avoid" || coverage.has(entry.source.toLowerCase());

    while ((match = regex.exec(docText)) !== null) {
      ranges.push({
        from: match.index,
        to: match.index + match[0].length,
        policy: entry.policy,
        isCovered,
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
 * Pick the right Decoration mark for a range based on policy and coverage.
 */
function markForRange(range: {
  policy: GlossaryEntry["policy"];
  isCovered: boolean;
}): Decoration {
  if (range.policy === "avoid") return glossaryAvoidMark;
  if (!range.isCovered) return glossaryMissingMark;
  return glossaryMark;
}

/**
 * Build a DecorationSet from the current render field state and doc text.
 */
function buildDecorationSet(
  entries: GlossaryEntry[],
  docText: string,
  coveredSources: Set<string>
): DecorationSet {
  const ranges = buildGlossaryDecorations(entries, docText, coveredSources);
  const builder = new RangeSetBuilder<Decoration>();
  for (const range of ranges) {
    builder.add(range.from, range.to, markForRange(range));
  }
  return builder.finish();
}

/**
 * StateField that tracks glossary term decorations in the source editor.
 *
 * Updates decorations when:
 * - setGlossaryTerms effect is dispatched (full rebuild)
 * - setTargetCoverage effect is dispatched (full rebuild with new coverage)
 * - Document changes (maps existing decorations to new positions)
 */
export const glossaryDecoField = StateField.define<DecorationSet>({
  create() {
    return Decoration.none;
  },

  update(decorations, transaction) {
    let needsRebuild = false;

    for (const effect of transaction.effects) {
      if (effect.is(setGlossaryTerms) || effect.is(setTargetCoverage)) {
        needsRebuild = true;
        break;
      }
    }

    if (needsRebuild || transaction.docChanged) {
      const { entries, coveredSources } =
        transaction.state.field(glossaryRenderField);
      if (entries.length === 0) return Decoration.none;
      const docText = transaction.state.doc.toString();
      return buildDecorationSet(entries, docText, coveredSources);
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
    const regex = new RegExp(`\\b${escaped}\\b`, "gi");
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
    const { entries, coveredSources } = view.state.field(glossaryRenderField);
    if (entries.length === 0) return null;

    const docText = view.state.doc.toString();
    const matchedEntries = findGlossaryEntriesAtPosition(entries, docText, pos);

    if (matchedEntries.length === 0) return null;

    // Find the range that covers pos for tooltip positioning
    const firstEntry = matchedEntries[0]!;
    const escaped = escapeRegExp(firstEntry.source);
    const regex = new RegExp(`\\b${escaped}\\b`, "gi");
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
        const dom = document.createElement("div");
        dom.className = "cm-tooltip cm-glossary-tooltip";

        for (const entry of matchedEntries) {
          const row = document.createElement("div");
          row.className = "cm-glossary-tooltip-entry";

          // Policy badge
          const badge = document.createElement("span");
          badge.className = `cm-glossary-tooltip-policy cm-glossary-tooltip-policy-${entry.policy}`;
          badge.textContent =
            extensionLabels.current.glossaryPolicy[
              entry.policy
            ].toLocaleUpperCase();
          row.appendChild(badge);

          // Target terms
          const targets = document.createElement("span");
          targets.className = "cm-glossary-tooltip-targets";
          targets.textContent = entry.targets.join(", ");
          row.appendChild(targets);

          dom.appendChild(row);

          // "Missing in target" indicator for uncovered must/should entries
          if (
            entry.policy !== "avoid" &&
            !coveredSources.has(entry.source.toLowerCase())
          ) {
            const missing = document.createElement("div");
            missing.className = "cm-glossary-tooltip-missing";
            missing.textContent =
              extensionLabels.current.glossaryMissingInTarget;
            dom.appendChild(missing);
          }

          // Notes (if any)
          if (entry.notes) {
            const notes = document.createElement("div");
            notes.className = "cm-glossary-tooltip-notes";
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

// ── React-facing dispatch helpers ────────────────────────────────────────────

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

/**
 * Update target coverage in an EditorView.
 * Call this from React when target text changes affect coverage.
 */
export function updateTargetCoverage(
  view: EditorView,
  coverage: Set<string>
): void {
  view.dispatch({
    effects: setTargetCoverage.of(coverage),
  });
}
