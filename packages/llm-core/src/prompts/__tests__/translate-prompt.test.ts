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

describe("buildTranslateUserPrompt — spec-049 <dictionary_context> block", () => {
  const SAMPLE_DICTIONARY = [
    {
      collection: "Fogo fieldwork",
      entries: [
        { headword: "txuba", pos: "noun" as const, english: "rain" },
        { headword: "djuda", pos: "verb" as const, english: "help" },
      ],
    },
  ];

  it("emits <dictionary_context> when dictionary is non-empty", () => {
    const prompt = buildTranslateUserPrompt("Hello", {
      dictionary: SAMPLE_DICTIONARY,
    });
    expect(prompt).toContain("<dictionary_context>");
    expect(prompt).toContain("</dictionary_context>");
    expect(prompt).toContain("Fogo fieldwork");
    expect(prompt).toContain("txuba");
    expect(prompt).toContain("djuda");
  });

  it("does NOT emit <dictionary_context> when dictionary is empty array", () => {
    const prompt = buildTranslateUserPrompt("Hello", { dictionary: [] });
    expect(prompt).not.toContain("<dictionary_context>");
  });

  it("does NOT emit <dictionary_context> when dictionary is omitted", () => {
    const prompt = buildTranslateUserPrompt("Hello");
    expect(prompt).not.toContain("<dictionary_context>");
  });

  it("places <dictionary_context> AFTER <accepted_vocabulary> and BEFORE <source_text>", () => {
    const prompt = buildTranslateUserPrompt("Hello", {
      glossary: [{ source: "hello", targets: ["ola"], policy: "must" }],
      userWords: [{ word: "txuba" }],
      dictionary: SAMPLE_DICTIONARY,
    });
    const glossaryIdx = prompt.indexOf("<glossary>");
    const acceptedIdx = prompt.indexOf("<accepted_vocabulary>");
    const dictionaryIdx = prompt.indexOf("<dictionary_context>");
    const sourceIdx = prompt.indexOf("<source_text>");
    expect(glossaryIdx).toBeGreaterThanOrEqual(0);
    expect(acceptedIdx).toBeGreaterThan(glossaryIdx);
    expect(dictionaryIdx).toBeGreaterThan(acceptedIdx);
    expect(sourceIdx).toBeGreaterThan(dictionaryIdx);
  });

  // ---- Risk 7: prompt-cache invariance ----

  it("RISK 7 — empty dictionary array yields byte-for-byte identical prompt to a no-dictionary call", () => {
    const a = buildTranslateUserPrompt("Hello world", { dictionary: [] });
    const b = buildTranslateUserPrompt("Hello world");
    expect(a).toBe(b);
  });

  it("RISK 7 — omitted dictionary key yields the same prompt with or without other options", () => {
    const withDict = buildTranslateUserPrompt("Hello", {
      glossary: [{ source: "hello", targets: ["ola"], policy: "must" }],
      userWords: [{ word: "txuba" }],
      dictionary: [],
    });
    const withoutDict = buildTranslateUserPrompt("Hello", {
      glossary: [{ source: "hello", targets: ["ola"], policy: "must" }],
      userWords: [{ word: "txuba" }],
    });
    expect(withDict).toBe(withoutDict);
  });

  it("RISK 7 — frozen baseline: pre-049 no-context prompt is byte-for-byte stable", () => {
    // This is the "any future prompt-builder edit that breaks empty-array
    // invariance fails CI fast" assertion. The exact string is the canonical
    // pre-049 shape (just <source_text>); any drift here forces the
    // contributor to explicitly own the cache-busting change.
    const prompt = buildTranslateUserPrompt("Hello world");
    expect(prompt).toBe("<source_text>\nHello world\n</source_text>");
  });
});
