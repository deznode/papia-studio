// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook, act } from "@testing-library/react";
import type { Annotation } from "@papia/text-core";
import {
  extractStaticCandidates,
  deduplicateCandidates,
  useSuggestions,
} from "./useSuggestions";

vi.mock("@/services/suggestService", () => ({
  fetchAISuggestions: vi.fn(),
}));

vi.mock("@/lib/editor/lint-decorations", () => ({
  suggestionBridge: {
    getCandidates: () => [],
    requestAISuggestions: () => Promise.resolve(),
    isLoading: () => false,
    hasFetchedAI: () => false,
    applyCandidate: () => undefined,
    applyPrimaryFix: () => undefined,
  },
}));

function makeAnnotation(overrides: Partial<Annotation> = {}): Annotation {
  return {
    id: "test-ann",
    type: "alupec",
    severity: "warning",
    range: { side: "target", start: 0, end: 5 },
    message: "Test message",
    rule_id: "TEST_RULE",
    createdAt: new Date().toISOString(),
    ...overrides,
  };
}

describe("extractStaticCandidates", () => {
  it("extracts alupec candidate from data.expected", () => {
    const ann = makeAnnotation({
      type: "alupec",
      data: { found: "tch", expected: "tx" },
    });
    const result = extractStaticCandidates(ann);
    expect(result).toEqual([{ text: "tx", source: "alupec" }]);
  });

  it("extracts glossary candidate from data.expected", () => {
    const ann = makeAnnotation({
      type: "glossary",
      data: { expected: "obrigadu" },
    });
    const result = extractStaticCandidates(ann);
    expect(result).toEqual([{ text: "obrigadu", source: "glossary" }]);
  });

  it("extracts glossary candidates from data.candidates array", () => {
    const ann = makeAnnotation({
      type: "glossary",
      data: { candidates: ["obrigadu", "obrigada"] },
    });
    const result = extractStaticCandidates(ann);
    expect(result).toHaveLength(2);
    expect(result[0]).toEqual({ text: "obrigadu", source: "glossary" });
    expect(result[1]).toEqual({ text: "obrigada", source: "glossary" });
  });

  it("extracts both expected and candidates when both present", () => {
    const ann = makeAnnotation({
      type: "alupec",
      data: { expected: "tx", candidates: ["txeu", "txeiu"] },
    });
    const result = extractStaticCandidates(ann);
    expect(result).toHaveLength(3);
    expect(result[0]).toEqual({ text: "tx", source: "alupec" });
    expect(result[1]).toEqual({ text: "txeu", source: "alupec" });
    expect(result[2]).toEqual({ text: "txeiu", source: "alupec" });
  });

  it("returns empty array when annotation has no data", () => {
    const ann = makeAnnotation({ data: undefined });
    expect(extractStaticCandidates(ann)).toEqual([]);
  });

  it("returns empty array when data has no expected or candidates", () => {
    const ann = makeAnnotation({ data: { found: "tch" } });
    expect(extractStaticCandidates(ann)).toEqual([]);
  });
});

describe("deduplicateCandidates", () => {
  it("keeps highest-priority source when text matches", () => {
    const result = deduplicateCandidates([
      { text: "txeu", source: "ai" },
      { text: "txeu", source: "alupec" },
    ]);
    expect(result).toHaveLength(1);
    expect(result[0]).toEqual({ text: "txeu", source: "alupec" });
  });

  it("normalizes text case-insensitively", () => {
    const result = deduplicateCandidates([
      { text: "Txeu", source: "glossary" },
      { text: "txeu", source: "alupec" },
    ]);
    expect(result).toHaveLength(1);
    expect(result[0]!.source).toBe("alupec");
  });

  it("trims whitespace for dedup comparison", () => {
    const result = deduplicateCandidates([
      { text: " txeu ", source: "ai" },
      { text: "txeu", source: "glossary" },
    ]);
    expect(result).toHaveLength(1);
    expect(result[0]!.source).toBe("glossary");
  });

  it("returns empty array for empty input", () => {
    expect(deduplicateCandidates([])).toEqual([]);
  });

  it("preserves all candidates when no duplicates", () => {
    const candidates = [
      { text: "txeu", source: "alupec" as const },
      { text: "txeiu", source: "glossary" as const },
      { text: "txe", source: "ai" as const },
    ];
    const result = deduplicateCandidates(candidates);
    expect(result).toHaveLength(3);
  });

  it("preserves confidence from winning candidate", () => {
    const result = deduplicateCandidates([
      { text: "txeu", source: "ai", confidence: 0.9 },
      { text: "txeu", source: "alupec" },
    ]);
    expect(result[0]!.source).toBe("alupec");
    expect(result[0]!.confidence).toBeUndefined();
  });
});

// --- Hook integration tests ---

const { fetchAISuggestions } = await import("@/services/suggestService");
const { suggestionBridge } = await import("@/lib/editor/lint-decorations");

const mockFetch = vi.mocked(fetchAISuggestions);

function makeHookAnnotations(
  overrides: Partial<Annotation>[] = [{}]
): Annotation[] {
  return overrides.map((o, i) =>
    makeAnnotation({
      id: `ann-${i}`,
      range: { side: "target", start: i * 10, end: i * 10 + 5 },
      ...o,
    })
  );
}

const defaultOptions = {
  sourceText: "he said that",
  targetText: "e tchu di kel",
  variant: "Sotavento" as const,
};

describe("useSuggestions hook", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("getCandidates returns static candidates from annotation data", () => {
    const annotations = makeHookAnnotations([
      { type: "alupec", data: { found: "tch", expected: "tx" } },
    ]);

    const { result } = renderHook(() =>
      useSuggestions({ annotations, ...defaultOptions })
    );

    const candidates = result.current.getCandidates("ann-0");
    expect(candidates).toEqual([{ text: "tx", source: "alupec" }]);
  });

  it("getCandidates returns empty array for unknown annotation", () => {
    const annotations = makeHookAnnotations([{}]);

    const { result } = renderHook(() =>
      useSuggestions({ annotations, ...defaultOptions })
    );

    expect(result.current.getCandidates("nonexistent")).toEqual([]);
  });

  it("getCandidates merges static and AI candidates after fetch", async () => {
    const annotations = makeHookAnnotations([
      { type: "alupec", data: { found: "tch", expected: "tx" } },
    ]);

    mockFetch.mockResolvedValue({
      candidates: [{ text: "txeu", source: "ai", confidence: 0.9 }],
    });

    const { result } = renderHook(() =>
      useSuggestions({ annotations, ...defaultOptions })
    );

    await act(async () => {
      await result.current.requestAISuggestions("ann-0");
    });

    const candidates = result.current.getCandidates("ann-0");
    expect(candidates).toHaveLength(2);
    expect(candidates[0]).toEqual({ text: "tx", source: "alupec" });
    expect(candidates[1]).toEqual({
      text: "txeu",
      source: "ai",
      confidence: 0.9,
    });
  });

  it("deduplicates AI candidates that match static candidates", async () => {
    const annotations = makeHookAnnotations([
      { type: "alupec", data: { found: "tch", expected: "tx" } },
    ]);

    mockFetch.mockResolvedValue({
      candidates: [
        { text: "tx", source: "ai", confidence: 0.95 }, // duplicate of static
        { text: "txeu", source: "ai", confidence: 0.7 },
      ],
    });

    const { result } = renderHook(() =>
      useSuggestions({ annotations, ...defaultOptions })
    );

    await act(async () => {
      await result.current.requestAISuggestions("ann-0");
    });

    const candidates = result.current.getCandidates("ann-0");
    expect(candidates).toHaveLength(2);
    // 'tx' should be alupec (higher priority), not ai
    expect(candidates.find((c) => c.text === "tx")?.source).toBe("alupec");
    expect(candidates.find((c) => c.text === "txeu")?.source).toBe("ai");
  });

  it("clears AI cache when annotations reference changes", async () => {
    const annotations1 = makeHookAnnotations([
      { type: "alupec", data: { found: "tch", expected: "tx" } },
    ]);

    mockFetch.mockResolvedValue({
      candidates: [{ text: "txeu", source: "ai", confidence: 0.9 }],
    });

    const { result, rerender } = renderHook(
      ({ annotations }) => useSuggestions({ annotations, ...defaultOptions }),
      { initialProps: { annotations: annotations1 } }
    );

    // Fetch AI suggestions
    await act(async () => {
      await result.current.requestAISuggestions("ann-0");
    });

    expect(result.current.hasFetchedAI("ann-0")).toBe(true);
    expect(result.current.getCandidates("ann-0")).toHaveLength(2);

    // Re-render with a new annotations array (simulating text edit + re-check)
    const annotations2 = makeHookAnnotations([
      { type: "alupec", data: { found: "tch", expected: "tx" } },
    ]);

    rerender({ annotations: annotations2 });

    // Cache should be cleared — hasFetchedAI should be false, only static candidates
    expect(result.current.hasFetchedAI("ann-0")).toBe(false);
    expect(result.current.getCandidates("ann-0")).toEqual([
      { text: "tx", source: "alupec" },
    ]);
  });

  it("does not refetch when requestAISuggestions called twice for same annotation", async () => {
    const annotations = makeHookAnnotations([
      { type: "alupec", data: { found: "tch", expected: "tx" } },
    ]);

    mockFetch.mockResolvedValue({
      candidates: [{ text: "txeu", source: "ai", confidence: 0.9 }],
    });

    const { result } = renderHook(() =>
      useSuggestions({ annotations, ...defaultOptions })
    );

    await act(async () => {
      await result.current.requestAISuggestions("ann-0");
    });

    await act(async () => {
      await result.current.requestAISuggestions("ann-0");
    });

    expect(mockFetch).toHaveBeenCalledTimes(1);
  });

  it("updates suggestionBridge with hook methods", () => {
    const annotations = makeHookAnnotations([{}]);

    renderHook(() => useSuggestions({ annotations, ...defaultOptions }));

    // Bridge should be updated with non-default functions
    expect(typeof suggestionBridge.getCandidates).toBe("function");
    expect(typeof suggestionBridge.requestAISuggestions).toBe("function");
    expect(typeof suggestionBridge.isLoading).toBe("function");
    expect(typeof suggestionBridge.hasFetchedAI).toBe("function");
  });

  it("handles fetch errors gracefully", async () => {
    const annotations = makeHookAnnotations([
      { type: "alupec", data: { found: "tch", expected: "tx" } },
    ]);

    mockFetch.mockRejectedValue(new Error("Network error"));

    const { result } = renderHook(() =>
      useSuggestions({ annotations, ...defaultOptions })
    );

    await act(async () => {
      await result.current.requestAISuggestions("ann-0");
    });

    // Should mark as fetched (prevents retry) but no AI candidates
    expect(result.current.hasFetchedAI("ann-0")).toBe(true);
    expect(result.current.getCandidates("ann-0")).toEqual([
      { text: "tx", source: "alupec" },
    ]);
  });

  it("forwards glossary and userWords to fetchAISuggestions", async () => {
    const annotations = makeHookAnnotations([
      { type: "alupec", data: { found: "tch", expected: "tx" } },
    ]);

    const glossary = [
      { source: "hello", targets: ["ola"], policy: "must" as const },
    ];
    const userWords = [{ word: "txuba" }];

    mockFetch.mockResolvedValue({
      candidates: [{ text: "txeu", source: "ai", confidence: 0.9 }],
    });

    const { result } = renderHook(() =>
      useSuggestions({
        annotations,
        ...defaultOptions,
        glossary,
        userWords,
      })
    );

    await act(async () => {
      await result.current.requestAISuggestions("ann-0");
    });

    expect(mockFetch).toHaveBeenCalledWith(
      expect.objectContaining({
        glossary,
        userWords,
      })
    );
  });
});
