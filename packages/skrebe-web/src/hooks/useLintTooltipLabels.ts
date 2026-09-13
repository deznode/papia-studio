"use client";

import { useEffect } from "react";
import { useTranslations } from "next-intl";
import { suggestionBridge } from "@/lib/editor/lint-decorations";

/**
 * Resolves the lint hover tooltip's copy and parks it on `suggestionBridge`.
 *
 * The tooltip is vanilla DOM built inside a CodeMirror `hoverTooltip`, so it
 * reads its labels the same way it already reads candidates: from the bridge
 * the editor page keeps current. Kept out of `useSuggestions`, which is
 * locale-free and tested without an intl provider.
 *
 * `t` changes identity with the locale, so a locale switch re-resolves every
 * label; the next tooltip opened reads the new values.
 */
export function useLintTooltipLabels(): void {
  const t = useTranslations("issues");

  useEffect(() => {
    suggestionBridge.labels = {
      suggestion: t("tooltipSuggestion"),
      applyFix: t("tooltipApplyFix"),
      addToDictionary: t("addToDictionary"),
      alternatives: t("tooltipAlternatives"),
      loadingSuggestions: t("loadingSuggestions"),
      getAiAlternatives: t("tooltipGetAiAlternatives"),
      apply: t("apply"),
      sources: {
        tm: t("sources.tm"),
        alupec: t("sources.alupec"),
        glossary: t("sources.glossary"),
        ai: t("sources.ai"),
      },
    };
  }, [t]);
}
