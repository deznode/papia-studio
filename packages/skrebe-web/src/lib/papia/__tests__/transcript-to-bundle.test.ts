import { describe, expect, it } from "vitest";
import { buildTranscriptBundleInput } from "../transcript-to-bundle";

describe("buildTranscriptBundleInput", () => {
  const NOW = new Date("2026-05-06T10:32:00");

  it("returns target equal to trimmed transcript", () => {
    const result = buildTranscriptBundleInput(
      "  Mi sta papia di Brava.  ",
      NOW
    );
    expect(result.target).toBe("Mi sta papia di Brava.");
  });

  it("always sets provenance to asr", () => {
    expect(
      buildTranscriptBundleInput("anything at all here", NOW).provenance
    ).toBe("asr");
  });

  it("uses first ~60 chars of transcript as title for normal-length input", () => {
    const text = "Mi sta papia di Brava ko nha avó di prata.";
    const result = buildTranscriptBundleInput(text, NOW);
    expect(result.title).toBe(text);
  });

  it("truncates long transcripts to 60 chars with ellipsis", () => {
    const text = "a".repeat(120);
    const result = buildTranscriptBundleInput(text, NOW);
    expect(result.title).toHaveLength(60);
    expect(result.title?.endsWith("…")).toBe(true);
    expect(result.title?.startsWith("a".repeat(59))).toBe(true);
  });

  it("falls back to 'Transcript HH:MM' when transcript is < 10 chars after trim", () => {
    const result = buildTranscriptBundleInput("  sin  ", NOW);
    expect(result.title).toBe("Transcript 10:32");
  });

  it("zero-pads single-digit hours and minutes in fallback", () => {
    const result = buildTranscriptBundleInput(
      "hi",
      new Date("2026-05-06T03:07:00")
    );
    expect(result.title).toBe("Transcript 03:07");
  });

  it("does not set source field on the input (target-only bundle)", () => {
    const result = buildTranscriptBundleInput(
      "normal length transcript here",
      NOW
    );
    expect(result.source).toBeUndefined();
  });
});
