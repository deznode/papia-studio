import type { SuggestionCandidate } from "@papia/text-core";
import type { Variant } from "@/types";
import type { AIProvider } from "@/lib/ai-providers";
import type { GlossaryContext, UserWordContext } from "@/lib/prompts";
import {
  extractRateLimitHeaders,
  type RateLimitInfo,
} from "@/lib/rate-limit-headers";
import { buildRequestHeaders } from "@/lib/api-key-store";

export interface SuggestRequest {
  text: string;
  context: string;
  sourceText: string;
  message: string;
  ruleId: string;
  variant: Variant;
  provider?: AIProvider;
  modelId?: string;
  glossary?: GlossaryContext[];
  userWords?: UserWordContext[];
}

export interface SuggestResult {
  candidates: SuggestionCandidate[];
  rateLimit?: RateLimitInfo;
}

interface SuggestResponse {
  candidates: { text: string; confidence?: number }[];
}

export async function fetchAISuggestions(
  request: SuggestRequest
): Promise<SuggestResult> {
  try {
    const response = await fetch("/api/suggest", {
      method: "POST",
      headers: buildRequestHeaders(request.provider, request.modelId),
      body: JSON.stringify(request),
    });

    if (!response.ok) {
      return { candidates: [], rateLimit: extractRateLimitHeaders(response) };
    }

    const data: SuggestResponse = await response.json();

    return {
      candidates: (data.candidates ?? []).map((c) => ({
        text: c.text,
        source: "ai" as const,
        confidence: c.confidence,
      })),
      rateLimit: extractRateLimitHeaders(response),
    };
  } catch {
    return { candidates: [] };
  }
}
