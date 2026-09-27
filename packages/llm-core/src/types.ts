import type { DialectPreference } from "@papia/text-core";

import type { GlossaryContext, UserWordContext } from "./prompts/types.js";

/** Inputs to {@link suggest} for generating ALUPEC-aware replacement candidates. */
export interface SuggestOptions {
  /** Word or phrase to suggest replacements for. */
  text: string;
  /** Always `"en"` in v0. */
  sourceLanguage: "en";
  /** Always `"kv"` (Cape Verdean Kriolu) in v0. */
  targetLanguage: "kv";
  /** Dialect preference re-exported from `@papia/text-core`. */
  variant: DialectPreference;
  /** Active glossary entries to ground the suggestion. */
  glossary: GlossaryContext[];
  /** User-accepted vocabulary the LLM must not flag or alter. */
  userWords?: UserWordContext[];
  /** Surrounding text snippet (defaults to `text` when not provided). */
  context?: string;
  /** Original-language source text when available (defaults to `text`). */
  sourceText?: string;
  /** Diagnostic message that triggered the suggestion. */
  message?: string;
  /** Linter rule id that produced the diagnostic. */
  ruleId?: string;
  /** Google Generative AI API key (resolved upstream). */
  apiKey: string;
  /** Optional Gemini model id (defaults to `DEFAULT_GEMINI_MODEL`). */
  model?: string;
  /** Cancellation signal propagated to the underlying provider. */
  signal?: AbortSignal;
}

/** A single candidate replacement returned by {@link suggest}. */
export interface SuggestionResult {
  text: string;
  confidence?: number;
  rationale?: string;
}

export type { GlossaryContext, UserWordContext };
