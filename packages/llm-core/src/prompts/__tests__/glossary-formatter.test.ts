import { describe, it, expect } from "vitest";
import { formatGlossary, formatUserWords } from "../glossary-formatter.js";
import type { GlossaryContext, UserWordContext } from "../types.js";

describe("formatGlossary", () => {
  it("returns empty string for empty array", () => {
    expect(formatGlossary([])).toBe("");
  });

  it("formats a single must entry", () => {
    const entries: GlossaryContext[] = [
      { source: "thank you", targets: ["obrigadu"], policy: "must" },
    ];
    const result = formatGlossary(entries);
    expect(result).toContain("MUST use:");
    expect(result).toContain('"thank you" → obrigadu');
  });

  it("groups entries by policy", () => {
    const entries: GlossaryContext[] = [
      { source: "hello", targets: ["ola"], policy: "should" },
      { source: "goodbye", targets: ["adeus"], policy: "must" },
      { source: "bad word", targets: ["mau"], policy: "avoid" },
    ];
    const result = formatGlossary(entries);
    expect(result).toContain("MUST use:");
    expect(result).toContain("SHOULD use:");
    expect(result).toContain("AVOID:");
  });

  it("sorts entries alphabetically within each group", () => {
    const entries: GlossaryContext[] = [
      { source: "zebra", targets: ["zebra"], policy: "must" },
      { source: "apple", targets: ["masa"], policy: "must" },
    ];
    const result = formatGlossary(entries);
    const appleIndex = result.indexOf('"apple"');
    const zebraIndex = result.indexOf('"zebra"');
    expect(appleIndex).toBeLessThan(zebraIndex);
  });

  it("includes context when provided", () => {
    const entries: GlossaryContext[] = [
      {
        source: "court",
        targets: ["tribunal"],
        policy: "must",
        context: "legal",
      },
    ];
    const result = formatGlossary(entries);
    expect(result).toContain("(legal)");
  });

  it("shows multiple targets comma-separated", () => {
    const entries: GlossaryContext[] = [
      { source: "hello", targets: ["ola", "oi"], policy: "must" },
    ];
    const result = formatGlossary(entries);
    expect(result).toContain("ola, oi");
  });

  it("truncates to 1500 character limit", () => {
    // Generate many entries to exceed the limit
    const entries: GlossaryContext[] = Array.from({ length: 200 }, (_, i) => ({
      source: `longterm${i.toString().padStart(3, "0")}`,
      targets: [`traducao${i.toString().padStart(3, "0")}`],
      policy: "must" as const,
    }));
    const result = formatGlossary(entries);
    expect(result.length).toBeLessThanOrEqual(1503); // 1500 + "..."
    expect(result).toMatch(/\.\.\.$/);
  });

  it("omits sections with no entries", () => {
    const entries: GlossaryContext[] = [
      { source: "hello", targets: ["ola"], policy: "must" },
    ];
    const result = formatGlossary(entries);
    expect(result).not.toContain("SHOULD");
    expect(result).not.toContain("AVOID");
    // spec 056: empty `prefer` set must not emit a PREFER section (invariance).
    expect(result).not.toContain("PREFER");
  });

  it("formats a prefer entry under a PREFER section (spec 056)", () => {
    const entries: GlossaryContext[] = [
      { source: "y", targets: ["ku"], policy: "prefer" },
    ];
    const result = formatGlossary(entries);
    expect(result).toContain("PREFER");
    // Renders disfavored → preferred.
    expect(result).toContain('"y" → ku');
  });

  it("byte-identical output when no prefer entries are present (invariance)", () => {
    const base: GlossaryContext[] = [
      { source: "hello", targets: ["ola"], policy: "must" },
      { source: "bad", targets: ["mau"], policy: "avoid" },
    ];
    // Same input run through the post-spec-056 formatter must not gain a PREFER
    // section just because the policy enum widened.
    expect(formatGlossary(base)).toBe(
      'MUST use:\n- "hello" → ola\n\nAVOID:\n- "bad" → mau'
    );
  });
});

describe("formatUserWords", () => {
  it("returns empty string for empty array", () => {
    expect(formatUserWords([])).toBe("");
  });

  it("formats words as pipe-separated list", () => {
    const words: UserWordContext[] = [{ word: "txuba" }, { word: "djuda" }];
    const result = formatUserWords(words);
    expect(result).toContain("|");
  });

  it("sorts words alphabetically", () => {
    const words: UserWordContext[] = [{ word: "zebra" }, { word: "aloha" }];
    const result = formatUserWords(words);
    expect(result.indexOf("aloha")).toBeLessThan(result.indexOf("zebra"));
  });

  it("truncates to 800 character limit", () => {
    const words: UserWordContext[] = Array.from({ length: 200 }, (_, i) => ({
      word: `palavralonga${i.toString().padStart(3, "0")}`,
    }));
    const result = formatUserWords(words);
    expect(result.length).toBeLessThanOrEqual(803); // 800 + "..."
    expect(result).toMatch(/\.\.\.$/);
  });
});
