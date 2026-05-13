import { describe, it, expect } from "vitest";
import { parsePapiaConfig, PAPIA_CONFIG_VERSION } from "./schema.js";

describe("parsePapiaConfig", () => {
  it("accepts a minimal config with only the version", () => {
    const result = parsePapiaConfig({ version: PAPIA_CONFIG_VERSION });

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.version).toBe(PAPIA_CONFIG_VERSION);
      expect(result.value.aiProvider).toBeUndefined();
    }
  });

  it("accepts a fully populated config with envVar key sourcing", () => {
    const result = parsePapiaConfig({
      version: PAPIA_CONFIG_VERSION,
      aiProvider: "google",
      aiModel: "gemini-2.5-flash",
      apiKey: { envVar: "MY_GOOGLE_KEY" },
    });

    expect(result.ok).toBe(true);
    if (result.ok && result.value.apiKey && "envVar" in result.value.apiKey) {
      expect(result.value.apiKey.envVar).toBe("MY_GOOGLE_KEY");
    }
  });

  it("accepts keychain key sourcing", () => {
    const result = parsePapiaConfig({
      version: PAPIA_CONFIG_VERSION,
      aiProvider: "anthropic",
      apiKey: {
        keychain: { service: "papia-studio", account: "anthropic-key" },
      },
    });

    expect(result.ok).toBe(true);
  });

  it("accepts literal key sourcing", () => {
    const result = parsePapiaConfig({
      version: PAPIA_CONFIG_VERSION,
      apiKey: { literal: "sk-ant-xxx" },
    });

    expect(result.ok).toBe(true);
  });

  it("rejects an unknown aiProvider", () => {
    const result = parsePapiaConfig({
      version: PAPIA_CONFIG_VERSION,
      aiProvider: "openrouter",
    });

    expect(result.ok).toBe(false);
  });

  it("rejects an unknown top-level field (.strict)", () => {
    const result = parsePapiaConfig({
      version: PAPIA_CONFIG_VERSION,
      banana: true,
    });

    expect(result.ok).toBe(false);
  });

  it("rejects a wrong version literal", () => {
    const result = parsePapiaConfig({ version: 2 });

    expect(result.ok).toBe(false);
  });

  it("rejects an apiKey object that mixes strategies", () => {
    const result = parsePapiaConfig({
      version: PAPIA_CONFIG_VERSION,
      apiKey: { envVar: "X", literal: "Y" },
    });

    expect(result.ok).toBe(false);
  });

  it("rejects an empty apiKey.envVar string", () => {
    const result = parsePapiaConfig({
      version: PAPIA_CONFIG_VERSION,
      apiKey: { envVar: "" },
    });

    expect(result.ok).toBe(false);
  });

  it("rejects an empty aiModel string", () => {
    const result = parsePapiaConfig({
      version: PAPIA_CONFIG_VERSION,
      aiModel: "",
    });

    expect(result.ok).toBe(false);
  });

  it("accepts alupec.strictSpec true", () => {
    const result = parsePapiaConfig({
      version: PAPIA_CONFIG_VERSION,
      alupec: { strictSpec: true },
    });

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.alupec?.strictSpec).toBe(true);
    }
  });

  it("accepts alupec.strictSpec false", () => {
    const result = parsePapiaConfig({
      version: PAPIA_CONFIG_VERSION,
      alupec: { strictSpec: false },
    });

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.alupec?.strictSpec).toBe(false);
    }
  });

  it("accepts an empty alupec object", () => {
    const result = parsePapiaConfig({
      version: PAPIA_CONFIG_VERSION,
      alupec: {},
    });

    expect(result.ok).toBe(true);
  });

  it("rejects alupec.strictSpec with non-boolean type", () => {
    const result = parsePapiaConfig({
      version: PAPIA_CONFIG_VERSION,
      alupec: { strictSpec: "yes" },
    });

    expect(result.ok).toBe(false);
  });

  it("rejects unknown fields inside alupec (.strict)", () => {
    const result = parsePapiaConfig({
      version: PAPIA_CONFIG_VERSION,
      alupec: { strictSpec: true, unknownField: true },
    });

    expect(result.ok).toBe(false);
  });
});
