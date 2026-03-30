import type { Variant } from "@/types";
import type { AIProvider } from "@/lib/ai-providers";
import type { GlossaryContext, UserWordContext } from "@/lib/prompts";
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
