export type AIProvider = "google" | "anthropic" | "openai";

export interface ProviderConfig {
  name: string;
  defaultModel: string;
  models: { id: string; label: string }[];
  keyPattern: RegExp;
  keyPlaceholder: string;
  keyUrl: string;
  hasServerKey: boolean;
}

// Server-funded Google default — every non-BYOK request is forced onto this
// model in model-factory.ts, and it's the shipped fallback for settings + the
// eval harnesses (single source of truth; imported, never re-hardcoded).
// Picked via the eval harness (2026-06-15): flash-lite tied gemini-3.5-flash on
// ALUPEC quality (99.3, 19/20) while being ~4× faster and ~6× cheaper
// ($0.25/$1.50 vs $1.50/$9.00 per 1M tokens).
export const DEFAULT_GOOGLE_MODEL = "gemini-3.1-flash-lite";

// Model catalog last refreshed: 2026-06-15 (validated against live provider APIs).
// REVIEW BY 2026-09-15 — Gemini 2.5 family shuts down 2026-10-16; re-run this
// audit before then and whenever a provider ships a new generation. See
// docs/research/ai-model-catalog-june-2026.md.
export const PROVIDER_CONFIGS: Record<AIProvider, ProviderConfig> = {
  google: {
    name: "Google Gemini",
    defaultModel: DEFAULT_GOOGLE_MODEL,
    models: [
      { id: DEFAULT_GOOGLE_MODEL, label: "Gemini 3.1 Flash Lite" },
      { id: "gemini-3.5-flash", label: "Gemini 3.5 Flash" },
      // gemini-3.1-pro is preview-only as of 2026-06; add when GA.
    ],
    keyPattern: /^AIza[\w-]{35}$/,
    keyPlaceholder: "AIza...",
    keyUrl: "https://aistudio.google.com/apikey",
    hasServerKey: true,
  },
  anthropic: {
    name: "Anthropic Claude",
    defaultModel: "claude-sonnet-4-6",
    models: [
      { id: "claude-opus-4-8", label: "Claude Opus 4.8" },
      { id: "claude-sonnet-4-6", label: "Claude Sonnet 4.6" },
      { id: "claude-haiku-4-5-20251001", label: "Claude Haiku 4.5" },
    ],
    keyPattern: /^sk-ant-[A-Za-z0-9_-]{20,}$/,
    keyPlaceholder: "sk-ant-...",
    keyUrl: "https://console.anthropic.com/settings/keys",
    hasServerKey: false,
  },
  openai: {
    name: "OpenAI GPT",
    // gpt-4.1 over gpt-5.x: no reasoning latency, cheaper output, strong
    // instruction-following — a better fit for short translation/proofread calls.
    defaultModel: "gpt-4.1",
    models: [
      { id: "gpt-5.5", label: "GPT-5.5" },
      { id: "gpt-4.1", label: "GPT-4.1" },
      { id: "gpt-4.1-mini", label: "GPT-4.1 Mini" },
    ],
    keyPattern: /^sk-(?!ant-)[A-Za-z0-9_-]{20,}$/,
    keyPlaceholder: "sk-...",
    keyUrl: "https://platform.openai.com/api-keys",
    hasServerKey: false,
  },
} as const;

export function validateApiKey(provider: AIProvider, key: string): boolean {
  return PROVIDER_CONFIGS[provider].keyPattern.test(key);
}
