import { describe, it, expect } from "vitest";
import {
  buildSuggestSystemPrompt,
  buildSuggestUserPrompt,
} from "../suggest-prompt.js";

describe("buildSuggestSystemPrompt", () => {
  it("includes the variant", () => {
    const prompt = buildSuggestSystemPrompt("Sotavento");
    expect(prompt).toContain("Sotavento");
  });

  it("includes ALUPEC rules", () => {
    const prompt = buildSuggestSystemPrompt("Barlavento");
    expect(prompt).toContain("ALUPEC Orthography Rules");
  });

  it("includes JSON output format instructions", () => {
    const prompt = buildSuggestSystemPrompt("Sotavento");
    expect(prompt).toContain("JSON array");
    expect(prompt).toContain('"text"');
    expect(prompt).toContain('"confidence"');
  });

  it("is deterministic", () => {
    const a = buildSuggestSystemPrompt("Sotavento");
    const b = buildSuggestSystemPrompt("Sotavento");
    expect(a).toBe(b);
  });
});

describe("buildSuggestUserPrompt", () => {
  const baseOptions = {
    text: "tch",
    context: "e tchu di kel",
    sourceText: "he said that",
    message: 'Use ALUPEC digraph "tx" instead of "tch"',
    ruleId: "ALUPEC_DIGRAPH_TX",
  };

  it("includes flagged text and context", () => {
    const prompt = buildSuggestUserPrompt(baseOptions);
    expect(prompt).toContain('Flagged text: "tch"');
    expect(prompt).toContain('Context: "e tchu di kel"');
    expect(prompt).toContain('Source (English): "he said that"');
    expect(prompt).toContain("ALUPEC_DIGRAPH_TX");
  });

  it("includes glossary when provided", () => {
    const prompt = buildSuggestUserPrompt({
      ...baseOptions,
      glossary: [
        { source: "thank you", targets: ["obrigadu"], policy: "must" },
      ],
    });
    expect(prompt).toContain("## Glossary");
    expect(prompt).toContain('"thank you" → obrigadu');
  });

  it("includes user words when provided", () => {
    const prompt = buildSuggestUserPrompt({
      ...baseOptions,
      userWords: [{ word: "txuba" }],
    });
    expect(prompt).toContain("## Accepted Vocabulary");
    expect(prompt).toContain("txuba");
  });

  it("omits glossary/user words sections when absent", () => {
    const prompt = buildSuggestUserPrompt(baseOptions);
    expect(prompt).not.toContain("## Glossary");
    expect(prompt).not.toContain("## Accepted Vocabulary");
  });

  it("preserves suggest-specific request text at the end", () => {
    const prompt = buildSuggestUserPrompt(baseOptions);
    expect(prompt).toContain("Suggest 2-3 ALUPEC-compliant alternatives:");
  });
});
