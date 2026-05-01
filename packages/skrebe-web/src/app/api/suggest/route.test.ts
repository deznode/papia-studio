import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { NextRequest, NextResponse } from "next/server";

vi.mock("@/lib/api-auth", () => ({
  checkAuthAndRateLimit: vi.fn(),
  withRateLimitHeaders: vi.fn((response: unknown) => response),
}));

vi.mock("@/lib/local-mode", () => ({
  isLocalMode: vi.fn(() => false),
}));

vi.mock("ai", () => ({
  generateText: vi.fn(),
}));

vi.mock("@/lib/model-factory", () => ({
  getModel: vi.fn(() => ({
    model: "mock-model",
    provider: "google",
    modelId: "gemini-2.5-flash",
    byok: false,
  })),
  ProviderKeyRequiredError: class ProviderKeyRequiredError extends Error {
    provider: string;
    constructor(provider: string) {
      super(`${provider} requires your own API key. Add one in Settings.`);
      this.name = "ProviderKeyRequiredError";
      this.provider = provider;
    }
  },
  isAuthError: vi.fn(() => false),
}));

import { POST } from "./route";
import { checkAuthAndRateLimit, withRateLimitHeaders } from "@/lib/api-auth";
import { isLocalMode } from "@/lib/local-mode";
import { generateText } from "ai";
import { getModel, isAuthError } from "@/lib/model-factory";

const validBody = {
  text: "tch",
  context: "e tchu di kel",
  sourceText: "he said that",
  message: 'Use ALUPEC digraph "tx" instead of "tch"',
  ruleId: "ALUPEC_DIGRAPH_TX",
  variant: "Sotavento",
};

function makeRequest(
  body: Record<string, unknown>,
  headers?: Record<string, string>
): NextRequest {
  return new NextRequest("http://localhost:3001/api/suggest", {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify(body),
  });
}

describe("POST /api/suggest", () => {
  const originalEnv = process.env.GOOGLE_GENERATIVE_AI_API_KEY;

  beforeEach(() => {
    vi.clearAllMocks();
    process.env.GOOGLE_GENERATIVE_AI_API_KEY = "test-key";
    vi.mocked(checkAuthAndRateLimit).mockResolvedValue({
      userId: null,
      remaining: 5,
      limit: 5,
      resetAt: Date.now() + 3_600_000,
    });
  });

  afterEach(() => {
    if (originalEnv !== undefined) {
      process.env.GOOGLE_GENERATIVE_AI_API_KEY = originalEnv;
    } else {
      delete process.env.GOOGLE_GENERATIVE_AI_API_KEY;
    }
  });

  it("returns rate-limit errorResponse when blocked", async () => {
    const errorResponse = NextResponse.json(
      { error: "Rate limited" },
      { status: 429 }
    );
    vi.mocked(checkAuthAndRateLimit).mockResolvedValue({
      userId: null,
      remaining: 0,
      limit: 5,
      resetAt: Date.now() + 3_600_000,
      errorResponse,
    });

    const res = await POST(makeRequest(validBody));
    expect(res.status).toBe(429);
    const body = await res.json();
    expect(body.error).toBe("Rate limited");
  });

  it("returns 400 when required fields are missing", async () => {
    const res = await POST(makeRequest({ text: "tch" }));
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error).toBeDefined();
  });

  it("returns 500 when API key is not configured", async () => {
    delete process.env.GOOGLE_GENERATIVE_AI_API_KEY;
    const res = await POST(makeRequest(validBody));
    expect(res.status).toBe(500);
    const body = await res.json();
    expect(body.error).toMatch(/API key/i);
  });

  it("returns candidates on valid request", async () => {
    vi.mocked(generateText).mockResolvedValue({
      text: '[{"text":"txeu","confidence":0.95},{"text":"txeiu","confidence":0.7}]',
    } as never);

    const res = await POST(makeRequest(validBody));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.candidates).toHaveLength(2);
    expect(body.candidates[0].text).toBe("txeu");
    expect(body.candidates[1].text).toBe("txeiu");
  });

  it("returns empty candidates when LLM response is not valid JSON", async () => {
    vi.mocked(generateText).mockResolvedValue({
      text: "Sorry, I cannot parse that.",
    } as never);

    const res = await POST(makeRequest(validBody));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.candidates).toEqual([]);
  });

  it("includes glossary context in prompt when provided", async () => {
    vi.mocked(generateText).mockResolvedValue({
      text: '[{"text":"txeu","confidence":0.95}]',
    } as never);

    await POST(
      makeRequest({
        ...validBody,
        glossary: [
          { source: "thank you", targets: ["obrigadu"], policy: "must" },
        ],
      })
    );

    const call = vi.mocked(generateText).mock.calls[0]![0];
    expect(call.prompt).toContain("thank you");
    expect(call.prompt).toContain("obrigadu");
    expect(call.prompt).toContain("MUST");
  });

  it("includes user words in prompt when provided", async () => {
    vi.mocked(generateText).mockResolvedValue({
      text: '[{"text":"txeu","confidence":0.95}]',
    } as never);

    await POST(
      makeRequest({
        ...validBody,
        userWords: [{ word: "txuba" }],
      })
    );

    const call = vi.mocked(generateText).mock.calls[0]![0];
    expect(call.prompt).toContain("txuba");
    expect(call.prompt).toContain("Accepted Vocabulary");
  });

  it("includes ALUPEC rules in system prompt", async () => {
    vi.mocked(generateText).mockResolvedValue({
      text: '[{"text":"txeu","confidence":0.95}]',
    } as never);

    await POST(makeRequest(validBody));

    const call = vi.mocked(generateText).mock.calls[0]![0];
    expect(call.system).toContain("ALUPEC Orthography Rules");
  });

  describe("local mode (PAPIA_LOCAL_MODE=1)", () => {
    it("skips withRateLimitHeaders when checkAuthAndRateLimit returns null", async () => {
      vi.mocked(checkAuthAndRateLimit).mockResolvedValue(null);
      vi.mocked(generateText).mockResolvedValue({
        text: '[{"text":"txeu","confidence":0.95}]',
      } as never);

      const res = await POST(makeRequest(validBody));

      expect(res.status).toBe(200);
      expect(withRateLimitHeaders).not.toHaveBeenCalled();
    });

    it("skips the server API-key guard so missing GOOGLE_GENERATIVE_AI_API_KEY does not 500", async () => {
      vi.mocked(isLocalMode).mockReturnValue(true);
      vi.mocked(checkAuthAndRateLimit).mockResolvedValue(null);
      delete process.env.GOOGLE_GENERATIVE_AI_API_KEY;
      vi.mocked(generateText).mockResolvedValue({
        text: '[{"text":"txeu","confidence":0.95}]',
      } as never);

      const res = await POST(makeRequest(validBody));

      expect(res.status).toBe(200);
    });
  });

  // BYOK tests
  describe("BYOK (Bring Your Own Key)", () => {
    beforeEach(() => {
      vi.mocked(getModel).mockReturnValue({
        model: "mock-byok-model" as never,
        provider: "google",
        modelId: "gemini-2.5-flash",
        byok: true,
      });
    });

    it("skips rate limiting when BYOK", async () => {
      vi.mocked(generateText).mockResolvedValue({
        text: '[{"text":"txeu","confidence":0.95}]',
      } as never);

      await POST(makeRequest(validBody));

      expect(checkAuthAndRateLimit).not.toHaveBeenCalled();
    });

    it("returns byok: true in response when using own key", async () => {
      vi.mocked(generateText).mockResolvedValue({
        text: '[{"text":"txeu","confidence":0.95}]',
      } as never);

      const res = await POST(makeRequest(validBody));
      const body = await res.json();

      expect(body.byok).toBe(true);
    });

    it("does not include byok flag in non-BYOK response", async () => {
      vi.mocked(getModel).mockReturnValue({
        model: "mock-model" as never,
        provider: "google",
        modelId: "gemini-2.5-flash",
        byok: false,
      });
      vi.mocked(generateText).mockResolvedValue({
        text: '[{"text":"txeu","confidence":0.95}]',
      } as never);

      const res = await POST(makeRequest(validBody));
      const body = await res.json();

      expect(body.byok).toBeUndefined();
    });

    it("does not call withRateLimitHeaders for BYOK requests", async () => {
      vi.mocked(generateText).mockResolvedValue({
        text: '[{"text":"txeu","confidence":0.95}]',
      } as never);

      await POST(makeRequest(validBody));

      expect(withRateLimitHeaders).not.toHaveBeenCalled();
    });

    it("skips env API key check when using own key", async () => {
      delete process.env.GOOGLE_GENERATIVE_AI_API_KEY;
      vi.mocked(generateText).mockResolvedValue({
        text: '[{"text":"txeu","confidence":0.95}]',
      } as never);

      const res = await POST(makeRequest(validBody));
      expect(res.status).toBe(200);
    });

    it("returns 401 with helpful message for invalid BYOK key", async () => {
      vi.mocked(isAuthError).mockReturnValue(true);
      vi.mocked(generateText).mockRejectedValue(
        new Error("API key not valid. Please pass a valid API key.")
      );

      const res = await POST(makeRequest(validBody));
      expect(res.status).toBe(401);
      const body = await res.json();
      expect(body.error).toMatch(/Invalid Google Gemini API key/i);
    });
  });

  describe("multi-provider", () => {
    it("returns 400 when OpenAI has no BYOK key", async () => {
      const { ProviderKeyRequiredError } = await import("@/lib/model-factory");
      vi.mocked(getModel).mockImplementation(() => {
        throw new ProviderKeyRequiredError("openai");
      });

      const res = await POST(makeRequest(validBody));
      expect(res.status).toBe(400);
      const body = await res.json();
      expect(body.error).toContain("API key");
    });

    it("returns Anthropic provider in response", async () => {
      vi.mocked(getModel).mockReturnValue({
        model: "mock-anthropic" as never,
        provider: "anthropic",
        modelId: "claude-sonnet-4-6",
        byok: true,
      });
      vi.mocked(generateText).mockResolvedValue({
        text: '[{"text":"txeu","confidence":0.95}]',
      } as never);

      const res = await POST(makeRequest(validBody));
      const body = await res.json();
      expect(body.provider).toBe("anthropic");
      expect(body.model).toBe("claude-sonnet-4-6");
    });

    it("backward compat: no provider header defaults to Google", async () => {
      vi.mocked(getModel).mockReturnValue({
        model: "mock-model" as never,
        provider: "google",
        modelId: "gemini-2.5-flash",
        byok: false,
      });
      vi.mocked(generateText).mockResolvedValue({
        text: '[{"text":"txeu","confidence":0.95}]',
      } as never);

      const res = await POST(makeRequest(validBody));
      const body = await res.json();
      expect(body.provider).toBe("google");
    });
  });
});
