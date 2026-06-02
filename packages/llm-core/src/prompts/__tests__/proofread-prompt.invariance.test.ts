import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
import { describe, it, expect } from "vitest";
import { paragraphHash, paragraphId } from "@papia/text-core";
import { buildProofreadUserPrompt } from "../proofread-prompt.js";

const HERE = dirname(fileURLToPath(import.meta.url));
const BASELINE_FIXTURE = resolve(
  HERE,
  "..",
  "__fixtures__",
  "proofread-baseline.txt"
);

/**
 * ADR-0021 prompt-cache invariance regression for spec 050.
 *
 * The user prompt produced by `buildProofreadUserPrompt` MUST be byte-
 * identical to the committed fixture when called with the documented
 * baseline inputs (empty optional context, neutral register, skipStyle off,
 * single paragraph `BASELINE_TEST` at offset 0).
 *
 * Any change to the byte stream breaks the implicit Gemini prompt cache
 * across /api/proofread and /api/translate. Re-baselining is a deliberate
 * decision — update ADR-0021 + this fixture in the same PR.
 */
describe("proofread prompt invariance baseline", () => {
  it("renders byte-identical to __fixtures__/proofread-baseline.txt for the documented baseline inputs", async () => {
    const text = "BASELINE_TEST";
    const hash = await paragraphHash(text);
    const id = paragraphId({ hash, startOffset: 0 });

    const rendered = buildProofreadUserPrompt({
      paragraphs: [{ id, text, startOffset: 0 }],
      glossary: [],
      userWords: [],
      dictionary: [],
      ruleHints: [],
      register: "neutral",
      skipStyle: false,
    });

    const fixture = readFileSync(BASELINE_FIXTURE, "utf8");

    if (rendered !== fixture) {
      throw new Error(
        [
          "Proofread prompt invariance baseline broken.",
          "",
          "The rendered user prompt diverged from the committed fixture at",
          "  packages/llm-core/src/prompts/__fixtures__/proofread-baseline.txt",
          "",
          "This breaks implicit prompt-cache reuse across /api/proofread.",
          "See arkhe/specs/050-proofread-mode/api-contract.md § Invariance",
          "baseline and docs/adr/0021-glossary-dict-integration.md.",
          "",
          "If the change is deliberate, re-baseline by regenerating the",
          "fixture and updating ADR-0021 in the same PR.",
        ].join("\n")
      );
    }

    expect(rendered).toBe(fixture);
  });
});
