import type { Variant } from "@/types";
import type { GlossaryContext, UserWordContext } from "./types";
import { ALUPEC_RULES_SUMMARY } from "./alupec-rules";
import { SUGGESTION_EXAMPLES } from "./examples";
import { formatGlossary, formatUserWords } from "./glossary-formatter";

export interface SuggestPromptOptions {
  text: string;
  context: string;
  sourceText: string;
  message: string;
  ruleId: string;
  glossary?: GlossaryContext[];
  userWords?: UserWordContext[];
}

function buildPersonaSection(variant: Variant): string {
  return `You are an expert in Cape Verdean Kriolu (Kabverdianu) with deep knowledge of ALUPEC orthography.
Your task: given a flagged text span, its context, and the quality issue, suggest 2-3 alternative translations that fix the issue.

Dialect: ${variant}`;
}

function buildOutputFormatSection(): string {
  const example = SUGGESTION_EXAMPLES[0];
  const suggestion = example?.suggestion ?? "alternative";
  const confidence = example?.confidence ?? 0.9;
  return `## Output Format

Respond ONLY with a JSON array of objects, each with "text" (the alternative) and "confidence" (0.0-1.0).
Example: [{"text": "${suggestion}", "confidence": ${confidence}}]

Do NOT include any explanation, markdown, or text outside the JSON array.`;
}

/**
 * Build the system prompt for suggestions.
 * Contains persona, ALUPEC rules, and output format.
 * This part is stable to enable Gemini's implicit prompt caching.
 */
export function buildSuggestSystemPrompt(variant: Variant): string {
  return [
    buildPersonaSection(variant),
    ALUPEC_RULES_SUMMARY,
    buildOutputFormatSection(),
  ].join("\n\n");
}

/**
 * Build the user prompt for suggestions.
 * Contains dynamic context (glossary, user words) + the flagged text details.
 */
export function buildSuggestUserPrompt(options: SuggestPromptOptions): string {
  const sections: string[] = [];

  const glossaryText = formatGlossary(options.glossary ?? []);
  if (glossaryText) {
    sections.push(`## Glossary\n\n${glossaryText}`);
  }

  const userWordsText = formatUserWords(options.userWords ?? []);
  if (userWordsText) {
    sections.push(
      `## Accepted Vocabulary\n\nThese words are valid Kriolu — do not flag or change them:\n${userWordsText}`
    );
  }

  sections.push(`Flagged text: "${options.text}"
Context: "${options.context}"
Source (English): "${options.sourceText}"
Issue: ${options.message} (rule: ${options.ruleId})

Suggest 2-3 ALUPEC-compliant alternatives:`);

  return sections.join("\n\n");
}
