/**
 * Suggestion bridge — extracted from `lint-decorations.ts` (spec 051, T-07).
 *
 * Breaks the `lint-decorations ↔ components/AnnotationTooltip` circular import
 * the reuse matrix flagged: the vanilla-DOM tooltip (`AnnotationTooltip`) and
 * the lint decorations both need this mutable bridge, but neither should own
 * it. Hoisting it into a leaf module makes the graph a DAG
 * (`lint-decorations → suggestion-bridge`, `AnnotationTooltip → suggestion-bridge`).
 *
 * The bridge is still a module-global mutated by the host's `useSuggestions`
 * hook. Spec 051 W3 (T-15) replaces this global with injection; until then the
 * extraction is purely structural — the runtime contract is unchanged.
 */

import type { Annotation, SuggestionCandidate } from "@papia/text-core";

/**
 * Bridge object connecting React suggestion state to CodeMirror vanilla DOM tooltips.
 *
 * Methods are no-ops by default. The useSuggestions hook overwrites them via useEffect
 * on every state change, enabling the tooltip DOM to call into React-managed state.
 */
export const suggestionBridge = {
  getCandidates: (_annotationId: string): SuggestionCandidate[] => [],
  requestAISuggestions: (_annotationId: string): Promise<void> =>
    Promise.resolve(),
  isLoading: (_annotationId: string): boolean => false,
  hasFetchedAI: (_annotationId: string): boolean => false,
  applyCandidate: (
    _annotation: Annotation,
    _candidate: SuggestionCandidate
  ): void => {},
  applyPrimaryFix: (_annotation: Annotation): void => {},
  addToWordList: (_word: string): void => {},
};
