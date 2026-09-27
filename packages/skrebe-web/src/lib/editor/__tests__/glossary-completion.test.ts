import { describe, it, expect, beforeAll } from "vitest";
import { buildGlossarySource } from "../glossary-completion";
import { extensionLabels } from "../extension-labels";
import { CATALOGS } from "@/test/intl";
import type { GlossaryEntry } from "@papia/text-core";
import type {
  CompletionContext,
  CompletionResult,
} from "@codemirror/autocomplete";

// The page wires this via `useEditorExtensionLabels`; here, English directly.
beforeAll(() => {
  extensionLabels.current = {
    ...extensionLabels.current,
    glossaryCompletionSection: CATALOGS.en.panels.glossary,
  };
});

function entry(
  source: string,
  targets: string[],
  policy: GlossaryEntry["policy"] = "must"
): GlossaryEntry {
  return { id: "1", source, targets, policy };
}

/**
 * Minimal mock CompletionContext that simulates matchBefore().
 * Only implements the subset used by buildGlossarySource.
 */
function mockContext(text: string, pos: number): CompletionContext {
  return {
    matchBefore(
      regex: RegExp
    ): { from: number; to: number; text: string } | null {
      const line = text.slice(0, pos);
      const match = line.match(regex);
      if (!match) return null;
      return {
        from: pos - match[0].length,
        to: pos,
        text: match[0],
      };
    },
    pos,
    state: {} as never,
    explicit: false,
  } as unknown as CompletionContext;
}

describe("buildGlossarySource", () => {
  it("returns null for 1-char input (2-char minimum)", () => {
    const source = buildGlossarySource(() => [entry("hello", ["olá"])]);
    const result = source(mockContext("h", 1));
    expect(result).toBeNull();
  });

  it("returns completions for 2+ char prefix match", () => {
    const source = buildGlossarySource(() => [entry("hello", ["olá", "oi"])]);
    const result = source(mockContext("ol", 2)) as CompletionResult;
    expect(result).not.toBeNull();
    expect(result.options).toHaveLength(1); // only "olá" starts with "ol"
    expect(result.options[0]!.label).toBe("olá");
    expect(result.options[0]!.detail).toBe("hello");
    expect(result.options[0]!.type).toBe("glossary");
    expect(result.options[0]!.boost).toBe(10);
    expect(result.options[0]!.section).toEqual({
      name: CATALOGS.en.panels.glossary,
      rank: 1,
    });
  });

  it("filters correctly by prefix", () => {
    const source = buildGlossarySource(() => [
      entry("cat", ["gatu"]),
      entry("dog", ["katxor"]),
    ]);
    const result = source(mockContext("ga", 2)) as CompletionResult;
    expect(result).not.toBeNull();
    expect(result.options).toHaveLength(1);
    expect(result.options[0]!.label).toBe("gatu");
  });

  it("returns null for empty glossary", () => {
    const source = buildGlossarySource(() => []);
    const result = source(mockContext("he", 2));
    expect(result).toBeNull();
  });

  it("returns null when no targets match prefix", () => {
    const source = buildGlossarySource(() => [entry("hello", ["olá"])]);
    const result = source(mockContext("xx", 2));
    expect(result).toBeNull();
  });

  it("matches Unicode/diacritics (ñ, ç, á)", () => {
    const source = buildGlossarySource(() => [entry("year", ["año"])]);
    const result = source(mockContext("añ", 2)) as CompletionResult;
    expect(result).not.toBeNull();
    expect(result.options[0]!.label).toBe("año");
  });

  it("has validFor pattern in result", () => {
    const source = buildGlossarySource(() => [entry("hello", ["olá"])]);
    const result = source(mockContext("ol", 2)) as CompletionResult;
    expect(result).not.toBeNull();
    expect(result.validFor).toBeInstanceOf(RegExp);
  });

  it("returns multiple targets from same entry", () => {
    const source = buildGlossarySource(() => [entry("hello", ["olá", "oi"])]);
    const result = source(mockContext("oi", 2)) as CompletionResult;
    expect(result).not.toBeNull();
    // "oi" starts with "oi"
    expect(result.options).toHaveLength(1);
    expect(result.options[0]!.label).toBe("oi");
  });
});
