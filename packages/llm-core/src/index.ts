export type {
  GlossaryContext,
  UserWordContext,
  DictionaryContext,
  DictionaryContextEntry,
} from "./prompts/types.js";
export { toGlossaryContext, toUserWordContext } from "./prompts/types.js";
export {
  formatGlossary,
  formatUserWords,
  formatDictionaryContext,
  DICTIONARY_CONTEXT_CHAR_LIMIT,
} from "./prompts/glossary-formatter.js";
export {
  buildTranslateSystemPrompt,
  buildTranslateUserPrompt,
  type TranslatePromptOptions,
} from "./prompts/translate-prompt.js";
export {
  buildSuggestSystemPrompt,
  buildSuggestUserPrompt,
  type SuggestPromptOptions,
} from "./prompts/suggest-prompt.js";
export {
  buildProofreadSystemPrompt,
  buildProofreadUserPrompt,
  type ProofreadPromptOptions,
  type ProofreadParagraphInput,
  type ProofreadRuleHint,
  type ProofreadRegister,
  type ProofreadVariant,
} from "./prompts/proofread-prompt.js";
export {
  PROOFREAD_CATEGORIES,
  proofreadCategorySchema,
  proofreadProposalSchema,
  proofreadResponseSchema,
  type ProofreadCategory,
  type ProofreadProposal,
  type ProofreadResponse,
} from "./prompts/proofread-schema.js";

export type { LLMProvider } from "./providers/types.js";
export {
  createGeminiProvider,
  DEFAULT_GEMINI_MODEL,
  type GeminiProviderOptions,
} from "./providers/gemini.js";

export { suggest, parseSuggestions } from "./suggest.js";
export type { SuggestOptions, SuggestionResult } from "./types.js";
