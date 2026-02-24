import { BYOK_HEADER } from '@/lib/rate-limit-config';

const STORAGE_KEY = 'skrebe-gemini-api-key';
const GEMINI_KEY_PATTERN = /^AIza[0-9A-Za-z_-]{35}$/;

export function getGeminiApiKey(): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem(STORAGE_KEY);
}

export function setGeminiApiKey(key: string): void {
  if (!GEMINI_KEY_PATTERN.test(key)) {
    throw new Error('Invalid Gemini API key format');
  }
  localStorage.setItem(STORAGE_KEY, key);
}

export function removeGeminiApiKey(): void {
  localStorage.removeItem(STORAGE_KEY);
}

export function hasGeminiApiKey(): boolean {
  return getGeminiApiKey() !== null;
}

/**
 * Build request headers for API calls, injecting the BYOK key if present.
 */
export function buildRequestHeaders(): Record<string, string> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  const apiKey = getGeminiApiKey();
  if (apiKey) {
    headers[BYOK_HEADER] = apiKey;
  }
  return headers;
}
