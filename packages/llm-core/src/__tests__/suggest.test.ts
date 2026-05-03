import { describe, expect, it, vi } from "vitest";

import type { LLMProvider } from "../providers/types.js";
import { parseSuggestions, suggest } from "../suggest.js";
import type { SuggestOptions } from "../types.js";

function makeOptions(overrides: Partial<SuggestOptions> = {}): SuggestOptions {
  return {
    text: "tchuba",
    sourceLanguage: "en",
    targetLanguage: "kv",
    variant: "general",
    glossary: [],
    apiKey: "test-key",
    ...overrides,
  };
}

function mockProvider(response: string): LLMProvider {
  return {
    generate: vi.fn().mockResolvedValue(response),
  };
}

describe("parseSuggestions", () => {
  it("parses a strict JSON array", () => {
    const result = parseSuggestions(
      '[{"text":"txuba","confidence":0.95},{"text":"chuva","confidence":0.4}]',
    );
    expect(result).toEqual([
      { text: "txuba", confidence: 0.95 },
      { text: "chuva", confidence: 0.4 },
    ]);
  });

  it("recovers from a fenced/markdown-wrapped response", () => {
    const result = parseSuggestions(
      '```json\n[{"text":"txuba","confidence":0.9}]\n```',
    );
    expect(result).toEqual([{ text: "txuba", confidence: 0.9 }]);
  });

  it("returns empty array on garbage input", () => {
    expect(parseSuggestions("not json at all")).toEqual([]);
    expect(parseSuggestions("")).toEqual([]);
    expect(parseSuggestions("   ")).toEqual([]);
  });

  it("filters out candidates without text", () => {
    const result = parseSuggestions(
      '[{"text":"txuba"},{"confidence":0.5},{"text":""}]',
    );
    expect(result).toEqual([{ text: "txuba" }]);
  });

  it("preserves rationale strings when present", () => {
    const result = parseSuggestions(
      '[{"text":"txuba","rationale":"ALUPEC digraph"}]',
    );
    expect(result).toEqual([
      { text: "txuba", rationale: "ALUPEC digraph" },
    ]);
  });
});

describe("suggest", () => {
  it("throws when apiKey is empty and no provider override", async () => {
    await expect(
      suggest(makeOptions({ apiKey: "" })),
    ).rejects.toThrow(/apiKey is required/);
  });

  it("returns parsed candidates from a mocked provider", async () => {
    const provider = mockProvider(
      '[{"text":"txuba","confidence":0.95},{"text":"txubinha","confidence":0.7}]',
    );

    const result = await suggest(makeOptions(), provider);

    expect(result).toEqual([
      { text: "txuba", confidence: 0.95 },
      { text: "txubinha", confidence: 0.7 },
    ]);
    expect(provider.generate).toHaveBeenCalledTimes(1);
  });

  it("forwards AbortSignal to the provider", async () => {
    const provider = mockProvider("[]");
    const controller = new AbortController();

    await suggest(makeOptions({ signal: controller.signal }), provider);

    const call = (provider.generate as ReturnType<typeof vi.fn>).mock.calls[0];
    expect(call?.[2]).toBe(controller.signal);
  });

  it("rejects with the provider's abort error when cancelled", async () => {
    const abortError = Object.assign(new Error("Aborted"), {
      name: "AbortError",
    });
    const provider: LLMProvider = {
      generate: vi.fn().mockRejectedValue(abortError),
    };

    await expect(suggest(makeOptions(), provider)).rejects.toBe(abortError);
  });

  it("does not log the API key on failure", async () => {
    const provider: LLMProvider = {
      generate: vi.fn().mockRejectedValue(new Error("upstream failure")),
    };
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    await expect(
      suggest(makeOptions({ apiKey: "secret-leak-canary" }), provider),
    ).rejects.toThrow(/upstream failure/);

    for (const call of errorSpy.mock.calls) {
      expect(JSON.stringify(call)).not.toContain("secret-leak-canary");
    }
    errorSpy.mockRestore();
  });
});
