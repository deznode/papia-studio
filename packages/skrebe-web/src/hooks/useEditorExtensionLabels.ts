"use client";

import { useLayoutEffect } from "react";
import { useTranslations } from "next-intl";
import {
  extensionLabels,
  type EditorExtensionLabels,
} from "@/lib/editor/extension-labels";

/**
 * Resolves the glossary tooltip, glossary autocomplete, and TM gutter copy
 * and parks it on `extensionLabels` — the sibling of `useLintTooltipLabels`
 * for the extensions that are not the lint tooltip.
 *
 * A **layout** effect, and that is load-bearing. Passive effects run
 * child-first, so the `Editor` beneath the page would dispatch its TM gutter
 * decorations — baking each tooltip into a marker — in its own `useEffect`
 * before a page-level `useEffect` had written anything. Every layout effect in
 * a commit runs before any passive effect, so this one lands first.
 *
 * `t` changes identity with the locale, so a locale switch re-resolves every
 * label; the next tooltip or completion list built reads the new values.
 */
export function useEditorExtensionLabels(): void {
  const tPolicy = useTranslations("glossaryPolicy");
  const tGlossary = useTranslations("glossaryPanel");
  const tPanels = useTranslations("panels");
  const tTm = useTranslations("translationMemory");

  useLayoutEffect(() => {
    const labels: EditorExtensionLabels = {
      glossaryPolicy: {
        must: tPolicy("must"),
        should: tPolicy("should"),
        avoid: tPolicy("avoid"),
        prefer: tPolicy("prefer"),
      },
      glossaryMissingInTarget: tGlossary("missingInTarget"),
      glossaryCompletionSection: tPanels("glossary"),
      tmPartial: tTm("gutterPartial"),
    };
    extensionLabels.current = labels;
  }, [tPolicy, tGlossary, tPanels, tTm]);
}
