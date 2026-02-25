export type AIProvider = 'google' | 'anthropic' | 'openai';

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
    name: 'Google Gemini',
    defaultModel: 'gemini-2.0-flash',
    models: [
      { id: 'gemini-2.0-flash', label: 'Gemini 2.0 Flash' },
      { id: 'gemini-2.0-flash-lite', label: 'Gemini 2.0 Flash Lite' },
      { id: 'gemini-2.5-pro-preview-06-05', label: 'Gemini 2.5 Pro Preview' },
    ],
    keyPattern: /^AIza[\w-]{35}$/,
    keyPlaceholder: 'AIza...',
    keyUrl: 'https://aistudio.google.com/apikey',
    hasServerKey: true,
  },
  anthropic: {
    name: 'Anthropic Claude',
    defaultModel: 'claude-sonnet-4-20250514',
    models: [
      { id: 'claude-sonnet-4-20250514', label: 'Claude Sonnet 4' },
      { id: 'claude-haiku-4-20250414', label: 'Claude Haiku 4' },
    ],
    keyPattern: /^sk-ant-[A-Za-z0-9_-]{20,}$/,
    keyPlaceholder: 'sk-ant-...',
    keyUrl: 'https://console.anthropic.com/settings/keys',
    hasServerKey: false,
  },
  openai: {
    name: 'OpenAI GPT',
    defaultModel: 'gpt-4o-mini',
    models: [
      { id: 'gpt-4o-mini', label: 'GPT-4o Mini' },
      { id: 'gpt-4o', label: 'GPT-4o' },
      { id: 'gpt-4.1-nano', label: 'GPT-4.1 Nano' },
    ],
    keyPattern: /^sk-(?!ant-)[A-Za-z0-9_-]{20,}$/,
    keyPlaceholder: 'sk-...',
    keyUrl: 'https://platform.openai.com/api-keys',
    hasServerKey: false,
  },
} as const;

export function validateApiKey(provider: AIProvider, key: string): boolean {
  return PROVIDER_CONFIGS[provider].keyPattern.test(key);
}
