/**
 * Minimal LLM provider abstraction used by `llm-core` consumers.
 *
 * Implementations wrap a vendor SDK and expose a single `generate` call that
 * accepts a system prompt + user prompt and returns a string completion.
 * Cancellation is supported via a standard `AbortSignal`.
 */
export interface LLMProvider {
  generate(system: string, user: string, signal?: AbortSignal): Promise<string>;
}
