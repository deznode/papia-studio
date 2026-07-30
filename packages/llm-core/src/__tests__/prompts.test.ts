import { describe, expect, it } from "vitest";

import {
  buildSuggestSystemPrompt,
  buildTranslateSystemPrompt,
  formatGlossary,
  type GlossaryContext,
} from "../index.js";

describe("prompt builder snapshots", () => {
  it("buildTranslateSystemPrompt(Sotavento) is stable", () => {
    expect(buildTranslateSystemPrompt("Sotavento")).toMatchSnapshot();
  });

  it("buildTranslateSystemPrompt(Barlavento) is stable", () => {
    expect(buildTranslateSystemPrompt("Barlavento")).toMatchSnapshot();
  });

  it("buildSuggestSystemPrompt(Sotavento) is stable", () => {
    expect(buildSuggestSystemPrompt("Sotavento")).toMatchSnapshot();
  });

  it("formatGlossary with mixed policies is stable", () => {
    const entries: GlossaryContext[] = [
      { source: "thank you", targets: ["obrigadu"], policy: "must" },
      { source: "hello", targets: ["ola", "oi"], policy: "should" },
      {
        source: "porque",
        targets: ["pamodi"],
        policy: "avoid",
        context: "calque",
      },
    ];
    expect(formatGlossary(entries)).toMatchSnapshot();
  });
});
