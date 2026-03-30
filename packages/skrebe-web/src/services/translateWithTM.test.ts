import { describe, it, expect, vi, beforeEach } from "vitest";
import type { TMEntry } from "@papia/text-core";

// Mock translateToKriolu to avoid actual API calls
vi.mock("./translationService", () => ({
  translateToKriolu: vi.fn(),
}));

import { translateWithTM } from "./translateWithTM";
import { translateToKriolu } from "./translationService";

const mockTranslate = vi.mocked(translateToKriolu);

function makeTMEntry(
  source: string,
  target: string,
  sourceNormalized?: string
): TMEntry {
  return {
    id: `tm-${source}`,
    sourceText: source,
    targetText: target,
    sourceNormalized: sourceNormalized ?? source.toLowerCase().trim(),
    confidence: 1.0,
    approved: true,
    bundleId: "bundle-1",
    createdAt: "2026-01-01T00:00:00Z",
    updatedAt: "2026-01-01T00:00:00Z",
    sourceLanguage: "en",
    targetLanguage: "kea",
  };
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe("translateWithTM", () => {
  it("uses TM for all paragraphs when all match (skips LLM)", async () => {
    const tmEntries = [
      makeTMEntry("Hello", "Ola", "Hello"),
      makeTMEntry("Goodbye", "Adeus", "Goodbye"),
    ];

    const result = await translateWithTM(
      "Hello\n\nGoodbye",
      "Sotavento",
      tmEntries
    );

    expect(result.translation).toBe("Ola\n\nAdeus");
    expect(result.tmHits).toBe(2);
    expect(result.llmHits).toBe(0);
    expect(result.totalParagraphs).toBe(2);
    expect(result.provider).toBe("tm");
    expect(mockTranslate).not.toHaveBeenCalled();
  });

  it("sends only unmatched paragraphs to LLM", async () => {
    const tmEntries = [makeTMEntry("Hello", "Ola", "Hello")];

    mockTranslate.mockResolvedValue({
      translation: "Adeus",
      provider: "google",
      model: "gemini-2.0-flash",
    });

    const result = await translateWithTM(
      "Hello\n\nGoodbye",
      "Sotavento",
      tmEntries
    );

    expect(result.translation).toBe("Ola\n\nAdeus");
    expect(result.tmHits).toBe(1);
    expect(result.llmHits).toBe(1);
    expect(result.provider).toBe("hybrid");
    // LLM only received "Goodbye", not "Hello"
    expect(mockTranslate).toHaveBeenCalledWith(
      "Goodbye",
      "Sotavento",
      undefined
    );
  });

  it("falls through to LLM when TM has no matches", async () => {
    mockTranslate.mockResolvedValue({
      translation: "Ola\n\nAdeus",
      provider: "google",
    });

    const result = await translateWithTM(
      "Hello\n\nGoodbye",
      "Sotavento",
      [] // empty TM
    );

    expect(result.tmHits).toBe(0);
    expect(result.llmHits).toBe(2);
    expect(mockTranslate).toHaveBeenCalledWith(
      "Hello\n\nGoodbye",
      "Sotavento",
      undefined
    );
  });

  it("handles single paragraph with TM match", async () => {
    const tmEntries = [makeTMEntry("Hello world", "Ola mundu", "Hello world")];

    const result = await translateWithTM("Hello world", "Sotavento", tmEntries);

    expect(result.translation).toBe("Ola mundu");
    expect(result.tmHits).toBe(1);
    expect(result.llmHits).toBe(0);
    expect(mockTranslate).not.toHaveBeenCalled();
  });

  it("handles LLM returning fewer paragraphs than sent (defensive padding)", async () => {
    // Send 2 unmatched paragraphs but LLM returns only 1
    mockTranslate.mockResolvedValue({
      translation: "Ola",
      provider: "google",
    });

    const result = await translateWithTM(
      "Hello\n\nGoodbye",
      "Sotavento",
      [] // no TM matches
    );

    // Second paragraph should be padded with empty string
    expect(result.translation).toBe("Ola\n\n");
  });
});
