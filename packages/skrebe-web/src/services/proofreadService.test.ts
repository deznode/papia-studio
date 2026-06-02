import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  ProofreadCapError,
  ProofreadModelError,
  ProofreadRateLimitError,
  proofreadService,
  type ProofreadRunRequest,
} from "./proofreadService";
import * as apiKeyStore from "@/lib/api-key-store";

const mockFetch = vi.fn();

const baseRequest: ProofreadRunRequest = {
  mode: "single-paragraph",
  paragraphs: [
    {
      id: "abc12345:0",
      hash: "abc12345" + "0".repeat(32),
      text: "Mas kel kasa é grandi.",
      startOffset: 0,
    },
  ],
};

const baseResponse = {
  proposals: [
    {
      paragraphId: "abc12345:0",
      before: "Mas kel kasa é grandi.",
      after: "Ma kel kasa e grandi.",
      rationale: "fix",
      categories: ["orthography"],
      ruleIds: ["ALUPEC_CALQUE_MAS"],
    },
  ],
  provider: "google",
  model: "gemini-2.5-flash",
};

function mockOk(body: unknown, headers?: Headers) {
  mockFetch.mockResolvedValueOnce({
    ok: true,
    status: 200,
    json: () => Promise.resolve(body),
    headers: headers ?? new Headers(),
  });
}

function mockError(status: number, body: unknown) {
  mockFetch.mockResolvedValueOnce({
    ok: false,
    status,
    json: () => Promise.resolve(body),
    headers: new Headers(),
  });
}

describe("proofreadService.run", () => {
  beforeEach(() => {
    vi.stubGlobal("fetch", mockFetch);
    mockFetch.mockReset();
    vi.spyOn(apiKeyStore, "buildRequestHeaders").mockReturnValue({
      "Content-Type": "application/json",
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("returns proposals + provider + model on success", async () => {
    mockOk(baseResponse);
    const result = await proofreadService.run(baseRequest);
    expect(result.proposals).toEqual(baseResponse.proposals);
    expect(result.provider).toBe("google");
    expect(result.model).toBe("gemini-2.5-flash");
  });

  it("short-circuits an empty-paragraphs request without fetching", async () => {
    const result = await proofreadService.run({
      mode: "whole-doc",
      paragraphs: [],
    });
    expect(result).toEqual({ proposals: [], provider: "none" });
    expect(mockFetch).not.toHaveBeenCalled();
  });

  it("sends the request body with mode + paragraphs only when no options", async () => {
    mockOk(baseResponse);
    await proofreadService.run(baseRequest);
    const call = mockFetch.mock.calls[0]!;
    expect(call[0]).toBe("/api/proofread");
    const body = JSON.parse(call[1].body);
    expect(body.mode).toBe("single-paragraph");
    expect(body.paragraphs).toEqual(baseRequest.paragraphs);
    expect(body.glossary).toBeUndefined();
    expect(body.userWords).toBeUndefined();
    expect(body.dictionary).toBeUndefined();
    expect(body.ruleHints).toBeUndefined();
    expect(body.register).toBeUndefined();
    expect(body.skipStyle).toBeUndefined();
  });

  it("includes optional fields when present", async () => {
    mockOk(baseResponse);
    await proofreadService.run({
      ...baseRequest,
      options: {
        glossary: [{ source: "x", targets: ["y"], policy: "must" }],
        userWords: [{ word: "kasa" }],
        dictionary: [
          {
            collection: "PC",
            entries: [{ headword: "kasa", english: "house" }],
          },
        ],
        ruleHints: [
          {
            paragraphId: "abc12345:0",
            ruleId: "X",
            severity: "error",
            span: { start: 0, end: 1 },
            message: "x",
          },
        ],
        register: "formal",
        skipStyle: true,
      },
    });
    const body = JSON.parse(mockFetch.mock.calls[0]![1].body);
    expect(body.glossary).toBeDefined();
    expect(body.userWords).toBeDefined();
    expect(body.dictionary).toBeDefined();
    expect(body.ruleHints).toBeDefined();
    expect(body.register).toBe("formal");
    expect(body.skipStyle).toBe(true);
  });

  it("does NOT include glossary key for empty array (preserves cache invariance)", async () => {
    mockOk(baseResponse);
    await proofreadService.run({
      ...baseRequest,
      options: { glossary: [], userWords: [], dictionary: [] },
    });
    const body = JSON.parse(mockFetch.mock.calls[0]![1].body);
    expect(body.glossary).toBeUndefined();
    expect(body.userWords).toBeUndefined();
    expect(body.dictionary).toBeUndefined();
  });

  it("forwards BYOK provider + modelId via buildRequestHeaders", async () => {
    mockOk(baseResponse);
    await proofreadService.run({
      ...baseRequest,
      options: { provider: "anthropic", modelId: "claude-3" },
    });
    expect(apiKeyStore.buildRequestHeaders).toHaveBeenCalledWith(
      "anthropic",
      "claude-3"
    );
  });

  it("throws ProofreadCapError on 413", async () => {
    mockError(413, { error: "DOC_TOO_LARGE", cap: 20_000, received: 24_812 });
    await expect(proofreadService.run(baseRequest)).rejects.toBeInstanceOf(
      ProofreadCapError
    );
    mockError(413, { error: "TOO_MANY_PARAGRAPHS", cap: 200, received: 201 });
    try {
      await proofreadService.run(baseRequest);
    } catch (err) {
      expect(err).toBeInstanceOf(ProofreadCapError);
      const capErr = err as ProofreadCapError;
      expect(capErr.code).toBe("TOO_MANY_PARAGRAPHS");
      expect(capErr.cap).toBe(200);
      expect(capErr.received).toBe(201);
    }
  });

  it("throws ProofreadRateLimitError on 429 with resetAt", async () => {
    mockError(429, { error: "RATE_LIMITED", resetAt: "2026-06-01T22:00:00Z" });
    try {
      await proofreadService.run(baseRequest);
      throw new Error("expected throw");
    } catch (err) {
      expect(err).toBeInstanceOf(ProofreadRateLimitError);
      expect((err as ProofreadRateLimitError).resetAt).toBe(
        "2026-06-01T22:00:00Z"
      );
    }
  });

  it("throws ProofreadModelError on 500 with details", async () => {
    mockError(500, { error: "MODEL_ERROR", details: "upstream blew up" });
    try {
      await proofreadService.run(baseRequest);
      throw new Error("expected throw");
    } catch (err) {
      expect(err).toBeInstanceOf(ProofreadModelError);
      const modelErr = err as ProofreadModelError;
      expect(modelErr.details).toBe("upstream blew up");
      expect(modelErr.status).toBe(500);
    }
  });

  it("throws ProofreadModelError on 503", async () => {
    mockError(503, { error: "PROVIDER_UNAVAILABLE" });
    await expect(proofreadService.run(baseRequest)).rejects.toBeInstanceOf(
      ProofreadModelError
    );
  });

  it("throws ProofreadModelError on 401 with provider context", async () => {
    mockError(401, {
      error: "MODEL_ERROR",
      details: "Invalid Google API key.",
    });
    try {
      await proofreadService.run(baseRequest);
      throw new Error("expected throw");
    } catch (err) {
      expect(err).toBeInstanceOf(ProofreadModelError);
      const modelErr = err as ProofreadModelError;
      expect(modelErr.status).toBe(401);
      expect(modelErr.details).toMatch(/Invalid Google/);
    }
  });

  it("extracts rate-limit metadata from response headers on success", async () => {
    const headers = new Headers({
      "x-ratelimit-remaining": "4",
      "x-ratelimit-limit": "5",
      "x-ratelimit-reset": String(Math.floor(Date.now() / 1000) + 3600),
    });
    mockOk(baseResponse, headers);
    const result = await proofreadService.run(baseRequest);
    // The rate-limit extractor returns a structured object when present;
    // we just verify the field is populated (shape is exercised in
    // rate-limit-headers' own tests).
    expect(result.rateLimit).toBeDefined();
  });
});
