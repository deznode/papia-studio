import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import {
  extractLintableRegions,
  mapCharOffsetToLineCol,
  lineColToCharOffset,
} from "../markdown-parser.js";

const __dirname = dirname(fileURLToPath(import.meta.url));
const FIXTURES = join(__dirname, "..", "..", "..", "__tests__", "fixtures");

describe("extractLintableRegions", () => {
  it("returns empty array for empty input", () => {
    expect(extractLintableRegions("")).toEqual([]);
  });

  it("returns the whole document when no exclusions present", () => {
    const text = "Plain prose with no code or frontmatter.";
    const regions = extractLintableRegions(text);
    expect(regions).toHaveLength(1);
    expect(regions[0]).toEqual({
      text,
      startOffset: 0,
      endOffset: text.length,
    });
  });

  it("strips YAML frontmatter at the top of the document", () => {
    const text = "---\ntitle: x\n---\nbody";
    const regions = extractLintableRegions(text);
    expect(regions).toHaveLength(1);
    expect(regions[0]?.text).toBe("body");
    expect(regions[0]?.startOffset).toBe(text.indexOf("body"));
  });

  it("does not strip --- markers in the body of the document", () => {
    const text = "paragraph one\n\n---\n\nparagraph two";
    const regions = extractLintableRegions(text);
    // No frontmatter should be stripped because --- is not at offset 0
    const merged = regions.map((r) => r.text).join("|");
    expect(merged).toContain("paragraph one");
    expect(merged).toContain("paragraph two");
  });

  it("strips fenced code blocks (backticks)", () => {
    const text = [
      "prose before",
      "",
      "```ts",
      'const x = "mas";',
      "```",
      "",
      "prose after",
    ].join("\n");
    const regions = extractLintableRegions(text);
    const all = regions.map((r) => r.text).join("|");
    expect(all).not.toContain('const x = "mas"');
    expect(all).toContain("prose before");
    expect(all).toContain("prose after");
  });

  it("strips fenced code blocks (tildes)", () => {
    const text = ["intro", "", "~~~ts", "mas que", "~~~", "", "outro"].join(
      "\n"
    );
    const regions = extractLintableRegions(text);
    const all = regions.map((r) => r.text).join("|");
    expect(all).not.toContain("mas que");
    expect(all).toContain("intro");
    expect(all).toContain("outro");
  });

  it("strips inline code spans", () => {
    const text = "before `mas` middle `code` after";
    const regions = extractLintableRegions(text);
    const all = regions.map((r) => r.text).join("|");
    expect(all).not.toContain("`mas`");
    expect(all).not.toContain("`code`");
    expect(all).toContain("before");
    expect(all).toContain("after");
    expect(all).toContain("middle");
  });

  it("preserves accurate offsets for prose between fenced blocks", () => {
    const text = "one two three\n```\ncode line\n```\nfour five";
    const regions = extractLintableRegions(text);
    for (const region of regions) {
      expect(text.slice(region.startOffset, region.endOffset)).toBe(
        region.text
      );
    }
  });

  it("does not strip MDX expressions when mdx flag is false", () => {
    const text = "before {expr} after";
    const regions = extractLintableRegions(text, { mdx: false });
    expect(regions[0]?.text).toBe(text);
  });

  it("strips MDX expression containers when mdx flag is true", () => {
    const text = "before {expr} after {another}";
    const regions = extractLintableRegions(text, { mdx: true });
    const joined = regions.map((r) => r.text).join("|");
    expect(joined).not.toContain("{expr}");
    expect(joined).not.toContain("{another}");
    expect(joined).toContain("before");
    expect(joined).toContain("after");
  });

  it("handles realistic .md fixture: frontmatter + fenced + inline code", () => {
    const text = readFileSync(join(FIXTURES, "sample.md"), "utf8");
    const regions = extractLintableRegions(text);
    const joined = regions.map((r) => r.text).join("\n");

    // Frontmatter must be gone
    expect(joined).not.toContain("title: Test Document");

    // Fenced code body must be gone
    expect(joined).not.toContain("const blocked");
    expect(joined).not.toContain("not lint");

    // Inline-code-wrapped `mas` must be gone, but the prose-level `mas` survives
    expect(joined).not.toContain("`mas`");
    expect(joined).toContain("real mas violation");

    // Round-trip every region matches the source slice
    for (const region of regions) {
      expect(text.slice(region.startOffset, region.endOffset)).toBe(
        region.text
      );
    }
  });

  it("handles realistic .mdx fixture: frontmatter + import + JSX + fenced", () => {
    const text = readFileSync(join(FIXTURES, "sample.mdx"), "utf8");
    const regions = extractLintableRegions(text, { mdx: true });
    const joined = regions.map((r) => r.text).join("\n");

    expect(joined).not.toContain("title: MDX Sample");
    expect(joined).not.toContain("{expression}");
    expect(joined).not.toContain("`inlineCode`");
    expect(joined).not.toContain("should not lint");
    expect(joined).toContain("Trailing prose");
  });

  it("skips whitespace-only regions", () => {
    const text = "```\ncode\n```\n\n\n```\nmore code\n```";
    const regions = extractLintableRegions(text);
    expect(regions).toEqual([]);
  });
});

describe("mapCharOffsetToLineCol", () => {
  const sample = "line zero\nline one\nline two";

  it("returns origin for offset 0", () => {
    expect(mapCharOffsetToLineCol(sample, 0)).toEqual({
      line: 0,
      character: 0,
    });
  });

  it("returns column for first line", () => {
    expect(mapCharOffsetToLineCol(sample, 5)).toEqual({
      line: 0,
      character: 5,
    });
  });

  it("crosses newline boundary correctly", () => {
    // Offset of "l" in "line one" → just after first \n at idx 9
    const offset = sample.indexOf("line one");
    expect(mapCharOffsetToLineCol(sample, offset)).toEqual({
      line: 1,
      character: 0,
    });
  });

  it("returns position on third line", () => {
    const offset = sample.indexOf("two");
    const pos = mapCharOffsetToLineCol(sample, offset);
    expect(pos.line).toBe(2);
    expect(pos.character).toBe(5); // "line " = 5 chars before "two"
  });

  it("clamps offsets past document length", () => {
    const pos = mapCharOffsetToLineCol(sample, 9999);
    expect(pos.line).toBe(2);
  });

  it("handles negative offsets defensively", () => {
    expect(mapCharOffsetToLineCol(sample, -5)).toEqual({
      line: 0,
      character: 0,
    });
  });
});

describe("lineColToCharOffset edge cases", () => {
  it("clamps negative line to 0", () => {
    expect(lineColToCharOffset("hello", { line: -3, character: 2 })).toBe(0);
  });

  it("returns text length when line exceeds document line count", () => {
    expect(lineColToCharOffset("one\ntwo", { line: 99, character: 0 })).toBe(7);
  });

  it("returns offset when target line is the trailing line with no terminator", () => {
    const text = "first\nsecond";
    expect(lineColToCharOffset(text, { line: 1, character: 3 })).toBe(9);
  });

  it("caps character past line end to text length", () => {
    expect(lineColToCharOffset("abc", { line: 0, character: 999 })).toBe(3);
  });
});

describe("round-trip: offset → (line, col) → offset", () => {
  const samples = [
    "single line",
    "line one\nline two\nline three",
    "---\nfm\n---\nbody one\n\nbody two",
    "\n\n\n\nfourth-line content",
  ];

  for (const sample of samples) {
    it(`is identity for offsets within ${JSON.stringify(sample.slice(0, 20))}`, () => {
      for (let offset = 0; offset <= sample.length; offset++) {
        const pos = mapCharOffsetToLineCol(sample, offset);
        const back = lineColToCharOffset(sample, pos);
        expect(back).toBe(offset);
      }
    });
  }
});
