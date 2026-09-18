/**
 * Glossary Autocomplete Extension for CodeMirror
 *
 * Provides autocomplete suggestions from glossary entries in the target editor.
 * Uses a ref-closure pattern (not Compartment) to read current glossary entries,
 * keeping the CompletionSource identity stable across renders.
 */

import type {
  CompletionContext,
  CompletionResult,
  CompletionSource,
} from "@codemirror/autocomplete";
import type { GlossaryEntry } from "@papia/text-core";
import { extensionLabels } from "./extension-labels";

/**
 * Build a stable CompletionSource that reads glossary entries via ref closure.
 *
 * The returned function has a stable identity (created once) but always reads
 * the latest glossary data through the `getTerms` callback. This avoids
 * Compartment.reconfigure() which closes the autocomplete dropdown.
 *
 * @param getTerms - Callback returning current glossary entries (typically from a React ref)
 */
export function buildGlossarySource(
  getTerms: () => GlossaryEntry[]
): CompletionSource {
  return (context: CompletionContext): CompletionResult | null => {
    // Unicode-aware: match ALUPEC characters (ñ, ç, á, etc.)
    const word = context.matchBefore(/[\p{L}\p{N}_]{2,}/u);
    if (!word) return null;

    const terms = getTerms();
    if (terms.length === 0) return null;

    const query = word.text.toLowerCase();
    const completions = terms
      .filter((entry) =>
        entry.targets.some((t) => t.toLowerCase().startsWith(query))
      )
      .flatMap((entry) =>
        entry.targets
          .filter((t) => t.toLowerCase().startsWith(query))
          .map((target) => ({
            label: target,
            detail: entry.source,
            type: "glossary" as const,
            boost: 10,
            section: {
              name: extensionLabels.current.glossaryCompletionSection,
              rank: 1,
            },
          }))
      );

    if (completions.length === 0) return null;

    return {
      from: word.from,
      options: completions,
      validFor: /^[\p{L}\p{N}_]*$/u,
    };
  };
}
