import type { Variant } from "@/types";

export interface RateLimitInfo {
  remaining: number;
  limit: number;
}

export interface TranslationResult {
  translation: string;
  provider: string;
  rateLimit?: RateLimitInfo;
}

function extractRateLimitHeaders(response: Response): RateLimitInfo | undefined {
  const remaining = response.headers.get("X-RateLimit-Remaining");
  const limit = response.headers.get("X-RateLimit-Limit");
  if (remaining !== null && limit !== null) {
    return { remaining: parseInt(remaining, 10), limit: parseInt(limit, 10) };
  }
  return undefined;
}

export async function translateToKriolu(
  text: string,
  variant: Variant = "Sotavento"
): Promise<TranslationResult> {
  if (!text.trim()) {
    return { translation: "", provider: "none" };
  }

  const response = await fetch("/api/translate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text, variant }),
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

/** @deprecated Use `translateToKriolu` instead */
export async function getKrioluTranslation(
  text: string,
  variant: Variant = "Sotavento"
): Promise<string> {
  const result = await translateToKriolu(text, variant);
  return result.translation;
}
