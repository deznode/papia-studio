import { describe, it, expect } from "vitest";
import {
  buildProofreadSystemPrompt,
  buildProofreadUserPrompt,
  type ProofreadParagraphInput,
} from "../proofread-prompt.js";
import { buildTranslateUserPrompt } from "../translate-prompt.js";

const PARAGRAPH: ProofreadParagraphInput = {
  id: "abc12345:0",
  text: "Mas kel kasa é grandi.",
  startOffset: 0,
};

describe("buildProofreadSystemPrompt", () => {
  it("includes ALUPEC reviewer persona", () => {
    const prompt = buildProofreadSystemPrompt("neutral");
    expect(prompt).toContain("ALUPEC reviewer");
    expect(prompt).toContain("Cape Verdean Kriolu");
  });

  it("includes ALUPEC rules summary", () => {
    const prompt = buildProofreadSystemPrompt("neutral");
    expect(prompt).toContain("ALUPEC Orthography Rules");
    expect(prompt).toContain("Forbidden Characters");
    expect(prompt).toContain("Digraphs");
  });

  it("includes the category contract for all four categories", () => {
    const prompt = buildProofreadSystemPrompt("neutral");
    expect(prompt).toContain("orthography");
    expect(prompt).toContain("glossary");
    expect(prompt).toContain("style");
    expect(prompt).toContain("register");
    expect(prompt).toContain("Category contract");
  });

  it("documents the skip_style_rewrites honoring rule explicitly", () => {
    const prompt = buildProofreadSystemPrompt("neutral");
    expect(prompt).toContain("skip_style_rewrites: true");
    expect(prompt).toMatch(
      /do NOT emit proposals whose ONLY category is `style`/
    );
  });

  it("documents the register=neutral honoring rule explicitly", () => {
    const prompt = buildProofreadSystemPrompt("neutral");
    expect(prompt).toContain("register: neutral");
    expect(prompt).toMatch(
      /do NOT emit proposals whose ONLY category is `register`/
    );
  });

  it("instructs the model that `before` must be verbatim", () => {
    const prompt = buildProofreadSystemPrompt("neutral");
    expect(prompt).toMatch(/`before` MUST be the request paragraph's text/);
    expect(prompt).toContain("character-identical");
  });

  it("instructs Markdown + numerals preservation", () => {
    const prompt = buildProofreadSystemPrompt("neutral");
    expect(prompt).toContain("Markdown");
    expect(prompt).toContain("numerals");
  });

  it("is deterministic across calls with the same variant", () => {
    expect(buildProofreadSystemPrompt("neutral")).toBe(
      buildProofreadSystemPrompt("neutral")
    );
  });
});

describe("buildProofreadUserPrompt — envelope shape", () => {
  it("emits options + paragraphs even with no optional context", () => {
    const prompt = buildProofreadUserPrompt({ paragraphs: [PARAGRAPH] });
    expect(prompt).toContain("<options>");
    expect(prompt).toContain("<paragraphs>");
    expect(prompt).toContain("</paragraphs>");
  });

  it("omits empty glossary block entirely", () => {
    const prompt = buildProofreadUserPrompt({ paragraphs: [PARAGRAPH] });
    expect(prompt).not.toContain("<glossary>");
  });

  it("omits empty accepted_vocabulary block entirely", () => {
    const prompt = buildProofreadUserPrompt({ paragraphs: [PARAGRAPH] });
    expect(prompt).not.toContain("<accepted_vocabulary>");
  });

  it("omits empty dictionary_context block entirely", () => {
    const prompt = buildProofreadUserPrompt({ paragraphs: [PARAGRAPH] });
    expect(prompt).not.toContain("<dictionary_context>");
  });

  it("omits empty rule_hints block entirely", () => {
    const prompt = buildProofreadUserPrompt({ paragraphs: [PARAGRAPH] });
    expect(prompt).not.toContain("<rule_hints>");
  });

  it("emits blocks in declared order: glossary → accepted_vocabulary → dictionary_context → options → rule_hints → paragraphs", () => {
    const prompt = buildProofreadUserPrompt({
      paragraphs: [PARAGRAPH],
      glossary: [{ source: "hello", targets: ["ola"], policy: "must" }],
      userWords: [{ word: "kasa" }],
      dictionary: [
        {
          collection: "Peace Corps",
          entries: [{ headword: "kasa", english: "house" }],
        },
      ],
      ruleHints: [
        {
          paragraphId: PARAGRAPH.id,
          ruleId: "ALUPEC_CALQUE_MAS",
          severity: "error",
          span: { start: 0, end: 3 },
          message: "calque",
        },
      ],
    });
    const order = [
      "<glossary>",
      "<accepted_vocabulary>",
      "<dictionary_context>",
      "<options>",
      "<rule_hints>",
      "<paragraphs>",
    ];
    let lastIndex = -1;
    for (const tag of order) {
      const idx = prompt.indexOf(tag);
      expect(
        idx,
        `expected ${tag} after position ${lastIndex}`
      ).toBeGreaterThan(lastIndex);
      lastIndex = idx;
    }
  });

  it("emits options with the declared default values when omitted", () => {
    const prompt = buildProofreadUserPrompt({ paragraphs: [PARAGRAPH] });
    expect(prompt).toContain(
      "<options>\nregister: neutral\nskip_style_rewrites: false\n</options>"
    );
  });

  it("reflects per-run register in <options>", () => {
    const prompt = buildProofreadUserPrompt({
      paragraphs: [PARAGRAPH],
      register: "formal",
    });
    expect(prompt).toContain("register: formal");
  });

  it("reflects skipStyle in <options>", () => {
    const prompt = buildProofreadUserPrompt({
      paragraphs: [PARAGRAPH],
      skipStyle: true,
    });
    expect(prompt).toContain("skip_style_rewrites: true");
  });

  it("emits each paragraph as <paragraph id=… offset=…>…</paragraph>", () => {
    const prompt = buildProofreadUserPrompt({ paragraphs: [PARAGRAPH] });
    expect(prompt).toContain(
      `<paragraph id="${PARAGRAPH.id}" offset="${PARAGRAPH.startOffset}">\n${PARAGRAPH.text}\n</paragraph>`
    );
  });

  it("emits multiple paragraphs in input order, one per line", () => {
    const a: ProofreadParagraphInput = {
      id: "aaa:0",
      text: "First.",
      startOffset: 0,
    };
    const b: ProofreadParagraphInput = {
      id: "bbb:7",
      text: "Second.",
      startOffset: 7,
    };
    const prompt = buildProofreadUserPrompt({ paragraphs: [a, b] });
    expect(prompt.indexOf("First.")).toBeLessThan(prompt.indexOf("Second."));
    expect(prompt).toContain(
      `<paragraph id="aaa:0" offset="0">\nFirst.\n</paragraph>`
    );
    expect(prompt).toContain(
      `<paragraph id="bbb:7" offset="7">\nSecond.\n</paragraph>`
    );
  });

  it("emits rule_hints as fixed-shape rows", () => {
    const prompt = buildProofreadUserPrompt({
      paragraphs: [PARAGRAPH],
      ruleHints: [
        {
          paragraphId: "abc12345:0",
          ruleId: "ALUPEC_CALQUE_MAS",
          severity: "error",
          span: { start: 0, end: 3 },
          message: "Use 'ma'",
        },
      ],
    });
    expect(prompt).toContain(
      "<rule_hints>\nabc12345:0 ALUPEC_CALQUE_MAS error 0 3 Use 'ma'\n</rule_hints>"
    );
  });

  it("preserves Markdown inside paragraph text (does not normalize)", () => {
    const md: ProofreadParagraphInput = {
      id: "md:0",
      text: "# Heading\n\n- item one\n- item two",
      startOffset: 0,
    };
    const prompt = buildProofreadUserPrompt({ paragraphs: [md] });
    expect(prompt).toContain("# Heading\n\n- item one\n- item two");
  });

  it("is deterministic across calls with the same inputs", () => {
    const a = buildProofreadUserPrompt({ paragraphs: [PARAGRAPH] });
    const b = buildProofreadUserPrompt({ paragraphs: [PARAGRAPH] });
    expect(a).toBe(b);
  });
});

describe("buildProofreadUserPrompt — cache-reuse alignment with translate", () => {
  // ADR-0021: <glossary>, <accepted_vocabulary>, and <dictionary_context>
  // must render byte-for-byte identical to /api/translate so Gemini's
  // implicit prompt cache reuses those token prefixes across routes.

  const GLOSSARY = [
    { source: "house", targets: ["kasa"], policy: "must" as const },
  ];
  const USER_WORDS = [{ word: "forninya" }];
  const DICTIONARY = [
    {
      collection: "Peace Corps",
      entries: [{ headword: "kasa", english: "house" }],
    },
  ];

  function extractBlock(prompt: string, tag: string): string {
    const open = `<${tag}>`;
    const close = `</${tag}>`;
    const start = prompt.indexOf(open);
    const end = prompt.indexOf(close);
    expect(start, `expected <${tag}> in prompt`).toBeGreaterThan(-1);
    expect(end, `expected </${tag}> in prompt`).toBeGreaterThan(start);
    return prompt.slice(start, end + close.length);
  }

  it("emits an identical <glossary> block to /api/translate", () => {
    const translate = buildTranslateUserPrompt("Hello", { glossary: GLOSSARY });
    const proofread = buildProofreadUserPrompt({
      paragraphs: [PARAGRAPH],
      glossary: GLOSSARY,
    });
    expect(extractBlock(proofread, "glossary")).toBe(
      extractBlock(translate, "glossary")
    );
  });

  it("emits an identical <accepted_vocabulary> block to /api/translate", () => {
    const translate = buildTranslateUserPrompt("Hello", {
      userWords: USER_WORDS,
    });
    const proofread = buildProofreadUserPrompt({
      paragraphs: [PARAGRAPH],
      userWords: USER_WORDS,
    });
    expect(extractBlock(proofread, "accepted_vocabulary")).toBe(
      extractBlock(translate, "accepted_vocabulary")
    );
  });

  it("emits an identical <dictionary_context> block to /api/translate", () => {
    const translate = buildTranslateUserPrompt("Hello", {
      dictionary: DICTIONARY,
    });
    const proofread = buildProofreadUserPrompt({
      paragraphs: [PARAGRAPH],
      dictionary: DICTIONARY,
    });
    expect(extractBlock(proofread, "dictionary_context")).toBe(
      extractBlock(translate, "dictionary_context")
    );
  });
});
