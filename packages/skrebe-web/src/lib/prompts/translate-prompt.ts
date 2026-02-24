import type { Variant } from '@/types';
import type { GlossaryContext, UserWordContext } from './types';
import { ALUPEC_RULES_SUMMARY } from './alupec-rules';
import { TRANSLATION_EXAMPLES } from './examples';
import { formatGlossary, formatUserWords } from './glossary-formatter';

export interface TranslatePromptOptions {
  glossary?: GlossaryContext[];
  userWords?: UserWordContext[];
}

function buildPersonaSection(variant: Variant): string {
  return `You are a professional translator specializing in Cape Verdean Kriolu (Kabverdianu), ${variant} dialect.
Your task: translate the provided English/Portuguese text into ${variant} Kriolu.
Maintain the markdown formatting of the original text.
Only provide the translation, no extra commentary.`;
}

function buildRulesSection(): string {
  return ALUPEC_RULES_SUMMARY;
}

function buildExamplesSection(): string {
  const lines = TRANSLATION_EXAMPLES.map(
    (ex) => `English: ${ex.source}\nKriolu: ${ex.target}`
  );
  return `## Examples\n\n${lines.join('\n\n')}`;
}

/**
 * Build the system prompt for translation.
 * Contains persona, ALUPEC rules, and few-shot examples.
 * This part is stable to enable Gemini's implicit prompt caching.
 */
export function buildTranslateSystemPrompt(variant: Variant): string {
  return [
    buildPersonaSection(variant),
    buildRulesSection(),
    buildExamplesSection(),
  ].join('\n\n');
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
    sections.push(`## Glossary\n\n${glossaryText}`);
  }

  const userWordsText = formatUserWords(options?.userWords ?? []);
  if (userWordsText) {
    sections.push(
      `## Accepted Vocabulary\n\nThese words are valid Kriolu — do not flag or change them:\n${userWordsText}`
    );
  }

  sections.push(`## Text to Translate\n\n${text}`);

  return sections.join('\n\n');
}
