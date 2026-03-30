// @vitest-environment happy-dom
import { describe, it, expect, beforeEach } from "vitest";
import {
  getApiKey,
  setApiKey,
  removeApiKey,
  hasApiKey,
  hasAnyApiKey,
  removeAllApiKeys,
  buildRequestHeaders,
  // Deprecated aliases
  getGeminiApiKey,
  setGeminiApiKey,
  removeGeminiApiKey,
  hasGeminiApiKey,
} from "./api-key-store";

// Valid keys per provider
const VALID_GOOGLE_KEY = "AIzaSyB1234567890abcdefghijklmnopqrstuv";
const VALID_ANTHROPIC_KEY = "sk-ant-api03-abcdefghijklmnopqrstuvwxyz";
const VALID_OPENAI_KEY = "sk-proj-abcdefghijklmnopqrstuvwxyz";

beforeEach(() => {
  localStorage.clear();
});

describe("multi-provider api-key-store", () => {
  describe("per-provider CRUD", () => {
    it("getApiKey returns null when no key is stored", () => {
      expect(getApiKey("google")).toBeNull();
      expect(getApiKey("anthropic")).toBeNull();
      expect(getApiKey("openai")).toBeNull();
    });

    it("setApiKey stores a key that getApiKey retrieves", () => {
      setApiKey("google", VALID_GOOGLE_KEY);
      expect(getApiKey("google")).toBe(VALID_GOOGLE_KEY);
      expect(getApiKey("anthropic")).toBeNull();
    });

    it("setApiKey works for Anthropic", () => {
      setApiKey("anthropic", VALID_ANTHROPIC_KEY);
      expect(getApiKey("anthropic")).toBe(VALID_ANTHROPIC_KEY);
    });

    it("setApiKey works for OpenAI", () => {
      setApiKey("openai", VALID_OPENAI_KEY);
      expect(getApiKey("openai")).toBe(VALID_OPENAI_KEY);
    });

    it("removeApiKey removes only the target provider key", () => {
      setApiKey("google", VALID_GOOGLE_KEY);
      setApiKey("anthropic", VALID_ANTHROPIC_KEY);
      removeApiKey("google");
      expect(getApiKey("google")).toBeNull();
      expect(getApiKey("anthropic")).toBe(VALID_ANTHROPIC_KEY);
    });

    it("hasApiKey returns correct boolean", () => {
      expect(hasApiKey("google")).toBe(false);
      setApiKey("google", VALID_GOOGLE_KEY);
      expect(hasApiKey("google")).toBe(true);
    });
  });

  describe("aggregate operations", () => {
    it("hasAnyApiKey returns false when no keys stored", () => {
      expect(hasAnyApiKey()).toBe(false);
    });

    it("hasAnyApiKey returns true when any key is stored", () => {
      setApiKey("anthropic", VALID_ANTHROPIC_KEY);
      expect(hasAnyApiKey()).toBe(true);
    });

    it("removeAllApiKeys clears all provider keys", () => {
      setApiKey("google", VALID_GOOGLE_KEY);
      setApiKey("anthropic", VALID_ANTHROPIC_KEY);
      setApiKey("openai", VALID_OPENAI_KEY);
      removeAllApiKeys();
      expect(hasAnyApiKey()).toBe(false);
    });
  });

  describe("key validation", () => {
    it("rejects invalid Google key format", () => {
      expect(() => setApiKey("google", "not-valid")).toThrow(
        "Invalid API key format for google"
      );
    });

    it("rejects invalid Anthropic key format", () => {
      expect(() => setApiKey("anthropic", "not-valid")).toThrow(
        "Invalid API key format for anthropic"
      );
    });

    it("rejects invalid OpenAI key format", () => {
      expect(() => setApiKey("openai", "not-valid")).toThrow(
        "Invalid API key format for openai"
      );
    });
  });

  describe("buildRequestHeaders", () => {
    it("includes provider header", () => {
      const headers = buildRequestHeaders("anthropic");
      expect(headers["x-ai-provider"]).toBe("anthropic");
    });

    it("includes model header when provided", () => {
      const headers = buildRequestHeaders(
        "google",
        "gemini-2.5-pro-preview-06-05"
      );
      expect(headers["x-ai-model"]).toBe("gemini-2.5-pro-preview-06-05");
    });

    it("does not include model header when omitted", () => {
      const headers = buildRequestHeaders("google");
      expect(headers["x-ai-model"]).toBeUndefined();
    });

    it("includes BYOK header when key is stored", () => {
      setApiKey("google", VALID_GOOGLE_KEY);
      const headers = buildRequestHeaders("google");
      expect(headers["x-user-api-key"]).toBe(VALID_GOOGLE_KEY);
    });

    it("does not include BYOK header when no key stored", () => {
      const headers = buildRequestHeaders("google");
      expect(headers["x-user-api-key"]).toBeUndefined();
    });

    it("defaults provider to google when omitted", () => {
      const headers = buildRequestHeaders();
      expect(headers["x-ai-provider"]).toBe("google");
    });
  });

  describe("deprecated aliases", () => {
    it('getGeminiApiKey delegates to getApiKey("google")', () => {
      setApiKey("google", VALID_GOOGLE_KEY);
      expect(getGeminiApiKey()).toBe(VALID_GOOGLE_KEY);
    });

    it('setGeminiApiKey delegates to setApiKey("google")', () => {
      setGeminiApiKey(VALID_GOOGLE_KEY);
      expect(getApiKey("google")).toBe(VALID_GOOGLE_KEY);
    });

    it('removeGeminiApiKey delegates to removeApiKey("google")', () => {
      setApiKey("google", VALID_GOOGLE_KEY);
      removeGeminiApiKey();
      expect(getApiKey("google")).toBeNull();
    });

    it('hasGeminiApiKey delegates to hasApiKey("google")', () => {
      expect(hasGeminiApiKey()).toBe(false);
      setApiKey("google", VALID_GOOGLE_KEY);
      expect(hasGeminiApiKey()).toBe(true);
    });
  });
});
