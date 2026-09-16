// @vitest-environment jsdom
/**
 * AnnotationTooltip tests.
 *
 * Covers the "Add to dictionary" affordance: the saved value must be the full
 * word containing the matched span (`data.word`), not the narrow fragment the
 * rule matched (`data.found`), falling back to `found` when `word` is absent.
 */

import { afterEach, describe, expect, it, vi } from "vitest";
import type { Annotation } from "@papia/text-core";
import { createTooltipDOM, type TooltipLabels } from "./AnnotationTooltip";
import { suggestionBridge } from "@/lib/editor/lint-decorations";

/**
 * Sentinel labels rather than a catalog: these tests prove the tooltip prints
 * what its caller hands it and nothing of its own. Which catalog supplies the
 * labels is `useLintTooltipLabels`'s concern, tested beside that hook.
 */
const LABELS: TooltipLabels = {
  suggestion: "L:suggestion",
  applyFix: "L:applyFix",
  addToDictionary: "L:addToDictionary",
  alternatives: "L:alternatives",
  loadingSuggestions: "L:loading",
  getAiAlternatives: "L:getAi",
  apply: "L:apply",
  sources: {
    tm: "L:tm",
    alupec: "L:alupec",
    glossary: "L:glossary",
    ai: "L:ai",
  },
};

function makeAnnotation(data: Annotation["data"]): Annotation {
  return {
    id: "test-anno",
    type: "alupec",
    severity: "warning",
    range: { side: "target", start: 16, end: 18 },
    message: "ALUPEC has no 'q' — use 'k' (or 'ku' before 'a'/'o')",
    rule_id: "ALUPEC_ORTHO_Q",
    data,
    createdAt: "2026-06-10T00:00:00.000Z",
  };
}

function clickAddToDictionary(el: HTMLElement): void {
  const btn = el.querySelector<HTMLButtonElement>(".cm-lint-tooltip-dict-btn");
  expect(btn).not.toBeNull();
  btn!.click();
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("createTooltipDOM — Add to dictionary", () => {
  it("adds the full word (data.word), not the matched fragment", () => {
    const spy = vi
      .spyOn(suggestionBridge, "addToWordList")
      .mockImplementation(() => {});

    const el = createTooltipDOM(
      makeAnnotation({ found: "qu", word: "Joaquim" }),
      LABELS
    );
    clickAddToDictionary(el);

    expect(spy).toHaveBeenCalledWith("Joaquim");
  });

  it("falls back to data.found when word is absent", () => {
    const spy = vi
      .spyOn(suggestionBridge, "addToWordList")
      .mockImplementation(() => {});

    const el = createTooltipDOM(makeAnnotation({ found: "qu" }), LABELS);
    clickAddToDictionary(el);

    expect(spy).toHaveBeenCalledWith("qu");
  });
});

/**
 * Spec 070 extraction gap, slice 7. The tooltip is vanilla DOM built inside a
 * CodeMirror `hoverTooltip`, where no hook can reach, so every label it prints
 * used to be an English literal — including the candidate source badge, via the
 * module-scope `SOURCE_LABELS` record.
 */
describe("createTooltipDOM — every label comes from the caller", () => {
  const ENGLISH = [
    "Suggestion:",
    "Apply fix",
    "Add to dictionary",
    "Alternatives",
    "Get AI alternatives",
    "Loading suggestions",
    "Memory",
    "Apply",
  ];

  function withCandidates(loading: boolean) {
    vi.spyOn(suggestionBridge, "getCandidates").mockReturnValue([
      { text: "kaza", source: "tm" },
    ]);
    vi.spyOn(suggestionBridge, "hasFetchedAI").mockReturnValue(false);
    vi.spyOn(suggestionBridge, "isLoading").mockReturnValue(loading);
  }

  it("prints the supplied labels and no English of its own", () => {
    withCandidates(false);
    const el = createTooltipDOM(
      makeAnnotation({ found: "casa", word: "casa", expected: "kaza" }),
      LABELS,
      vi.fn()
    );
    const text = el.textContent ?? "";

    for (const label of [
      LABELS.suggestion,
      LABELS.applyFix,
      LABELS.addToDictionary,
      LABELS.alternatives,
      LABELS.getAiAlternatives,
      LABELS.apply,
      LABELS.sources.tm,
    ]) {
      expect(text).toContain(label);
    }
    expect(ENGLISH.filter((s) => text.includes(s))).toEqual([]);
  });

  it("labels the in-flight AI request from the caller", () => {
    withCandidates(true);
    const el = createTooltipDOM(makeAnnotation({ found: "qu" }), LABELS);
    const button = el.querySelector(".cm-lint-tooltip-ai-btn");
    expect(button?.textContent).toBe(LABELS.loadingSuggestions);
  });

  /**
   * Stage 2 review: the post-fetch re-render reused the labels captured when
   * the tooltip opened, so a locale switch during an AI request rendered the
   * new candidate rows in the old language.
   */
  it("re-reads the bridge labels when an AI fetch lands", async () => {
    let resolveFetch!: () => void;
    vi.spyOn(suggestionBridge, "getCandidates").mockReturnValue([
      { text: "kaza", source: "tm" },
    ]);
    const fetched = vi
      .spyOn(suggestionBridge, "hasFetchedAI")
      .mockReturnValue(false);
    vi.spyOn(suggestionBridge, "isLoading").mockReturnValue(false);
    vi.spyOn(suggestionBridge, "requestAISuggestions").mockImplementation(
      () =>
        new Promise<void>((resolve) => {
          resolveFetch = resolve;
        })
    );
    const original = suggestionBridge.labels;
    const switched: TooltipLabels = {
      ...LABELS,
      apply: "L2:apply",
      sources: { ...LABELS.sources, tm: "L2:tm" },
    };

    const el = createTooltipDOM(makeAnnotation({ found: "qu" }), LABELS);
    document.body.appendChild(el);
    try {
      el.querySelector<HTMLButtonElement>(".cm-lint-tooltip-ai-btn")!.click();
      suggestionBridge.labels = switched;
      fetched.mockReturnValue(true);
      resolveFetch();
      await new Promise((r) => setTimeout(r, 0));

      expect(el.textContent).toContain("L2:tm");
      expect(el.textContent).toContain("L2:apply");
      expect(el.textContent).not.toContain("L:tm");
    } finally {
      el.remove();
      suggestionBridge.labels = original;
    }
  });
});
