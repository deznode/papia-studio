import type { GlossaryPolicy } from "@papia/text-core";

/**
 * Copy for the smaller CodeMirror extensions that build DOM or completion
 * records outside React: the glossary hover tooltip, the glossary
 * autocomplete section, and the TM gutter marker's tooltip.
 *
 * Same route `suggestionBridge.labels` takes for the lint tooltip (spec 070
 * FR-003): the page resolves the strings from the catalog with
 * `useEditorExtensionLabels` and parks them here; each extension reads the
 * current value when it builds, never per keystroke. No module-scope constant
 * holds a translated string — this object is written only by the hook.
 */
export interface EditorExtensionLabels {
  /** Glossary tooltip policy badge, one per policy. */
  glossaryPolicy: Record<GlossaryPolicy, string>;
  /** Glossary tooltip notice for a must/should term absent from the target. */
  glossaryMissingInTarget: string;
  /** Autocomplete section header over glossary completions. */
  glossaryCompletionSection: string;
  /** TM gutter tooltip suffix for a paragraph only partly covered by TM. */
  tmPartial: string;
}

/**
 * Defaults are the catalog key paths, which is what next-intl renders for a
 * missing message: visibly wrong if the page never wires the hook, rather
 * than silently English on a Kriolu page.
 */
export const extensionLabels: { current: EditorExtensionLabels } = {
  current: {
    glossaryPolicy: {
      must: "glossaryPolicy.must",
      should: "glossaryPolicy.should",
      avoid: "glossaryPolicy.avoid",
      prefer: "glossaryPolicy.prefer",
    },
    glossaryMissingInTarget: "glossaryPanel.missingInTarget",
    glossaryCompletionSection: "panels.glossary",
    tmPartial: "translationMemory.gutterPartial",
  },
};
