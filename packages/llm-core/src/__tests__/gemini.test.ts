import { beforeEach, describe, expect, it, vi } from "vitest";

import { createGeminiProvider } from "../providers/gemini.js";

const mockGenerateContent = vi.fn();
const mockGetGenerativeModel = vi.fn();

vi.mock("@google/generative-ai", () => ({
  GoogleGenerativeAI: class {
    getGenerativeModel = mockGetGenerativeModel;
  },
}));

type GenerationConfig = {
  temperature?: number;
  topK?: number;
  maxOutputTokens?: number;
};

function lastGenerationConfig(): GenerationConfig {
  const call = mockGetGenerativeModel.mock.calls[0];
  if (!call) throw new Error("getGenerativeModel was not called");
  const arg = call[0] as { generationConfig: GenerationConfig };
  return arg.generationConfig;
}

describe("createGeminiProvider — generationConfig", () => {
  beforeEach(() => {
    mockGenerateContent.mockReset();
    mockGetGenerativeModel.mockReset();
    mockGetGenerativeModel.mockReturnValue({
      generateContent: mockGenerateContent,
    });
    mockGenerateContent.mockResolvedValue({
      response: { text: () => "ok" },
    });
  });

  it("includes topK in generationConfig when provided", async () => {
    const provider = createGeminiProvider("k", "gemini-2.5-flash", { topK: 1 });
    await provider.generate("sys", "user");

    expect(lastGenerationConfig().topK).toBe(1);
  });

  it("omits topK from generationConfig when not provided", async () => {
    const provider = createGeminiProvider("k", "gemini-2.5-flash", {});
    await provider.generate("sys", "user");

    expect(lastGenerationConfig()).not.toHaveProperty("topK");
  });

  it("defaults temperature to 0.3 when omitted (existing behavior)", async () => {
    const provider = createGeminiProvider("k");
    await provider.generate("sys", "user");

    expect(lastGenerationConfig().temperature).toBe(0.3);
  });

  it("passes through explicit temperature override (covers existing path)", async () => {
    const provider = createGeminiProvider("k", "gemini-2.5-flash", {
      temperature: 0,
    });
    await provider.generate("sys", "user");

    expect(lastGenerationConfig().temperature).toBe(0);
  });

  it("supports temperature: 0 + topK: 1 together (eval variance suppression)", async () => {
    const provider = createGeminiProvider("k", "gemini-2.5-flash", {
      temperature: 0,
      topK: 1,
    });
    await provider.generate("sys", "user");

    const config = lastGenerationConfig();
    expect(config.temperature).toBe(0);
    expect(config.topK).toBe(1);
  });
});
