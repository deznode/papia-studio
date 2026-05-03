import type { LLMProvider } from "./providers/types.js";
import { createGeminiProvider } from "./providers/gemini.js";
import {
  buildSuggestSystemPrompt,
  buildSuggestUserPrompt,
} from "./prompts/suggest-prompt.js";
import type { SuggestOptions, SuggestionResult } from "./types.js";

/**
 * Generate ALUPEC-aware replacement candidates for a flagged Kriolu word/phrase.
 *
 * Builds a Gemini provider using {@link createGeminiProvider}, calls the
 * shared system + user prompt builders, and parses the JSON response into
 * a list of {@link SuggestionResult}s.
 *
 * @throws if `apiKey` is missing.
 * @throws AbortError if `signal` is cancelled.
 */
export async function suggest(
  opts: SuggestOptions,
  providerOverride?: LLMProvider,
): Promise<SuggestionResult[]> {
  if (!opts.apiKey && !providerOverride) {
    throw new Error("suggest: apiKey is required");
  }

  const provider =
    providerOverride ?? createGeminiProvider(opts.apiKey, opts.model);

  const system = buildSuggestSystemPrompt(opts.variant);
  const user = buildSuggestUserPrompt({
    text: opts.text,
    context: opts.context ?? opts.text,
    sourceText: opts.sourceText ?? opts.text,
    message: opts.message ?? "ALUPEC orthography violation",
    ruleId: opts.ruleId ?? "",
    glossary: opts.glossary,
    userWords: opts.userWords?.map((word) => ({ word })),
  });

  const raw = await provider.generate(system, user, opts.signal);
  return parseSuggestions(raw);
}

/**
 * Parse the LLM response into validated suggestion candidates.
 *
 * Tries strict JSON-array first; on failure, falls back to extracting
 * a JSON array embedded inside other text (handles markdown code fences
 * the model occasionally adds despite the prompt forbidding them).
 *
 * Returns an empty array if no candidates can be recovered.
 */
export function parseSuggestions(raw: string): SuggestionResult[] {
  const trimmed = raw.trim();
  if (!trimmed) return [];

  const candidates = tryParseArray(trimmed) ?? extractEmbeddedArray(trimmed);
  if (!candidates) return [];

  return candidates
    .map((c): SuggestionResult | null => {
      if (!c || typeof c !== "object") return null;
      const record = c as Record<string, unknown>;
      const text = typeof record.text === "string" ? record.text : "";
      if (!text) return null;
      const result: SuggestionResult = { text };
      if (typeof record.confidence === "number") {
        result.confidence = record.confidence;
      }
      if (typeof record.rationale === "string" && record.rationale) {
        result.rationale = record.rationale;
      }
      return result;
    })
    .filter((c): c is SuggestionResult => c !== null);
}

function tryParseArray(input: string): unknown[] | null {
  try {
    const parsed = JSON.parse(input);
    return Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

function extractEmbeddedArray(input: string): unknown[] | null {
  const start = input.indexOf("[");
  const end = input.lastIndexOf("]");
  if (start < 0 || end <= start) return null;
  return tryParseArray(input.slice(start, end + 1));
}
