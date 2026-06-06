/**
 * AI adapters (spec 051, T-05 / FR-006) — exported ONLY via the `/ai` subpath.
 *
 * This is the single module allowed to import `@papia/llm-core`; the root (`.`)
 * entry must never reach it (NFR-1). Keeping the import here, plus tsup's
 * separate `/ai` entry, is what keeps the heavy LLM stack out of lint-only
 * consumers' graphs.
 *
 * The factories are **transport-based**: the caller injects the function that
 * actually performs the network/LLM call, and the factory contributes the
 * `@papia/llm-core`-backed shape mapping common to every consumer:
 *   - glossary: `@papia/text-core` `GlossaryEntry[]` → `@papia/llm-core`
 *     `GlossaryContext[]` (via `toGlossaryContext`)
 *   - suggest results → `@papia/text-core` `SuggestionCandidate[]`
 *
 * This serves both real v0.1 consumers from one seam:
 *   - skrebe-web injects a transport that POSTs to its `/api/translate` and
 *     suggest routes (T-18).
 *   - direct/node consumers inject a transport that calls `@papia/llm-core`
 *     (e.g. `suggest()`) with their own resolved API key.
 */

import { toGlossaryContext, type GlossaryContext } from "@papia/llm-core";
import type {
  DialectPreference,
  GlossaryEntry,
  SuggestionCandidate,
} from "@papia/text-core";
import type { TranslateAdapter, SuggestAdapter } from "../types";

/** Request handed to a translate transport after glossary normalization. */
export interface TranslateRequest {
  text: string;
  variant: DialectPreference;
  glossary: GlossaryContext[];
  signal?: AbortSignal;
}

/** Performs the actual translate call (HTTP route, `@papia/llm-core`, etc.). */
export type TranslateTransport = (
  req: TranslateRequest
) => Promise<{ translation: string }>;

/** Request handed to a suggest transport after glossary normalization. */
export interface SuggestRequest {
  text: string;
  variant: DialectPreference;
  glossary: GlossaryContext[];
  signal?: AbortSignal;
}

/**
 * Raw suggestion shape a transport returns — structurally compatible with
 * `@papia/llm-core`'s suggestion candidates. Typed inline (not imported by
 * name) so the package keeps zero references to the non-existent text-core
 * suggestion-result symbol (Q6 / T-04).
 */
export interface RawSuggestion {
  text: string;
  confidence?: number;
  rationale?: string;
}

/** Performs the actual suggest call (HTTP route, `@papia/llm-core`, etc.). */
export type SuggestTransport = (
  req: SuggestRequest
) => Promise<RawSuggestion[]>;

function toContexts(glossary: GlossaryEntry[] | undefined): GlossaryContext[] {
  return (glossary ?? []).map(toGlossaryContext);
}

/**
 * Build a {@link TranslateAdapter} from a transport. Normalizes the glossary to
 * `@papia/llm-core`'s lightweight `GlossaryContext` and unwraps the translation
 * string. The `signal` is forwarded so in-flight requests stay abortable.
 */
export function createTranslateAdapter(
  transport: TranslateTransport
): TranslateAdapter {
  return async (text, { variant, glossary, signal }) => {
    const { translation } = await transport({
      text,
      variant,
      glossary: toContexts(glossary),
      signal,
    });
    return translation;
  };
}

/**
 * Build a {@link SuggestAdapter} from a transport. Normalizes the glossary and
 * maps raw candidates to `@papia/text-core` `SuggestionCandidate[]`, tagging
 * `source: "ai"`. The `signal` is forwarded for abortability.
 */
export function createSuggestAdapter(
  transport: SuggestTransport
): SuggestAdapter {
  return async (text, { variant, glossary, signal }) => {
    const raw = await transport({
      text,
      variant,
      glossary: toContexts(glossary),
      signal,
    });
    return raw.map(
      (r): SuggestionCandidate => ({
        text: r.text,
        source: "ai",
        ...(r.confidence !== undefined && { confidence: r.confidence }),
      })
    );
  };
}
