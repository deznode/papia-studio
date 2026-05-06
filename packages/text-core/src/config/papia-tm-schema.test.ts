import { describe, expect, it } from "vitest";
import { PAPIA_TM_VERSION, parsePapiaTM } from "./papia-tm-schema.js";

describe("parsePapiaTM", () => {
  it("accepts a minimal TM file with no entries", () => {
    const result = parsePapiaTM({
      version: PAPIA_TM_VERSION,
      entries: [],
    });

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.version).toBe(PAPIA_TM_VERSION);
      expect(result.value.entries).toEqual([]);
    }
  });

  it("accepts a TM file with required-only entries", () => {
    const result = parsePapiaTM({
      version: PAPIA_TM_VERSION,
      entries: [
        { source: "Hello, world", target: "Olá, mundo" },
        { source: "Goodbye", target: "Tchau" },
      ],
    });

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.entries).toHaveLength(2);
      expect(result.value.entries[0]?.source).toBe("Hello, world");
    }
  });

  it("accepts entries with optional score and hash", () => {
    const result = parsePapiaTM({
      version: PAPIA_TM_VERSION,
      entries: [
        {
          source: "Hello",
          target: "Olá",
          score: 1.0,
          hash: "sha256:abc123",
        },
        {
          source: "Goodbye",
          target: "Tchau",
          score: 0.95,
        },
      ],
    });

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.entries[0]?.score).toBe(1.0);
      expect(result.value.entries[0]?.hash).toBe("sha256:abc123");
    }
  });

  it("accepts the optional $schema field", () => {
    const result = parsePapiaTM({
      $schema: "https://papia-studio.dev/schemas/tm-v1.json",
      version: PAPIA_TM_VERSION,
      entries: [],
    });

    expect(result.ok).toBe(true);
  });

  it("rejects a missing version field", () => {
    const result = parsePapiaTM({ entries: [] });
    expect(result.ok).toBe(false);
  });

  it("rejects a wrong version literal", () => {
    const result = parsePapiaTM({ version: "2.0", entries: [] });
    expect(result.ok).toBe(false);
  });

  it("rejects an entry missing source", () => {
    const result = parsePapiaTM({
      version: PAPIA_TM_VERSION,
      entries: [{ target: "Olá" }],
    });
    expect(result.ok).toBe(false);
  });

  it("rejects an entry missing target", () => {
    const result = parsePapiaTM({
      version: PAPIA_TM_VERSION,
      entries: [{ source: "Hello" }],
    });
    expect(result.ok).toBe(false);
  });

  it("rejects empty source string", () => {
    const result = parsePapiaTM({
      version: PAPIA_TM_VERSION,
      entries: [{ source: "", target: "x" }],
    });
    expect(result.ok).toBe(false);
  });

  it("rejects empty target string", () => {
    const result = parsePapiaTM({
      version: PAPIA_TM_VERSION,
      entries: [{ source: "x", target: "" }],
    });
    expect(result.ok).toBe(false);
  });

  it("rejects score outside [0, 1]", () => {
    const tooHigh = parsePapiaTM({
      version: PAPIA_TM_VERSION,
      entries: [{ source: "x", target: "y", score: 1.5 }],
    });
    const tooLow = parsePapiaTM({
      version: PAPIA_TM_VERSION,
      entries: [{ source: "x", target: "y", score: -0.1 }],
    });
    expect(tooHigh.ok).toBe(false);
    expect(tooLow.ok).toBe(false);
  });

  it("rejects unknown top-level fields (.strict)", () => {
    const result = parsePapiaTM({
      version: PAPIA_TM_VERSION,
      entries: [],
      banana: true,
    });
    expect(result.ok).toBe(false);
  });

  it("rejects unknown entry fields (.strict)", () => {
    const result = parsePapiaTM({
      version: PAPIA_TM_VERSION,
      entries: [{ source: "x", target: "y", banana: true }],
    });
    expect(result.ok).toBe(false);
  });

  it("returns Zod issues on failure", () => {
    const result = parsePapiaTM({ version: "wrong" });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.issues).toBeInstanceOf(Array);
      expect(result.issues.length).toBeGreaterThan(0);
    }
  });
});
