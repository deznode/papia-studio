import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

vi.mock("@ai-sdk/google", () => {
  const googleDefault = vi.fn(() => "google-default-model");
  const googleCustom = vi.fn(() => "google-custom-model");
  return {
    google: googleDefault,
    createGoogleGenerativeAI: vi.fn(() => googleCustom),
  };
});

vi.mock("@ai-sdk/anthropic", () => {
  const anthropicModel = vi.fn(() => "anthropic-model");
  return { createAnthropic: vi.fn(() => anthropicModel) };
});

vi.mock("@ai-sdk/openai", () => {
  const openaiModel = vi.fn(() => "openai-model");
  return { createOpenAI: vi.fn(() => openaiModel) };
});

import {
  getModel,
  ProviderKeyRequiredError,
  isAuthError,
} from "./model-factory";
import { google, createGoogleGenerativeAI } from "@ai-sdk/google";
import { createAnthropic } from "@ai-sdk/anthropic";
import { createOpenAI } from "@ai-sdk/openai";

function makeRequest(headers?: Record<string, string>): NextRequest {
  return new NextRequest("http://localhost:3001/api/translate", {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify({ text: "Hello" }),
  });
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe("getModel", () => {
  describe("Google provider", () => {
    it("returns Google server-key model when no headers", () => {
      const result = getModel(makeRequest());
      expect(result.provider).toBe("google");
      expect(result.modelId).toBe("gemini-2.5-flash");
      expect(result.byok).toBe(false);
      expect(google).toHaveBeenCalledWith("gemini-2.5-flash");
    });

    it("ignores x-ai-model header when using system key", () => {
      const result = getModel(
        makeRequest({ "x-ai-model": "gemini-2.5-pro-preview-06-05" })
      );
      expect(result.modelId).toBe("gemini-2.5-flash");
      expect(google).toHaveBeenCalledWith("gemini-2.5-flash");
    });

    it("uses custom model when BYOK + x-ai-model header set", () => {
      const result = getModel(
        makeRequest({
          "x-ai-provider": "google",
          "x-user-api-key": "AIzaTestKey123",
          "x-ai-model": "gemini-2.5-pro-preview-06-05",
        })
      );
      expect(result.modelId).toBe("gemini-2.5-pro-preview-06-05");
      expect(result.byok).toBe(true);
    });

    it("uses BYOK when x-user-api-key header set", () => {
      const result = getModel(
        makeRequest({
          "x-ai-provider": "google",
          "x-user-api-key": "AIzaTestKey123",
        })
      );
      expect(result.provider).toBe("google");
      expect(result.byok).toBe(true);
      expect(createGoogleGenerativeAI).toHaveBeenCalledWith({
        apiKey: "AIzaTestKey123",
      });
    });
  });

  describe("Anthropic provider", () => {
    it("returns Anthropic model with BYOK", () => {
      const result = getModel(
        makeRequest({
          "x-ai-provider": "anthropic",
          "x-user-api-key": "sk-ant-test-key",
        })
      );
      expect(result.provider).toBe("anthropic");
      expect(result.modelId).toBe("claude-sonnet-4-6");
      expect(result.byok).toBe(true);
      expect(createAnthropic).toHaveBeenCalledWith({
        apiKey: "sk-ant-test-key",
      });
    });

    it("throws ProviderKeyRequiredError without BYOK", () => {
      expect(() =>
        getModel(makeRequest({ "x-ai-provider": "anthropic" }))
      ).toThrow(ProviderKeyRequiredError);
    });

    it("uses custom model when specified", () => {
      const result = getModel(
        makeRequest({
          "x-ai-provider": "anthropic",
          "x-ai-model": "claude-haiku-4-5-20251001",
          "x-user-api-key": "sk-ant-test-key",
        })
      );
      expect(result.modelId).toBe("claude-haiku-4-5-20251001");
    });
  });

  describe("OpenAI provider", () => {
    it("returns OpenAI model with BYOK", () => {
      const result = getModel(
        makeRequest({
          "x-ai-provider": "openai",
          "x-user-api-key": "sk-test-key",
        })
      );
      expect(result.provider).toBe("openai");
      expect(result.modelId).toBe("gpt-4.1-mini");
      expect(result.byok).toBe(true);
      expect(createOpenAI).toHaveBeenCalledWith({ apiKey: "sk-test-key" });
    });

    it("throws ProviderKeyRequiredError without BYOK", () => {
      expect(() =>
        getModel(makeRequest({ "x-ai-provider": "openai" }))
      ).toThrow(ProviderKeyRequiredError);
    });
  });

  describe("fallback behavior", () => {
    it("falls back to Google for unknown provider", () => {
      const result = getModel(makeRequest({ "x-ai-provider": "unknown" }));
      expect(result.provider).toBe("google");
    });
  });
});

describe("ProviderKeyRequiredError", () => {
  it("includes provider name in message", () => {
    const error = new ProviderKeyRequiredError("anthropic");
    expect(error.message).toContain("Anthropic Claude");
    expect(error.provider).toBe("anthropic");
  });
});

describe("isAuthError", () => {
  it('returns true for "api key not valid" errors', () => {
    expect(isAuthError(new Error("API key not valid"))).toBe(true);
  });

  it('returns true for "unauthorized" errors', () => {
    expect(isAuthError(new Error("Unauthorized"))).toBe(true);
  });

  it('returns true for "incorrect api key" errors', () => {
    expect(isAuthError(new Error("Incorrect API key provided"))).toBe(true);
  });

  it('returns true for "authentication" errors', () => {
    expect(isAuthError(new Error("Authentication failed"))).toBe(true);
  });

  it("returns false for non-auth errors", () => {
    expect(isAuthError(new Error("Network timeout"))).toBe(false);
  });

  it("returns false for non-Error values", () => {
    expect(isAuthError("some string")).toBe(false);
    expect(isAuthError(null)).toBe(false);
  });
});
