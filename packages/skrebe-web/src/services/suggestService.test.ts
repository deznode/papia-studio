import { describe, it, expect, vi, beforeEach } from "vitest";
import { fetchAISuggestions } from "./suggestService";

const mockRequest = {
  text: "tch",
  context: "e tchu di kel",
  sourceText: "he said that",
  message: 'Use ALUPEC digraph "tx" instead of "tch"',
  ruleId: "ALUPEC_DIGRAPH_TX",
  variant: "Sotavento" as const,
};

function mockResponse(
  overrides: Partial<Response> & { json?: () => Promise<unknown> } = {}
) {
  return {
    ok: true,
    headers: new Headers({
      "X-RateLimit-Remaining": "4",
      "X-RateLimit-Limit": "5",
      "X-RateLimit-Reset": "1700000000",
    }),
    json: () => Promise.resolve({ candidates: [] }),
    ...overrides,
  };
}

beforeEach(() => {
  vi.restoreAllMocks();
});

describe("fetchAISuggestions", () => {
  it("maps valid response to SuggestionCandidate[] with source ai", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        mockResponse({
          json: () =>
            Promise.resolve({
              candidates: [
                { text: "txeu", confidence: 0.95 },
                { text: "txeiu", confidence: 0.7 },
              ],
            }),
        })
      )
    );

    const result = await fetchAISuggestions(mockRequest);
    expect(result.candidates).toHaveLength(2);
    expect(result.candidates[0]).toEqual({
      text: "txeu",
      source: "ai",
      confidence: 0.95,
    });
    expect(result.candidates[1]).toEqual({
      text: "txeiu",
      source: "ai",
      confidence: 0.7,
    });
  });

  it("returns empty candidates on non-ok response", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        mockResponse({
          ok: false,
          status: 500,
        })
      )
    );

    const result = await fetchAISuggestions(mockRequest);
    expect(result.candidates).toEqual([]);
  });

  it("returns empty candidates on network error", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockRejectedValue(new Error("Network error"))
    );

    const result = await fetchAISuggestions(mockRequest);
    expect(result.candidates).toEqual([]);
  });

  it("handles response with empty candidates array", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        mockResponse({
          json: () => Promise.resolve({ candidates: [] }),
        })
      )
    );

    const result = await fetchAISuggestions(mockRequest);
    expect(result.candidates).toEqual([]);
  });

  it("extracts rate-limit headers from successful response", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        mockResponse({
          json: () =>
            Promise.resolve({
              candidates: [{ text: "txeu", confidence: 0.9 }],
            }),
        })
      )
    );

    const result = await fetchAISuggestions(mockRequest);
    expect(result.rateLimit).toEqual({
      remaining: 4,
      limit: 5,
      resetAt: 1700000000,
    });
  });

  it("extracts rate-limit headers from error response", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        mockResponse({
          ok: false,
          status: 429,
          headers: new Headers({
            "X-RateLimit-Remaining": "0",
            "X-RateLimit-Limit": "5",
            "X-RateLimit-Reset": "1700000000",
          }),
        })
      )
    );

    const result = await fetchAISuggestions(mockRequest);
    expect(result.candidates).toEqual([]);
    expect(result.rateLimit).toEqual({
      remaining: 0,
      limit: 5,
      resetAt: 1700000000,
    });
  });

  it("returns undefined rateLimit when headers are missing", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        headers: new Headers(),
        json: () => Promise.resolve({ candidates: [] }),
      })
    );

    const result = await fetchAISuggestions(mockRequest);
    expect(result.rateLimit).toBeUndefined();
  });
});
