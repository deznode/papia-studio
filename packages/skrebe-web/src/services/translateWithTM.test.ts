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

  it("recovers correct alignment via per-paragraph fallback when the batch response merges paragraphs", async () => {
    // The batched call returns ONE paragraph for the TWO sent (the model
    // merged them). A positional remap would silently scramble the document,
    // so the service must fall back to translating each paragraph on its own.
    mockTranslate.mockImplementation(async (text: string) => {
      if (text === "Hello\n\nGoodbye") {
        return { translation: "OlaAdeus", provider: "google" }; // merged → 1 para
      }
      if (text === "Hello") return { translation: "Ola", provider: "google" };
      if (text === "Goodbye")
        return { translation: "Adeus", provider: "google" };
      return { translation: "", provider: "google" };
    });

    const result = await translateWithTM(
      "Hello\n\nGoodbye",
      "Sotavento",
      [] // no TM matches → both paragraphs go to the LLM
    );

    // Each paragraph lands in its correct slot — no off-by-one corruption.
    expect(result.translation).toBe("Ola\n\nAdeus");
    // 1 batch attempt + 2 per-paragraph recovery calls.
    expect(mockTranslate).toHaveBeenCalledTimes(3);
    expect(mockTranslate).toHaveBeenCalledWith("Hello", "Sotavento", undefined);
    expect(mockTranslate).toHaveBeenCalledWith(
      "Goodbye",
      "Sotavento",
      undefined
    );
  });

  it("uses the fast positional path (single call) when the batch count matches", async () => {
    // 2 sent, 2 returned → counts match → no per-paragraph fallback.
    mockTranslate.mockResolvedValue({
      translation: "Ola\n\nAdeus",
      provider: "google",
    });

    const result = await translateWithTM("Hello\n\nGoodbye", "Sotavento", []);

    expect(result.translation).toBe("Ola\n\nAdeus");
    expect(mockTranslate).toHaveBeenCalledTimes(1);
  });

  it("populates segmentBands parallel to source paragraphs (mixed match)", async () => {
    // Exact match for paragraph 1, fuzzy 85-94% match for paragraph 2 via
    // word swap, no match for paragraph 3 (sent to LLM).
    const tmEntries = [
      makeTMEntry("Hello world", "Ola mundu", "hello world"),
      makeTMEntry(
        "The cat is sleeping",
        "Gatu ta drumi",
        "the cat is sleeping"
      ),
    ];

    mockTranslate.mockResolvedValue({
      translation: "Adeus",
      provider: "google",
    });

    const result = await translateWithTM(
      "Hello world\n\nThe cat is sleeping now\n\nGoodbye",
      "Sotavento",
      tmEntries
    );

    expect(result.segmentBands).toBeDefined();
    expect(result.segmentBands).toHaveLength(3);
    // Paragraph 1: exact match → '100%'
    expect(result.segmentBands?.[0]).toBe("100%");
    // Paragraph 2: fuzzy match → some non-null band
    expect(result.segmentBands?.[1]).not.toBeNull();
    expect(["100%", "95-99%", "85-94%", "75-84%"]).toContain(
      result.segmentBands?.[1]
    );
    // Paragraph 3: no match → null (LLM fallback)
    expect(result.segmentBands?.[2]).toBeNull();
  });

  it("returns segmentBands: [] for empty source", async () => {
    const result = await translateWithTM("", "Sotavento", []);
    expect(result.segmentBands).toEqual([]);
    expect(result.segmentMatches).toEqual([]);
    expect(result.totalParagraphs).toBe(0);
  });

  it("populates segmentMatches with matched TM entry source/target", async () => {
    const tmEntries = [makeTMEntry("Hello world", "Ola mundu", "hello world")];

    mockTranslate.mockResolvedValue({
      translation: "Adeus",
      provider: "google",
    });

    const result = await translateWithTM(
      "Hello world\n\nGoodbye",
      "Sotavento",
      tmEntries
    );

    expect(result.segmentMatches).toHaveLength(2);
    expect(result.segmentMatches?.[0]).toEqual({
      source: "Hello world",
      target: "Ola mundu",
    });
    // Paragraph that fell through to the LLM has no TM entry.
    expect(result.segmentMatches?.[1]).toBeNull();
  });
});
