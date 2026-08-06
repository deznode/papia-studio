import { describe, it, expect } from "vitest";
import type { Annotation } from "@papia/text-core";
import { buildLintRanges } from "../lint-decorations";

/**
 * Two-layer lint decorations: the tint marks the whole word so a finding is
 * findable at a glance, the underline stays on the exact offending characters
 * so it still says *what* is wrong. Previously one mark carried both, which
 * put a 1-character tint under `ç` and nothing on `koraçon`.
 */

const TEXT = "Es e un koraçon grandi na kaza.";
const CEDILLA = TEXT.indexOf("ç");
const WORD_START = TEXT.indexOf("koraçon");
const WORD_END = WORD_START + "koraçon".length;

function ann(over: Partial<Annotation> = {}): Annotation {
  return {
    id: "a1",
    severity: "error",
    message: "Use 's' instead of 'ç' in ALUPEC",
    range: { start: CEDILLA, end: CEDILLA + 1, side: "target" },
    ...over,
  } as Annotation;
}

describe("buildLintRanges", () => {
  it("underlines only the offending characters", () => {
    const ranges = buildLintRanges([ann()], TEXT);
    const underline = ranges.find((r) => r.className === "cm-lint-error");
    expect(underline).toEqual({
      from: CEDILLA,
      to: CEDILLA + 1,
      className: "cm-lint-error",
    });
  });

  it("tints the whole word around them", () => {
    const ranges = buildLintRanges([ann()], TEXT);
    const tint = ranges.find((r) => r.className === "cm-lint-word-error");
    expect(tint).toEqual({
      from: WORD_START,
      to: WORD_END,
      className: "cm-lint-word-error",
    });
  });

  it("tints with the warning colour for warnings", () => {
    const ranges = buildLintRanges([ann({ severity: "warning" })], TEXT);
    expect(ranges.map((r) => r.className).sort()).toEqual([
      "cm-lint-warning",
      "cm-lint-word-warning",
    ]);
  });

  it("leaves info findings on their existing single mark", () => {
    // Info covers preserved content — URLs, numbers, emails — where word
    // expansion stops at `/` and `.` and would tint an arbitrary fragment.
    const ranges = buildLintRanges([ann({ severity: "info" })], TEXT);
    expect(ranges.map((r) => r.className)).toEqual(["cm-lint-info"]);
  });

  it("emits one tint when two findings share a word", () => {
    // Two marks would stack their translucent backgrounds and render that word
    // darker than every other flagged word on screen.
    const two = [
      ann({ id: "a1" }),
      ann({
        id: "a2",
        range: { start: CEDILLA + 1, end: CEDILLA + 2, side: "target" },
      }),
    ];
    const tints = buildLintRanges(two, TEXT).filter((r) =>
      r.className.startsWith("cm-lint-word-")
    );
    expect(tints).toHaveLength(1);
  });

  it("does not split the word at the offending diacritic", () => {
    // The regression this guards: ASCII word semantics stop at `ç`, so the
    // tint would cover `kora` and stop dead at the character being flagged.
    const ranges = buildLintRanges([ann()], TEXT);
    const tint = ranges.find((r) => r.className === "cm-lint-word-error")!;
    expect(TEXT.slice(tint.from, tint.to)).toBe("koraçon");
  });

  it("ignores source-side annotations", () => {
    const ranges = buildLintRanges(
      [ann({ range: { start: CEDILLA, end: CEDILLA + 1, side: "source" } })],
      TEXT
    );
    expect(ranges).toEqual([]);
  });

  it("drops ranges outside the document", () => {
    const ranges = buildLintRanges(
      [ann({ range: { start: 900, end: 950, side: "target" } })],
      TEXT
    );
    expect(ranges).toEqual([]);
  });

  it("returns ranges sorted by start position", () => {
    const later = TEXT.indexOf("kaza");
    const ranges = buildLintRanges(
      [
        ann({
          id: "b",
          range: { start: later, end: later + 1, side: "target" },
        }),
        ann({ id: "a" }),
      ],
      TEXT
    );
    const froms = ranges.map((r) => r.from);
    expect(froms).toEqual([...froms].sort((x, y) => x - y));
  });
});
