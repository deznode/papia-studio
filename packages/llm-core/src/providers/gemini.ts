import { GoogleGenerativeAI } from "@google/generative-ai";

import type { LLMProvider } from "./types.js";

// Kept equal to skrebe-web's `DEFAULT_GOOGLE_MODEL` (a skrebe-web test pins the
// two together). Google now serves the 2.5 family only to accounts that used it
// before, so a 2.5 default fails for anyone setting up with a new API key.
export const DEFAULT_GEMINI_MODEL = "gemini-3.1-flash-lite";

export interface GeminiProviderOptions {
  /** Sampling temperature (0–2). Defaults to 0.3 for stable suggestions. */
  temperature?: number;
  /** Top-K sampling. Pair with `temperature: 0` to lock variance for eval runs. */
  topK?: number;
  /** Maximum output tokens for a single completion. */
  maxOutputTokens?: number;
}

/**
 * Create a Google Gemini-backed `LLMProvider`.
 *
 * Uses the lightweight `@google/generative-ai` SDK directly (≈40KB) rather
 * than the Vercel AI SDK so consumers like the VS Code extension don't pay
 * for streaming/provider-abstraction overhead they don't need.
 *
 * @param apiKey  Google Generative AI API key (resolved by the caller).
 * @param model   Gemini model id. Defaults to {@link DEFAULT_GEMINI_MODEL}.
 * @param options Optional per-provider sampling defaults.
 */
export function createGeminiProvider(
  apiKey: string,
  model: string = DEFAULT_GEMINI_MODEL,
  options: GeminiProviderOptions = {}
): LLMProvider {
  if (!apiKey) {
    throw new Error("createGeminiProvider: apiKey is required");
  }

  const client = new GoogleGenerativeAI(apiKey);

  return {
    async generate(system, user, signal) {
      if (signal?.aborted) {
        throw toAbortError(signal);
      }

      const generativeModel = client.getGenerativeModel({
        model,
        systemInstruction: system,
        generationConfig: {
          temperature: options.temperature ?? 0.3,
          ...(options.topK !== undefined && { topK: options.topK }),
          ...(options.maxOutputTokens !== undefined && {
            maxOutputTokens: options.maxOutputTokens,
          }),
        },
      });

      const result = await generativeModel.generateContent(
        {
          contents: [{ role: "user", parts: [{ text: user }] }],
        },
        signal ? { signal } : undefined
      );

      return result.response.text();
    },
  };
}

function toAbortError(signal: AbortSignal): Error {
  const reason = signal.reason;
  if (reason instanceof Error) return reason;
  const error = new Error("Aborted");
  error.name = "AbortError";
  return error;
}
