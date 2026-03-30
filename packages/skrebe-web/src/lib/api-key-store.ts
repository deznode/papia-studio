import type { AIProvider } from "@/lib/ai-providers";
import { PROVIDER_CONFIGS, validateApiKey } from "@/lib/ai-providers";
import { BYOK_HEADER, PROVIDER_HEADER, MODEL_HEADER } from "@/lib/ai-headers";

const STORAGE_KEY_PREFIX = "skrebe-api-key-";
const LEGACY_KEY = "skrebe-gemini-api-key";

function storageKey(provider: AIProvider): string {
  return `${STORAGE_KEY_PREFIX}${provider}`;
}

// --- Legacy migration (idempotent, runs once on first client-side access) ---

let migrated = false;

function migrateLegacyKey(): void {
  if (migrated || typeof window === "undefined") return;
  migrated = true;
  const legacy = localStorage.getItem(LEGACY_KEY);
  if (legacy && !localStorage.getItem(storageKey("google"))) {
    localStorage.setItem(storageKey("google"), legacy);
    localStorage.removeItem(LEGACY_KEY);
  }
}

// --- Multi-provider API ---

export function getApiKey(provider: AIProvider): string | null {
  if (typeof window === "undefined") return null;
  migrateLegacyKey();
  return localStorage.getItem(storageKey(provider));
}

export function setApiKey(provider: AIProvider, key: string): void {
  if (!validateApiKey(provider, key)) {
    throw new Error(`Invalid API key format for ${provider}`);
  }
  localStorage.setItem(storageKey(provider), key);
}

export function removeApiKey(provider: AIProvider): void {
  localStorage.removeItem(storageKey(provider));
}

export function hasApiKey(provider: AIProvider): boolean {
  return getApiKey(provider) !== null;
}

const ALL_PROVIDERS = Object.keys(PROVIDER_CONFIGS) as AIProvider[];

export function hasAnyApiKey(): boolean {
  return ALL_PROVIDERS.some(hasApiKey);
}

export function removeAllApiKeys(): void {
  ALL_PROVIDERS.forEach(removeApiKey);
}

/**
 * Build request headers for API calls, injecting provider, model, and BYOK key.
 */
export function buildRequestHeaders(
  provider: AIProvider = "google",
  modelId?: string
): Record<string, string> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  headers[PROVIDER_HEADER] = provider;
  if (modelId) {
    headers[MODEL_HEADER] = modelId;
  }
  const apiKey = getApiKey(provider);
  if (apiKey) {
    headers[BYOK_HEADER] = apiKey;
  }
  return headers;
}

// --- Deprecated aliases (backward compat for Wave 4 migration) ---

/** @deprecated Use getApiKey('google') */
export function getGeminiApiKey(): string | null {
  return getApiKey("google");
}

/** @deprecated Use setApiKey('google', key) */
export function setGeminiApiKey(key: string): void {
  setApiKey("google", key);
}

/** @deprecated Use removeApiKey('google') */
export function removeGeminiApiKey(): void {
  removeApiKey("google");
}

/** @deprecated Use hasApiKey('google') */
export function hasGeminiApiKey(): boolean {
  return hasApiKey("google");
}
