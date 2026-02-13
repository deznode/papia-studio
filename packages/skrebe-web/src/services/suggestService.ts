import type { SuggestionCandidate } from "@papia/text-core";
import type { Variant } from "@/types";

export interface SuggestRequest {
  text: string;
  context: string;
  sourceText: string;
  message: string;
  ruleId: string;
  variant: Variant;
}

interface SuggestResponse {
  candidates: { text: string; confidence?: number }[];
}

export async function fetchAISuggestions(
  request: SuggestRequest
): Promise<SuggestionCandidate[]> {
  try {
    const response = await fetch("/api/suggest", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(request),
    });

    if (!response.ok) {
      return [];
    }

    const data: SuggestResponse = await response.json();

    return (data.candidates ?? []).map((c) => ({
      text: c.text,
      source: "ai" as const,
      confidence: c.confidence,
    }));
  } catch {
    return [];
  }
}
