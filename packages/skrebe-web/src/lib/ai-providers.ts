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

export const PROVIDER_CONFIGS: Record<AIProvider, ProviderConfig> = {
  google: {
    name: "Google Gemini",
    defaultModel: "gemini-2.5-flash",
    models: [
      { id: "gemini-2.5-flash", label: "Gemini 2.5 Flash" },
      { id: "gemini-2.5-flash-lite", label: "Gemini 2.5 Flash Lite" },
      { id: "gemini-2.5-pro", label: "Gemini 2.5 Pro" },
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
    defaultModel: "gpt-4.1-mini",
    models: [
      { id: "gpt-4.1-mini", label: "GPT-4.1 Mini" },
      { id: "gpt-4.1", label: "GPT-4.1" },
      { id: "gpt-4.1-nano", label: "GPT-4.1 Nano" },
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
