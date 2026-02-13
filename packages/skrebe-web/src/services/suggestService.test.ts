import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fetchAISuggestions } from './suggestService';

const mockRequest = {
  text: 'tch',
  context: 'e tchu di kel',
  sourceText: 'he said that',
  message: 'Use ALUPEC digraph "tx" instead of "tch"',
  ruleId: 'ALUPEC_DIGRAPH_TX',
  variant: 'Sotavento' as const,
};

beforeEach(() => {
  vi.restoreAllMocks();
});

describe('fetchAISuggestions', () => {
  it('maps valid response to SuggestionCandidate[] with source ai', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: () =>
          Promise.resolve({
            candidates: [
              { text: 'txeu', confidence: 0.95 },
              { text: 'txeiu', confidence: 0.7 },
            ],
          }),
      })
    );

    const result = await fetchAISuggestions(mockRequest);
    expect(result).toHaveLength(2);
    expect(result[0]).toEqual({ text: 'txeu', source: 'ai', confidence: 0.95 });
    expect(result[1]).toEqual({ text: 'txeiu', source: 'ai', confidence: 0.7 });
  });

  it('returns empty array on non-ok response', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: false,
        status: 500,
      })
    );

    const result = await fetchAISuggestions(mockRequest);
    expect(result).toEqual([]);
  });

  it('returns empty array on network error', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockRejectedValue(new Error('Network error'))
    );

    const result = await fetchAISuggestions(mockRequest);
    expect(result).toEqual([]);
  });

  it('handles response with empty candidates array', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: () => Promise.resolve({ candidates: [] }),
      })
    );

    const result = await fetchAISuggestions(mockRequest);
    expect(result).toEqual([]);
  });
});
