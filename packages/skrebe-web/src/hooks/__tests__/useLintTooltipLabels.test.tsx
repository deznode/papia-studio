// @vitest-environment jsdom
/**
 * Spec 070 extraction gap, slice 7 — the lint hover tooltip's labels.
 *
 * `createTooltipDOM` runs inside CodeMirror, out of reach of any hook, so the
 * editor page resolves the labels through this hook and parks them on the same
 * `suggestionBridge` the tooltip already reads candidates from.
 */
import type { ReactNode } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { renderHook } from "@testing-library/react";
import { CATALOGS, IntlHarness } from "@/test/intl";
import type { Locale } from "@/i18n/routing";
import { suggestionBridge } from "@/lib/editor/lint-decorations";
import { useLintTooltipLabels } from "../useLintTooltipLabels";

function wrapper(locale: Locale) {
  return function LocaleWrapper({ children }: { children: ReactNode }) {
    return <IntlHarness locale={locale}>{children}</IntlHarness>;
  };
}

// The bridge is module state. Snapshot the defaults at load and restore them
// after every case, so no case depends on running before another.
const DEFAULT_LABELS = structuredClone(suggestionBridge.labels);

afterEach(() => {
  suggestionBridge.labels = structuredClone(DEFAULT_LABELS);
});

describe("useLintTooltipLabels", () => {
  it("starts from key paths, never from English", () => {
    // A tooltip opened before the page wires the bridge shows what next-intl
    // shows for a missing message — visibly wrong, never silently English.
    expect(suggestionBridge.labels.applyFix).toBe("issues.tooltipApplyFix");
    expect(suggestionBridge.labels.sources.tm).toBe("issues.sources.tm");
  });

  it("fills the bridge from the Kriolu catalog", () => {
    renderHook(() => useLintTooltipLabels(), { wrapper: wrapper("kea") });
    const { issues } = CATALOGS.kea;
    expect(suggestionBridge.labels).toEqual({
      suggestion: issues.tooltipSuggestion,
      applyFix: issues.tooltipApplyFix,
      addToDictionary: issues.addToDictionary,
      alternatives: issues.tooltipAlternatives,
      loadingSuggestions: issues.loadingSuggestions,
      getAiAlternatives: issues.tooltipGetAiAlternatives,
      apply: issues.apply,
      sources: issues.sources,
    });
  });

  it("follows the locale it is rendered under", () => {
    renderHook(() => useLintTooltipLabels(), { wrapper: wrapper("en") });
    expect(suggestionBridge.labels.applyFix).toBe("Apply fix");
    expect(suggestionBridge.labels.sources.tm).toBe("Memory");
  });
});
