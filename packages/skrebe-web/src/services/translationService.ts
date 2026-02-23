import type { Variant } from '@/types';
import { buildRequestHeaders } from '@/lib/api-key-store';
import { extractRateLimitHeaders, type RateLimitInfo } from '@/lib/rate-limit-headers';

export type { RateLimitInfo } from '@/lib/rate-limit-headers';

export interface TranslationResult {
  translation: string;
  provider: string;
  rateLimit?: RateLimitInfo;
}

export async function translateToKriolu(
  text: string,
  variant: Variant = 'Sotavento'
): Promise<TranslationResult> {
  if (!text.trim()) {
    return { translation: '', provider: 'none' };
  }

  const response = await fetch('/api/translate', {
    method: 'POST',
    headers: buildRequestHeaders(),
    body: JSON.stringify({ text, variant }),
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error || 'Translation failed');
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
  variant: Variant = 'Sotavento'
): Promise<string> {
  const result = await translateToKriolu(text, variant);
  return result.translation;
}
