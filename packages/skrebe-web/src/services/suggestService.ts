import type { SuggestionCandidate } from '@papia/text-core';
import type { Variant } from '@/types';
import type { RateLimitInfo } from '@/services/translationService';

export interface SuggestRequest {
  text: string;
  context: string;
  sourceText: string;
  message: string;
  ruleId: string;
  variant: Variant;
}

export interface SuggestResult {
  candidates: SuggestionCandidate[];
  rateLimit?: RateLimitInfo;
}

interface SuggestResponse {
  candidates: { text: string; confidence?: number }[];
}

function extractRateLimitHeaders(response: Response): RateLimitInfo | undefined {
  const remaining = response.headers.get('X-RateLimit-Remaining');
  const limit = response.headers.get('X-RateLimit-Limit');
  if (remaining !== null && limit !== null) {
    return { remaining: parseInt(remaining, 10), limit: parseInt(limit, 10) };
  }
  return undefined;
}

export async function fetchAISuggestions(
  request: SuggestRequest
): Promise<SuggestResult> {
  try {
    const response = await fetch('/api/suggest', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(request),
    });

    if (!response.ok) {
      return { candidates: [], rateLimit: extractRateLimitHeaders(response) };
    }

    const data: SuggestResponse = await response.json();

    return {
      candidates: (data.candidates ?? []).map((c) => ({
        text: c.text,
        source: 'ai' as const,
        confidence: c.confidence,
      })),
      rateLimit: extractRateLimitHeaders(response),
    };
  } catch {
    return { candidates: [] };
  }
}
