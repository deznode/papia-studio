import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { translateToKriolu } from './translationService';

const mockFetch = vi.fn();

describe('translateToKriolu', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', mockFetch);
    mockFetch.mockReset();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('returns empty translation for empty text without fetching', async () => {
    const result = await translateToKriolu('');
    expect(result).toEqual({ translation: '', provider: 'none' });
    expect(mockFetch).not.toHaveBeenCalled();
  });

  it('returns empty translation for whitespace-only text without fetching', async () => {
    const result = await translateToKriolu('   ');
    expect(result).toEqual({ translation: '', provider: 'none' });
    expect(mockFetch).not.toHaveBeenCalled();
  });

  it('returns parsed translation on success', async () => {
    mockFetch.mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({ translation: 'Ola', provider: 'google' }),
      headers: new Headers(),
    });

    const result = await translateToKriolu('Hello', 'Sotavento');
    expect(result.translation).toBe('Ola');
    expect(result.provider).toBe('google');
  });

  it('sends correct request body', async () => {
    mockFetch.mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({ translation: 'Ola', provider: 'google' }),
      headers: new Headers(),
    });

    await translateToKriolu('Hello', 'Barlavento');

    expect(mockFetch).toHaveBeenCalledWith('/api/translate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: 'Hello', variant: 'Barlavento' }),
    });
  });

  it('extracts rate-limit headers when present', async () => {
    const headers = new Headers({
      'X-RateLimit-Remaining': '42',
      'X-RateLimit-Limit': '50',
    });
    mockFetch.mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({ translation: 'Ola', provider: 'google' }),
      headers,
    });

    const result = await translateToKriolu('Hello');
    expect(result.rateLimit).toEqual({ remaining: 42, limit: 50 });
  });

  it('returns undefined rateLimit when headers are absent', async () => {
    mockFetch.mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({ translation: 'Ola', provider: 'google' }),
      headers: new Headers(),
    });

    const result = await translateToKriolu('Hello');
    expect(result.rateLimit).toBeUndefined();
  });

  it('throws error with server message on non-200 response', async () => {
    mockFetch.mockResolvedValue({
      ok: false,
      json: () => Promise.resolve({ error: 'Rate limited' }),
    });

    await expect(translateToKriolu('Hello')).rejects.toThrow('Rate limited');
  });

  it('throws error with fallback message when server provides no error', async () => {
    mockFetch.mockResolvedValue({
      ok: false,
      json: () => Promise.resolve({}),
    });

    await expect(translateToKriolu('Hello')).rejects.toThrow('Translation failed');
  });

  it('throws on network error', async () => {
    mockFetch.mockRejectedValue(new Error('Network error'));

    await expect(translateToKriolu('Hello')).rejects.toThrow('Network error');
  });
});
