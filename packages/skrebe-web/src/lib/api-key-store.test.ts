// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest';
import {
  getGeminiApiKey,
  setGeminiApiKey,
  removeGeminiApiKey,
  hasGeminiApiKey,
} from './api-key-store';

beforeEach(() => {
  localStorage.clear();
});

describe('api-key-store', () => {
  it('getGeminiApiKey returns null when no key is stored', () => {
    expect(getGeminiApiKey()).toBeNull();
  });

  it('setGeminiApiKey stores a key that getGeminiApiKey retrieves', () => {
    setGeminiApiKey('AIza-test-key');
    expect(getGeminiApiKey()).toBe('AIza-test-key');
  });

  it('removeGeminiApiKey removes the stored key', () => {
    setGeminiApiKey('AIza-test-key');
    removeGeminiApiKey();
    expect(getGeminiApiKey()).toBeNull();
  });

  it('hasGeminiApiKey returns false when no key is stored', () => {
    expect(hasGeminiApiKey()).toBe(false);
  });

  it('hasGeminiApiKey returns true when a key is stored', () => {
    setGeminiApiKey('AIza-test-key');
    expect(hasGeminiApiKey()).toBe(true);
  });
});
