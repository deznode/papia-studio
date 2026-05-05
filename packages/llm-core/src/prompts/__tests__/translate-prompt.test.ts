import { describe, it, expect } from "vitest";
import {
  buildTranslateSystemPrompt,
  buildTranslateUserPrompt,
} from "../translate-prompt.js";

describe("buildTranslateSystemPrompt", () => {
  it("includes the variant", () => {
    const prompt = buildTranslateSystemPrompt("Sotavento");
    expect(prompt).toContain("Sotavento");
  });

  it("includes ALUPEC rules", () => {
    const prompt = buildTranslateSystemPrompt("Barlavento");
    expect(prompt).toContain("ALUPEC Orthography Rules");
    expect(prompt).toContain("Forbidden Characters");
    expect(prompt).toContain("Digraphs");
  });

  it("includes few-shot examples", () => {
    const prompt = buildTranslateSystemPrompt("Sotavento");
    expect(prompt).toContain("## Examples");
    expect(prompt).toContain("Mtu obrigadu pa bu djuda");
  });

  it("includes persona section", () => {
    const prompt = buildTranslateSystemPrompt("Sotavento");
    expect(prompt).toContain("professional translator");
    expect(prompt).toContain("Cape Verdean Kriolu");
  });

  it("instructs the model to preserve numerals verbatim", () => {
    const prompt = buildTranslateSystemPrompt("Sotavento");
    expect(prompt).toContain("Preserve numerals");
    expect(prompt).toContain("verbatim");
  });

  it("is deterministic (same input → same output)", () => {
    const a = buildTranslateSystemPrompt("Sotavento");
    const b = buildTranslateSystemPrompt("Sotavento");
    expect(a).toBe(b);
  });
});

describe("buildTranslateUserPrompt", () => {
  it("includes the text to translate", () => {
    const prompt = buildTranslateUserPrompt("Hello world");
    expect(prompt).toContain("Hello world");
    expect(prompt).toContain("<source_text>");
    expect(prompt).toContain("</source_text>");
  });

  it("includes glossary when provided", () => {
    const prompt = buildTranslateUserPrompt("Hello", {
      glossary: [{ source: "hello", targets: ["ola"], policy: "must" }],
    });
    expect(prompt).toContain("<glossary>");
    expect(prompt).toContain("</glossary>");
    expect(prompt).toContain('"hello" → ola');
  });

  it("includes user words when provided", () => {
    const prompt = buildTranslateUserPrompt("Hello", {
      userWords: [{ word: "txuba" }, { word: "djuda" }],
    });
    expect(prompt).toContain("<accepted_vocabulary>");
    expect(prompt).toContain("</accepted_vocabulary>");
    expect(prompt).toContain("txuba");
    expect(prompt).toContain("djuda");
  });

  it("omits glossary section when empty", () => {
    const prompt = buildTranslateUserPrompt("Hello", { glossary: [] });
    expect(prompt).not.toContain("<glossary>");
  });

  it("omits user words section when empty", () => {
    const prompt = buildTranslateUserPrompt("Hello", { userWords: [] });
    expect(prompt).not.toContain("<accepted_vocabulary>");
  });

  it("works with no options", () => {
    const prompt = buildTranslateUserPrompt("Hello");
    expect(prompt).toContain("Hello");
    expect(prompt).not.toContain("<glossary>");
    expect(prompt).not.toContain("<accepted_vocabulary>");
  });

  it("includes both glossary and user words when both provided", () => {
    const prompt = buildTranslateUserPrompt("Hello", {
      glossary: [{ source: "hello", targets: ["ola"], policy: "must" }],
      userWords: [{ word: "txuba" }],
    });
    expect(prompt).toContain("<glossary>");
    expect(prompt).toContain("<accepted_vocabulary>");
    expect(prompt).toContain("<source_text>");
  });
});
