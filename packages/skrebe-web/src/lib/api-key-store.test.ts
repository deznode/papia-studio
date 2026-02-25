// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest';
import {
  getGeminiApiKey,
  setGeminiApiKey,
  removeGeminiApiKey,
  hasGeminiApiKey,
} from './api-key-store';

// Valid format: AIza + 35 alphanumeric/dash/underscore chars
const VALID_KEY = 'AIzaSyB1234567890abcdefghijklmnopqrstuv';

beforeEach(() => {
  localStorage.clear();
});

describe('api-key-store', () => {
  it('getGeminiApiKey returns null when no key is stored', () => {
    expect(getGeminiApiKey()).toBeNull();
  });

  it('setGeminiApiKey stores a key that getGeminiApiKey retrieves', () => {
    setGeminiApiKey(VALID_KEY);
    expect(getGeminiApiKey()).toBe(VALID_KEY);
  });

  it('removeGeminiApiKey removes the stored key', () => {
    setGeminiApiKey(VALID_KEY);
    removeGeminiApiKey();
    expect(getGeminiApiKey()).toBeNull();
  });

  it('hasGeminiApiKey returns false when no key is stored', () => {
    expect(hasGeminiApiKey()).toBe(false);
  });

  it('hasGeminiApiKey returns true when a key is stored', () => {
    setGeminiApiKey(VALID_KEY);
    expect(hasGeminiApiKey()).toBe(true);
  });

  it('setGeminiApiKey rejects invalid key format', () => {
    expect(() => setGeminiApiKey('not-a-valid-key')).toThrow(
      'Invalid API key format for google',
    );
    expect(getGeminiApiKey()).toBeNull();
  });

  it('setGeminiApiKey rejects key with wrong prefix', () => {
    expect(() => setGeminiApiKey('BIzaSyB1234567890abcdefghijklmnopqrstuv')).toThrow(
      'Invalid API key format for google',
    );
  });

  it('setGeminiApiKey rejects key with wrong length', () => {
    expect(() => setGeminiApiKey('AIzaShort')).toThrow(
      'Invalid API key format for google',
    );
  });
});
