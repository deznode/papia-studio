import type {
  DictionaryContext,
  GlossaryContext,
  UserWordContext,
} from "./types.js";
import { ALUPEC_RULES_SUMMARY } from "./alupec-rules.js";
import { TRANSLATION_EXAMPLES } from "./examples.js";
import {
  formatDictionaryContext,
  formatGlossary,
  formatUserWords,
} from "./glossary-formatter.js";

export interface TranslatePromptOptions {
  glossary?: GlossaryContext[];
  userWords?: UserWordContext[];
  /**
   * Opt-in per-user-collection translation context (spec-049 FR-006). Emitted
   * as `<dictionary_context>` BETWEEN `<accepted_vocabulary>` and
   * `<source_text>` when non-empty. Empty / nullish → block is omitted AND
   * the rest of the prompt is byte-for-byte identical to a no-dictionary call
   * (the prompt-cache invariance contract — Risk 7 in plan.md).
   */
  dictionary?: DictionaryContext[];
}

function buildPersonaSection(variant: string): string {
  return `You are a professional translator specializing in Cape Verdean Kriolu (Kabverdianu), ${variant} dialect.
Your task: translate the provided English/Portuguese text into ${variant} Kriolu.
Maintain the markdown formatting of the original text.
Preserve numerals (e.g. "25"), dates, URLs, code spans, and proper nouns verbatim — do not spell them out or translate them.
Translate only the content inside <source_text> tags.
Do not include any XML tags in your output.
Only provide the translation, no extra commentary.`;
}

function buildExamplesSection(): string {
  const lines = TRANSLATION_EXAMPLES.map(
    (ex) => `English: ${ex.source}\nKriolu: ${ex.target}`
  );
  return `## Examples\n\n${lines.join("\n\n")}`;
}

/**
 * Build the system prompt for translation.
 * Contains persona, ALUPEC rules, and few-shot examples.
 * This part is stable to enable Gemini's implicit prompt caching.
 */
export function buildTranslateSystemPrompt(variant: string): string {
  return [
    buildPersonaSection(variant),
    ALUPEC_RULES_SUMMARY,
    buildExamplesSection(),
  ].join("\n\n");
}

/**
 * Build the user prompt for translation.
 * Contains dynamic context (glossary, user words) + the text to translate.
 */
export function buildTranslateUserPrompt(
  text: string,
  options?: TranslatePromptOptions
): string {
  const sections: string[] = [];

  const glossaryText = formatGlossary(options?.glossary ?? []);
  if (glossaryText) {
    sections.push(`<glossary>\n${glossaryText}\n</glossary>`);
  }

  const userWordsText = formatUserWords(options?.userWords ?? []);
  if (userWordsText) {
    sections.push(
      `<accepted_vocabulary>\nThese words are valid Kriolu — do not flag or change them:\n${userWordsText}\n</accepted_vocabulary>`
    );
  }

  // Spec-049 FR-006: emit the per-collection translation context BETWEEN the
  // accepted-vocabulary block (if any) and the source text. The formatter
  // returns an empty string when `dictionary` is nullish or empty, which
  // skips the block entirely — load-bearing for prompt-cache invariance
  // (Risk 7): empty `dictionary` → byte-for-byte identical prompt to a
  // no-dictionary call.
  const dictionaryText = formatDictionaryContext(options?.dictionary ?? []);
  if (dictionaryText) {
    sections.push(
      `<dictionary_context>\nReference glosses from the user's opted-in dictionary collections (informational; the glossary block above wins on conflicts):\n${dictionaryText}\n</dictionary_context>`
    );
  }

  sections.push(`<source_text>\n${text}\n</source_text>`);

  return sections.join("\n\n");
}
