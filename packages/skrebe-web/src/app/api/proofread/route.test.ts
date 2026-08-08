import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { NextRequest } from "next/server";

vi.mock("@/lib/api-auth", () => ({
  checkAuthAndRateLimit: vi.fn(),
  withRateLimitHeaders: vi.fn((response: unknown) => response),
}));

vi.mock("@/lib/local-mode", () => ({
  isLocalMode: vi.fn(() => false),
}));

vi.mock("ai", () => ({
  generateObject: vi.fn(),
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
import { generateObject } from "ai";
import {
  getModel,
  isAuthError,
  ProviderKeyRequiredError,
} from "@/lib/model-factory";

type Body = Record<string, unknown>;

function makeRequest(
  body: Body,
  headers?: Record<string, string>
): NextRequest {
  return new NextRequest("http://localhost:3001/api/proofread", {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify(body),
  });
}

function validBody(overrides: Partial<Body> = {}): Body {
  return {
    mode: "single-paragraph",
    paragraphs: [
      {
        id: "abc12345:0",
        hash: "abc12345" + "0".repeat(32),
        text: "Mas kel kasa é grandi.",
        startOffset: 0,
      },
    ],
    ...overrides,
  };
}

function emptyResponse() {
  return { object: { proposals: [] } };
}

describe("POST /api/proofread", () => {
  const originalEnv = process.env.GOOGLE_GENERATIVE_AI_API_KEY;

  beforeEach(() => {
    // `vi.resetAllMocks` clears both call history AND custom implementations,
    // so per-test overrides (BYOK getModel, throwing getModel) don't leak
    // into the next test. We then re-establish the documented defaults below.
    vi.resetAllMocks();
    process.env.GOOGLE_GENERATIVE_AI_API_KEY = "test-key";
    vi.mocked(getModel).mockReturnValue({
      model: "mock-model" as never,
      provider: "google",
      modelId: "gemini-2.5-flash",
      byok: false,
    });
    vi.mocked(isAuthError).mockReturnValue(false);
    vi.mocked(isLocalMode).mockReturnValue(false);
    vi.mocked(checkAuthAndRateLimit).mockResolvedValue({
      userId: null,
      remaining: 4,
      limit: 5,
      resetAt: Date.now() + 3_600_000,
    });
    vi.mocked(generateObject).mockResolvedValue(emptyResponse() as never);
  });

  afterEach(() => {
    if (originalEnv !== undefined) {
      process.env.GOOGLE_GENERATIVE_AI_API_KEY = originalEnv;
    } else {
      delete process.env.GOOGLE_GENERATIVE_AI_API_KEY;
    }
  });

  // --- Request validation ---------------------------------------------------

  it("returns 400 INVALID_REQUEST when body fails Zod validation", async () => {
    const res = await POST(makeRequest({ mode: "invalid-mode" }));
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error).toBe("INVALID_REQUEST");
    expect(Array.isArray(body.details)).toBe(true);
    expect(body.details.length).toBeGreaterThan(0);
  });

  it("returns 400 INVALID_REQUEST when paragraphs is empty", async () => {
    const res = await POST(
      makeRequest({ mode: "single-paragraph", paragraphs: [] })
    );
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error).toBe("INVALID_REQUEST");
  });

  it("returns 400 INVALID_REQUEST when paragraph is missing required fields", async () => {
    const res = await POST(
      makeRequest({
        mode: "single-paragraph",
        paragraphs: [{ id: "a:0", text: "x" }],
      })
    );
    expect(res.status).toBe(400);
  });

  // --- Caps in declared order (FR-007) -------------------------------------

  it("returns 413 DOC_TOO_LARGE when total chars exceeds 20,000", async () => {
    const long = "a".repeat(20_001);
    const res = await POST(
      makeRequest({
        mode: "single-paragraph",
        paragraphs: [{ id: "a:0", hash: "h", text: long, startOffset: 0 }],
      })
    );
    expect(res.status).toBe(413);
    const body = await res.json();
    expect(body.error).toBe("DOC_TOO_LARGE");
    expect(body.cap).toBe(20_000);
    expect(body.received).toBe(20_001);
  });

  it("returns 413 TOO_MANY_PARAGRAPHS when paragraphs.length > 200", async () => {
    const paragraphs = Array.from({ length: 201 }, (_, i) => ({
      id: `p${i}:0`,
      hash: "h",
      text: "x",
      startOffset: i,
    }));
    const res = await POST(makeRequest({ mode: "whole-doc", paragraphs }));
    expect(res.status).toBe(413);
    const body = await res.json();
    expect(body.error).toBe("TOO_MANY_PARAGRAPHS");
    expect(body.cap).toBe(200);
    expect(body.received).toBe(201);
  });

  it("DOC_TOO_LARGE fires before TOO_MANY_PARAGRAPHS when both are exceeded", async () => {
    // 250 paragraphs of 100 chars each = 25,000 chars (both caps exceeded)
    const paragraphs = Array.from({ length: 250 }, (_, i) => ({
      id: `p${i}:0`,
      hash: "h",
      text: "a".repeat(100),
      startOffset: i * 100,
    }));
    const res = await POST(makeRequest({ mode: "whole-doc", paragraphs }));
    expect(res.status).toBe(413);
    const body = await res.json();
    expect(body.error).toBe("DOC_TOO_LARGE");
  });

  // --- Silent soft-caps (mirrors translate posture) -------------------------

  it("silently caps glossary at 50 (no 413)", async () => {
    const glossary = Array.from({ length: 60 }, (_, i) => ({
      source: `term${i}`,
      targets: [`target${i}`],
      policy: "must" as const,
    }));
    const res = await POST(makeRequest(validBody({ glossary })));
    expect(res.status).toBe(200);
    const call = vi.mocked(generateObject).mock.calls[0]![0] as {
      prompt: string;
    };
    expect(call.prompt).toContain("term49");
    expect(call.prompt).not.toContain("term59");
  });

  it("silently caps userWords at 100 (no 413)", async () => {
    const userWords = Array.from({ length: 120 }, (_, i) => ({
      word: `word_${String(i).padStart(3, "0")}`,
    }));
    const res = await POST(makeRequest(validBody({ userWords })));
    expect(res.status).toBe(200);
    const call = vi.mocked(generateObject).mock.calls[0]![0] as {
      prompt: string;
    };
    // Route-layer guarantee: no word past index 99 reaches the formatter.
    // (The userWords formatter has its own 800-char budget that trims earlier;
    //  we don't assert exact entry count here.)
    expect(call.prompt).toContain("word_000");
    expect(call.prompt).not.toContain("word_100");
    expect(call.prompt).not.toContain("word_119");
  });

  it("silently caps dictionary at 200 entries, dropping newest collections first", async () => {
    // 3 collections × 100 entries = 300 total → route caps to 200 (oldest +
    // middle kept; newest fully dropped). The dictionary FORMATTER then
    // applies its own 1000-char budget downstream, so we only assert the
    // newest-first eviction (the route's responsibility) — not exact entry
    // counts (the formatter's responsibility, tested elsewhere).
    const mkCollection = (name: string, prefix: string) => ({
      collection: name,
      entries: Array.from({ length: 100 }, (_, i) => ({
        headword: `${prefix}_${String(i).padStart(3, "0")}`,
        english: "x",
      })),
    });
    const dictionary = [
      mkCollection("Oldest", "old"),
      mkCollection("Middle", "mid"),
      mkCollection("Newest", "new"),
    ];
    const res = await POST(makeRequest(validBody({ dictionary })));
    expect(res.status).toBe(200);
    const call = vi.mocked(generateObject).mock.calls[0]![0] as {
      prompt: string;
    };
    // Oldest collection's leading entries are present.
    expect(call.prompt).toContain("old_000");
    // Newest collection is entirely dropped at the route layer (before formatting).
    expect(call.prompt).not.toContain("new_000");
  });

  it("silently caps ruleHints at 200 when errors alone exceed the cap (keeps first 200 errors, 0 warnings)", async () => {
    const hint = (i: number, severity: "error" | "warning") => ({
      paragraphId: "abc12345:0",
      ruleId: `RULE_${severity.toUpperCase()}_${String(i).padStart(3, "0")}`,
      severity,
      span: { start: 0, end: 1 },
      message: "x",
    });
    // 250 errors + 50 warnings = 300 total; errors alone (250) exceed 200 cap.
    // Expectation: first 200 errors win; all warnings are dropped.
    const ruleHints = [
      ...Array.from({ length: 250 }, (_, i) => hint(i, "error")),
      ...Array.from({ length: 50 }, (_, i) => hint(i, "warning")),
    ];
    const res = await POST(makeRequest(validBody({ ruleHints })));
    expect(res.status).toBe(200);
    const call = vi.mocked(generateObject).mock.calls[0]![0] as {
      prompt: string;
    };
    expect(call.prompt).toContain("RULE_ERROR_199");
    expect(call.prompt).not.toContain("RULE_ERROR_200");
    expect(call.prompt).not.toContain("RULE_WARNING_000");
  });

  it("silently caps ruleHints at 200, dropping warning before error", async () => {
    const hint = (i: number, severity: "error" | "warning") => ({
      paragraphId: "abc12345:0",
      ruleId: `RULE_${severity.toUpperCase()}_${i}`,
      severity,
      span: { start: 0, end: 1 },
      message: "x",
    });
    // 150 errors + 100 warnings = 250 total; keep all 150 errors + 50 oldest warnings
    const ruleHints = [
      ...Array.from({ length: 150 }, (_, i) => hint(i, "error")),
      ...Array.from({ length: 100 }, (_, i) => hint(i, "warning")),
    ];
    const res = await POST(makeRequest(validBody({ ruleHints })));
    expect(res.status).toBe(200);
    const call = vi.mocked(generateObject).mock.calls[0]![0] as {
      prompt: string;
    };
    expect(call.prompt).toContain("RULE_ERROR_149");
    expect(call.prompt).toContain("RULE_WARNING_49");
    // Warning index 50+ should have been dropped
    expect(call.prompt).not.toContain("RULE_WARNING_50");
  });

  // --- generateObject call posture ------------------------------------------

  it("calls generateObject with the proofread response schema", async () => {
    await POST(makeRequest(validBody()));
    const call = vi.mocked(generateObject).mock.calls[0]![0] as {
      schema?: unknown;
    };
    expect(call.schema).toBeDefined();
  });

  it("uses temperature 0 + topK 1 when x-eval-run: 1", async () => {
    await POST(makeRequest(validBody(), { "x-eval-run": "1" }));
    const call = vi.mocked(generateObject).mock.calls[0]![0] as {
      temperature: number;
      topK?: number;
    };
    expect(call.temperature).toBe(0);
    expect(call.topK).toBe(1);
  });

  it("uses non-zero temperature when not in eval mode", async () => {
    await POST(makeRequest(validBody()));
    const call = vi.mocked(generateObject).mock.calls[0]![0] as {
      temperature: number;
    };
    expect(call.temperature).toBeGreaterThan(0);
  });

  it("bypasses rate-limit when x-eval-run: 1 + google default", async () => {
    await POST(makeRequest(validBody(), { "x-eval-run": "1" }));
    expect(checkAuthAndRateLimit).not.toHaveBeenCalled();
  });

  // S1 hardening: the eval-run header is a dev/test affordance for the local
  // regression harness. In production it must be inert so a public caller
  // can't drain the server's `GOOGLE_GENERATIVE_AI_API_KEY` quota or pin
  // sampling to greedy via an unauthenticated header.
  it("does NOT bypass rate-limit when x-eval-run: 1 in production", async () => {
    vi.stubEnv("NODE_ENV", "production");
    try {
      await POST(makeRequest(validBody(), { "x-eval-run": "1" }));
      expect(checkAuthAndRateLimit).toHaveBeenCalled();
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it("does NOT pin sampling when x-eval-run: 1 in production", async () => {
    vi.stubEnv("NODE_ENV", "production");
    try {
      await POST(makeRequest(validBody(), { "x-eval-run": "1" }));
      const call = vi.mocked(generateObject).mock.calls[0]![0] as {
        temperature: number;
        topK?: number;
      };
      expect(call.temperature).toBeGreaterThan(0);
      expect(call.topK).toBeUndefined();
    } finally {
      vi.unstubAllEnvs();
    }
  });

  // --- Server-side response filtering --------------------------------------

  it("drops proposals with unknown paragraphId", async () => {
    vi.mocked(generateObject).mockResolvedValue({
      object: {
        proposals: [
          {
            paragraphId: "ghost:9999",
            before: "Mas kel kasa é grandi.",
            after: "Ma kel kasa e grandi.",
            rationale: "fix",
            categories: ["orthography"],
            ruleIds: [],
          },
        ],
      },
    } as never);
    const res = await POST(makeRequest(validBody()));
    const body = await res.json();
    expect(body.proposals).toEqual([]);
  });

  it("drops proposals where before doesn't match the request paragraph text", async () => {
    vi.mocked(generateObject).mockResolvedValue({
      object: {
        proposals: [
          {
            paragraphId: "abc12345:0",
            before: "Completely different text the LLM made up",
            after: "anything",
            rationale: "fabricated",
            categories: ["orthography"],
            ruleIds: [],
          },
        ],
      },
    } as never);
    const res = await POST(makeRequest(validBody()));
    const body = await res.json();
    expect(body.proposals).toEqual([]);
  });

  it("drops pure-style proposals when skipStyle: true", async () => {
    vi.mocked(generateObject).mockResolvedValue({
      object: {
        proposals: [
          {
            paragraphId: "abc12345:0",
            before: "Mas kel kasa é grandi.",
            after: "Mas kel kasa e grandi com mais clareza.",
            rationale: "style",
            categories: ["style"],
            ruleIds: [],
          },
        ],
      },
    } as never);
    const res = await POST(makeRequest(validBody({ skipStyle: true })));
    const body = await res.json();
    expect(body.proposals).toEqual([]);
  });

  // The schema no longer caps `rationale`, because rejecting there discards
  // the entire response. The cap moves here, where an over-long rationale
  // costs only its own tail.
  it("truncates rationale to 200 chars", async () => {
    vi.mocked(generateObject).mockResolvedValue({
      object: {
        proposals: [
          {
            paragraphId: "abc12345:0",
            before: "Mas kel kasa é grandi.",
            after: "Ma kel kasa e grandi.",
            rationale: "x".repeat(250),
            categories: ["orthography"],
            ruleIds: [],
          },
        ],
      },
    } as never);
    const res = await POST(makeRequest(validBody()));
    const body = await res.json();
    expect(body.proposals).toHaveLength(1);
    expect(body.proposals[0].rationale).toHaveLength(200);
  });

  // A model that answers "this paragraph is already clean" with a no-op
  // proposal instead of an empty `proposals` array used to 500 the whole
  // request via schema rejection. It must degrade to "no proposals".
  it("drops empty-category proposals instead of failing the response", async () => {
    vi.mocked(generateObject).mockResolvedValue({
      object: {
        proposals: [
          {
            paragraphId: "abc12345:0",
            before: "Mas kel kasa é grandi.",
            after: "Mas kel kasa é grandi.",
            rationale: "The paragraph is already compliant.",
            categories: [],
            ruleIds: [],
          },
        ],
      },
    } as never);
    const res = await POST(makeRequest(validBody()));
    expect(res.status).toBe(200);
    expect((await res.json()).proposals).toEqual([]);
  });

  it("keeps good proposals when a no-op proposal shares the batch", async () => {
    vi.mocked(generateObject).mockResolvedValue({
      object: {
        proposals: [
          {
            paragraphId: "abc12345:0",
            before: "Mas kel kasa é grandi.",
            after: "Mas kel kasa é grandi.",
            rationale: "Already compliant.",
            categories: [],
            ruleIds: [],
          },
          {
            paragraphId: "abc12345:0",
            before: "Mas kel kasa é grandi.",
            after: "Ma kel kasa e grandi.",
            rationale: "PT calque + acute accent.",
            categories: ["orthography"],
            ruleIds: ["ALUPEC_CALQUE_MAS"],
          },
        ],
      },
    } as never);
    const res = await POST(makeRequest(validBody()));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.proposals).toHaveLength(1);
    expect(body.proposals[0].after).toBe("Ma kel kasa e grandi.");
  });

  it("strips style tag from mixed-category proposals when skipStyle: true", async () => {
    vi.mocked(generateObject).mockResolvedValue({
      object: {
        proposals: [
          {
            paragraphId: "abc12345:0",
            before: "Mas kel kasa é grandi.",
            after: "Ma kel kasa e grandi.",
            rationale: "fix",
            categories: ["orthography", "style"],
            ruleIds: ["X"],
          },
        ],
      },
    } as never);
    const res = await POST(makeRequest(validBody({ skipStyle: true })));
    const body = await res.json();
    expect(body.proposals).toHaveLength(1);
    expect(body.proposals[0].categories).toEqual(["orthography"]);
  });

  it("drops pure-register proposals when register: neutral", async () => {
    vi.mocked(generateObject).mockResolvedValue({
      object: {
        proposals: [
          {
            paragraphId: "abc12345:0",
            before: "Mas kel kasa é grandi.",
            after: "Mas kel kasa é grande mesmu.",
            rationale: "register",
            categories: ["register"],
            ruleIds: [],
          },
        ],
      },
    } as never);
    const res = await POST(makeRequest(validBody({ register: "neutral" })));
    const body = await res.json();
    expect(body.proposals).toEqual([]);
  });

  it("keeps register-tagged proposals when register: formal", async () => {
    vi.mocked(generateObject).mockResolvedValue({
      object: {
        proposals: [
          {
            paragraphId: "abc12345:0",
            before: "Mas kel kasa é grandi.",
            after: "Mas a casa é grande, senhor.",
            rationale: "register",
            categories: ["register"],
            ruleIds: [],
          },
        ],
      },
    } as never);
    const res = await POST(makeRequest(validBody({ register: "formal" })));
    const body = await res.json();
    expect(body.proposals).toHaveLength(1);
  });

  it("returns valid proposals untouched when nothing to filter", async () => {
    const proposal = {
      paragraphId: "abc12345:0",
      before: "Mas kel kasa é grandi.",
      after: "Ma kel kasa e grandi.",
      rationale: "ALUPEC fix",
      categories: ["orthography"],
      ruleIds: ["ALUPEC_CALQUE_MAS"],
    };
    vi.mocked(generateObject).mockResolvedValue({
      object: { proposals: [proposal] },
    } as never);
    const res = await POST(makeRequest(validBody()));
    const body = await res.json();
    expect(body.proposals).toEqual([proposal]);
  });

  // --- Response envelope ----------------------------------------------------

  it("returns 200 with proposals + provider + model", async () => {
    const res = await POST(makeRequest(validBody()));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.proposals).toEqual([]);
    expect(body.provider).toBe("google");
    expect(body.model).toBe("gemini-2.5-flash");
  });

  it("includes byok: true when request used BYOK", async () => {
    vi.mocked(getModel).mockReturnValue({
      model: "mock-byok-model" as never,
      provider: "google",
      modelId: "gemini-2.5-flash",
      byok: true,
    });
    const res = await POST(makeRequest(validBody()));
    const body = await res.json();
    expect(body.byok).toBe(true);
  });

  it("calls withRateLimitHeaders on non-BYOK success", async () => {
    await POST(makeRequest(validBody()));
    expect(withRateLimitHeaders).toHaveBeenCalled();
  });

  it("skips rate-limit when BYOK", async () => {
    vi.mocked(getModel).mockReturnValue({
      model: "mock-byok-model" as never,
      provider: "google",
      modelId: "gemini-2.5-flash",
      byok: true,
    });
    await POST(makeRequest(validBody()));
    expect(checkAuthAndRateLimit).not.toHaveBeenCalled();
    expect(withRateLimitHeaders).not.toHaveBeenCalled();
  });

  // --- Error paths ----------------------------------------------------------

  it("returns 401 PROVIDER_KEY_REQUIRED when BYOK provider has no key", async () => {
    vi.mocked(getModel).mockImplementation(() => {
      throw new ProviderKeyRequiredError("anthropic");
    });
    const res = await POST(makeRequest(validBody()));
    expect(res.status).toBe(401);
    const body = await res.json();
    expect(body.error).toBe("PROVIDER_KEY_REQUIRED");
    expect(body.provider).toBe("anthropic");
  });

  it("returns 500 MODEL_ERROR with fixed details string on non-BYOK path", async () => {
    // S2: server-key requests must not leak the underlying error message;
    // mirrors `api/translate/route.ts`'s fixed-string posture.
    vi.mocked(generateObject).mockRejectedValue(new Error("upstream blew up"));
    const res = await POST(makeRequest(validBody()));
    expect(res.status).toBe(500);
    const body = await res.json();
    expect(body.error).toBe("MODEL_ERROR");
    expect(body.details).toBe("Proofread failed");
  });

  it("returns 500 MODEL_ERROR with error.message details on BYOK path", async () => {
    // S2: BYOK callers own the upstream key, so surfacing the provider's
    // message is useful (and matches the existing 401 BYOK posture below).
    vi.mocked(getModel).mockReturnValue({
      model: "mock-byok-model" as never,
      provider: "google",
      modelId: "gemini-2.5-flash",
      byok: true,
    });
    vi.mocked(generateObject).mockRejectedValue(new Error("upstream blew up"));
    const res = await POST(makeRequest(validBody()));
    expect(res.status).toBe(500);
    const body = await res.json();
    expect(body.error).toBe("MODEL_ERROR");
    expect(body.details).toBe("upstream blew up");
  });

  it("returns 401 MODEL_ERROR with provider name when BYOK auth fails", async () => {
    vi.mocked(getModel).mockReturnValue({
      model: "mock-byok-model" as never,
      provider: "google",
      modelId: "gemini-2.5-flash",
      byok: true,
    });
    vi.mocked(isAuthError).mockReturnValue(true);
    vi.mocked(generateObject).mockRejectedValue(new Error("401 Unauthorized"));
    const res = await POST(makeRequest(validBody()));
    expect(res.status).toBe(401);
    const body = await res.json();
    expect(body.error).toBe("MODEL_ERROR");
    expect(body.details).toMatch(/Invalid Google/);
  });

  // --- Local mode ----------------------------------------------------------

  describe("local mode (PAPIA_LOCAL_MODE=1)", () => {
    it("skips rate limiting when checkAuthAndRateLimit returns null", async () => {
      vi.mocked(checkAuthAndRateLimit).mockResolvedValue(null);
      const res = await POST(makeRequest(validBody()));
      expect(res.status).toBe(200);
      expect(withRateLimitHeaders).not.toHaveBeenCalled();
    });

    it("does not 500 on missing GOOGLE_GENERATIVE_AI_API_KEY", async () => {
      vi.mocked(isLocalMode).mockReturnValue(true);
      vi.mocked(checkAuthAndRateLimit).mockResolvedValue(null);
      delete process.env.GOOGLE_GENERATIVE_AI_API_KEY;
      const res = await POST(makeRequest(validBody()));
      expect(res.status).toBe(200);
    });
  });
});
