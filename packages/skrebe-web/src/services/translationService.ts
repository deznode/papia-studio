import type { Variant } from "@/types";
import type { AIProvider } from "@/lib/ai-providers";
import type {
  DictionaryContext,
  GlossaryContext,
  UserWordContext,
} from "@/lib/prompts";
import { buildRequestHeaders } from "@/lib/api-key-store";
import {
  extractRateLimitHeaders,
  type RateLimitInfo,
} from "@/lib/rate-limit-headers";

export type { RateLimitInfo } from "@/lib/rate-limit-headers";

export interface TranslationResult {
  translation: string;
  provider: string;
  model?: string;
  rateLimit?: RateLimitInfo;
}

export interface TranslateOptions {
  provider?: AIProvider;
  modelId?: string;
  glossary?: GlossaryContext[];
  userWords?: UserWordContext[];
  /**
   * Opt-in per-user-collection translation context (spec-049 FR-005 / FR-006).
   * Caller MUST pre-sort by `Collection.createdAt` ASC so the server-side
   * `formatDictionaryContext` evicts NEWEST collections first when the
   * 1000-char budget is exceeded (Risk 5 in plan.md). An empty array is
   * omitted from the request body so the prompt builder stays byte-for-byte
   * identical to a no-dictionary call (Risk 7 — prompt-cache invariance).
   */
  dictionary?: DictionaryContext[];
}

export async function translateToKriolu(
  text: string,
  variant: Variant = "Sotavento",
  options?: TranslateOptions
): Promise<TranslationResult> {
  if (!text.trim()) {
    return { translation: "", provider: "none" };
  }

  const response = await fetch("/api/translate", {
    method: "POST",
    headers: buildRequestHeaders(options?.provider, options?.modelId),
    body: JSON.stringify({
      text,
      variant,
      ...(options?.glossary?.length && { glossary: options.glossary }),
      ...(options?.userWords?.length && { userWords: options.userWords }),
      ...(options?.dictionary?.length && { dictionary: options.dictionary }),
    }),
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error || "Translation failed");
  }

  const data = await response.json();
  return {
    ...data,
    rateLimit: extractRateLimitHeaders(response),
  };
}
