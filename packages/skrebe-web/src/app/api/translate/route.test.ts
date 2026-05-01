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

function makeRequest(
  body: Record<string, unknown>,
  headers?: Record<string, string>
): NextRequest {
  return new NextRequest("http://localhost:3001/api/translate", {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify(body),
  });
}

describe("POST /api/translate", () => {
  const originalEnv = process.env.GOOGLE_GENERATIVE_AI_API_KEY;

  beforeEach(() => {
    vi.clearAllMocks();
    process.env.GOOGLE_GENERATIVE_AI_API_KEY = "test-key";
    vi.mocked(checkAuthAndRateLimit).mockResolvedValue({
      userId: null,
      remaining: 4,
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

    const res = await POST(makeRequest({ text: "Hello" }));
    expect(res.status).toBe(429);
    const body = await res.json();
    expect(body.error).toBe("Rate limited");
  });

  it("returns 400 when text is empty", async () => {
    const res = await POST(makeRequest({ text: "" }));
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error).toMatch(/no text/i);
  });

  it("returns 400 when text is whitespace-only", async () => {
    const res = await POST(makeRequest({ text: "   " }));
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error).toMatch(/no text/i);
  });

  it("returns 400 when text exceeds 5,000 characters", async () => {
    const longText = "a".repeat(5001);
    const res = await POST(makeRequest({ text: longText }));
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error).toMatch(/5,000 character limit/);
  });

  it("returns 500 when API key is not configured", async () => {
    delete process.env.GOOGLE_GENERATIVE_AI_API_KEY;
    const res = await POST(makeRequest({ text: "Hello" }));
    expect(res.status).toBe(500);
    const body = await res.json();
    expect(body.error).toMatch(/API key/i);
  });

  it("returns 200 with translation on success", async () => {
    vi.mocked(generateText).mockResolvedValue({
      text: "  Ola  ",
    } as never);

    const res = await POST(
      makeRequest({ text: "Hello", variant: "Sotavento" })
    );
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.translation).toBe("Ola");
    expect(body.provider).toBe("google");
  });

  it("calls withRateLimitHeaders on successful response", async () => {
    vi.mocked(generateText).mockResolvedValue({
      text: "Ola",
    } as never);

    await POST(makeRequest({ text: "Hello" }));

    expect(withRateLimitHeaders).toHaveBeenCalledWith(
      expect.any(NextResponse),
      4,
      5,
      expect.any(Number)
    );
  });

  describe("local mode (PAPIA_LOCAL_MODE=1)", () => {
    it("skips withRateLimitHeaders when checkAuthAndRateLimit returns null", async () => {
      vi.mocked(checkAuthAndRateLimit).mockResolvedValue(null);
      vi.mocked(generateText).mockResolvedValue({ text: "Ola" } as never);

      const res = await POST(makeRequest({ text: "Hello" }));

      expect(res.status).toBe(200);
      expect(withRateLimitHeaders).not.toHaveBeenCalled();
    });

    it("skips the server API-key guard so missing GOOGLE_GENERATIVE_AI_API_KEY does not 500", async () => {
      vi.mocked(isLocalMode).mockReturnValue(true);
      vi.mocked(checkAuthAndRateLimit).mockResolvedValue(null);
      delete process.env.GOOGLE_GENERATIVE_AI_API_KEY;
      vi.mocked(generateText).mockResolvedValue({ text: "Ola" } as never);

      const res = await POST(makeRequest({ text: "Hello" }));

      expect(res.status).toBe(200);
    });
  });

  it("returns 500 when generateText throws", async () => {
    vi.mocked(generateText).mockRejectedValue(new Error("API failure"));

    const res = await POST(makeRequest({ text: "Hello" }));
    expect(res.status).toBe(500);
    const body = await res.json();
    expect(body.error).toMatch(/translation failed/i);
  });

  it("includes glossary context in prompt when provided", async () => {
    vi.mocked(generateText).mockResolvedValue({ text: "Ola" } as never);

    await POST(
      makeRequest({
        text: "Hello",
        glossary: [{ source: "hello", targets: ["ola"], policy: "must" }],
      })
    );

    const call = vi.mocked(generateText).mock.calls[0]![0];
    expect(call.prompt).toContain("hello");
    expect(call.prompt).toContain("ola");
    expect(call.prompt).toContain("MUST");
  });

  it("includes user words in prompt when provided", async () => {
    vi.mocked(generateText).mockResolvedValue({ text: "Ola" } as never);

    await POST(
      makeRequest({
        text: "Hello",
        userWords: [{ word: "txuba" }],
      })
    );

    const call = vi.mocked(generateText).mock.calls[0]![0];
    expect(call.prompt).toContain("txuba");
    expect(call.prompt).toContain("<accepted_vocabulary>");
  });

  it("includes ALUPEC rules in system prompt", async () => {
    vi.mocked(generateText).mockResolvedValue({ text: "Ola" } as never);

    await POST(makeRequest({ text: "Hello" }));

    const call = vi.mocked(generateText).mock.calls[0]![0];
    expect(call.system).toContain("ALUPEC Orthography Rules");
  });

  it("caps glossary entries at 50", async () => {
    vi.mocked(generateText).mockResolvedValue({ text: "Ola" } as never);

    const glossary = Array.from({ length: 60 }, (_, i) => ({
      source: `term${i}`,
      targets: [`target${i}`],
      policy: "must" as const,
    }));

    await POST(makeRequest({ text: "Hello", glossary }));

    const call = vi.mocked(generateText).mock.calls[0]![0];
    // term49 should be included (index 49 = 50th entry)
    expect(call.prompt).toContain("term49");
    // term50 should NOT be included (capped at 50)
    expect(call.prompt).not.toContain("term50");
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
      vi.mocked(generateText).mockResolvedValue({ text: "Ola" } as never);

      await POST(makeRequest({ text: "Hello" }));

      expect(checkAuthAndRateLimit).not.toHaveBeenCalled();
    });

    it("returns byok: true in response when using own key", async () => {
      vi.mocked(generateText).mockResolvedValue({ text: "Ola" } as never);

      const res = await POST(makeRequest({ text: "Hello" }));
      const body = await res.json();

      expect(body.byok).toBe(true);
      expect(body.translation).toBe("Ola");
    });

    it("does not include byok flag in non-BYOK response", async () => {
      vi.mocked(getModel).mockReturnValue({
        model: "mock-model" as never,
        provider: "google",
        modelId: "gemini-2.5-flash",
        byok: false,
      });
      vi.mocked(generateText).mockResolvedValue({ text: "Ola" } as never);

      const res = await POST(makeRequest({ text: "Hello" }));
      const body = await res.json();

      expect(body.byok).toBeUndefined();
    });

    it("does not call withRateLimitHeaders for BYOK requests", async () => {
      vi.mocked(generateText).mockResolvedValue({ text: "Ola" } as never);

      await POST(makeRequest({ text: "Hello" }));

      expect(withRateLimitHeaders).not.toHaveBeenCalled();
    });

    it("skips env API key check when using own key", async () => {
      delete process.env.GOOGLE_GENERATIVE_AI_API_KEY;
      vi.mocked(generateText).mockResolvedValue({ text: "Ola" } as never);

      const res = await POST(makeRequest({ text: "Hello" }));
      expect(res.status).toBe(200);
    });

    it("returns 401 with helpful message for invalid BYOK key", async () => {
      vi.mocked(isAuthError).mockReturnValue(true);
      vi.mocked(generateText).mockRejectedValue(
        new Error("API key not valid. Please pass a valid API key.")
      );

      const res = await POST(makeRequest({ text: "Hello" }));
      expect(res.status).toBe(401);
      const body = await res.json();
      expect(body.error).toMatch(/Invalid Google Gemini API key/i);
    });
  });

  describe("multi-provider", () => {
    it("returns 400 when Anthropic has no BYOK key", async () => {
      const { ProviderKeyRequiredError } = await import("@/lib/model-factory");
      vi.mocked(getModel).mockImplementation(() => {
        throw new ProviderKeyRequiredError("anthropic");
      });

      const res = await POST(makeRequest({ text: "Hello" }));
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
      vi.mocked(generateText).mockResolvedValue({ text: "Ola" } as never);

      const res = await POST(makeRequest({ text: "Hello" }));
      const body = await res.json();
      expect(body.provider).toBe("anthropic");
      expect(body.model).toBe("claude-sonnet-4-6");
    });

    it("returns OpenAI provider in response", async () => {
      vi.mocked(getModel).mockReturnValue({
        model: "mock-openai" as never,
        provider: "openai",
        modelId: "gpt-4.1-mini",
        byok: true,
      });
      vi.mocked(generateText).mockResolvedValue({ text: "Ola" } as never);

      const res = await POST(makeRequest({ text: "Hello" }));
      const body = await res.json();
      expect(body.provider).toBe("openai");
      expect(body.model).toBe("gpt-4.1-mini");
    });

    it("backward compat: no provider header defaults to Google", async () => {
      vi.mocked(getModel).mockReturnValue({
        model: "mock-model" as never,
        provider: "google",
        modelId: "gemini-2.5-flash",
        byok: false,
      });
      vi.mocked(generateText).mockResolvedValue({ text: "Ola" } as never);

      const res = await POST(makeRequest({ text: "Hello" }));
      const body = await res.json();
      expect(body.provider).toBe("google");
    });
  });
});
