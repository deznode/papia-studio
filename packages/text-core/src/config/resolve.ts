import type { AIProvider, PapiaConfig } from "./schema.js";

// Default env var names per provider — used when the config file does not
// specify an apiKey strategy. These match the SDK conventions used by
// `@ai-sdk/google`, `@ai-sdk/anthropic`, `@ai-sdk/openai` and the upstream
// provider docs, so a developer who has the key already exported (the common
// case) does not need to author a config file at all.
export const DEFAULT_API_KEY_ENV_VAR: Record<AIProvider, string> = {
  google: "GOOGLE_GENERATIVE_AI_API_KEY",
  anthropic: "ANTHROPIC_API_KEY",
  openai: "OPENAI_API_KEY",
} as const;

export interface ApiKeyResolverDeps {
  getEnv: (name: string) => string | undefined;
  getKeychain?: (params: {
    service: string;
    account: string;
  }) => Promise<string | undefined> | string | undefined;
}

// Resolves the API key for a config according to its declared sourcing
// strategy. text-core ships no fs or keychain bindings — surfaces inject
// `getEnv` (and optionally `getKeychain`) so this stays browser-safe.
//
// Precedence:
//   1. `config.apiKey.literal` — verbatim value from the config file
//   2. `config.apiKey.envVar` — environment variable named by the config
//   3. `config.apiKey.keychain` — OS keychain lookup (requires getKeychain)
//   4. Fallback: provider's default env var (e.g. GOOGLE_GENERATIVE_AI_API_KEY)
//
// Returns `undefined` when no strategy yields a key.
export async function resolveApiKey(
  config: PapiaConfig,
  deps: ApiKeyResolverDeps,
): Promise<string | undefined> {
  const { apiKey, aiProvider } = config;

  if (apiKey) {
    if ("literal" in apiKey) return apiKey.literal;
    if ("envVar" in apiKey) return deps.getEnv(apiKey.envVar);
    if ("keychain" in apiKey) {
      if (!deps.getKeychain) return undefined;
      return await deps.getKeychain(apiKey.keychain);
    }
  }

  if (aiProvider) {
    const envVar = DEFAULT_API_KEY_ENV_VAR[aiProvider];
    if (envVar) return deps.getEnv(envVar);
  }

  return undefined;
}
