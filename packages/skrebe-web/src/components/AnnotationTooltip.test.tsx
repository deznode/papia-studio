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
import { createTooltipDOM } from "./AnnotationTooltip";
import { suggestionBridge } from "@/lib/editor/lint-decorations";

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
      makeAnnotation({ found: "qu", word: "Joaquim" })
    );
    clickAddToDictionary(el);

    expect(spy).toHaveBeenCalledWith("Joaquim");
  });

  it("falls back to data.found when word is absent", () => {
    const spy = vi
      .spyOn(suggestionBridge, "addToWordList")
      .mockImplementation(() => {});

    const el = createTooltipDOM(makeAnnotation({ found: "qu" }));
    clickAddToDictionary(el);

    expect(spy).toHaveBeenCalledWith("qu");
  });
});
