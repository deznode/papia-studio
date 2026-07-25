import { describe, it, expect } from "vitest";
import {
  deriveSegments,
  deriveReviewUnits,
  reconcileReview,
  type ReviewUnit,
  type ReviewUnitState,
} from "./segments.js";

describe("deriveSegments", () => {
  it("returns empty array for empty string", () => {
    expect(deriveSegments("")).toEqual([]);
  });

  it("returns empty array for whitespace-only string", () => {
    expect(deriveSegments("   \n\n  ")).toEqual([]);
  });

  it("returns single paragraph for text without blank lines", () => {
    const result = deriveSegments("Hello world");
    expect(result).toHaveLength(1);
    expect(result[0]).toMatchObject({
      index: 0,
      text: "Hello world",
      start: 0,
      end: 11,
    });
  });

  it("splits two paragraphs on \\n\\n", () => {
    const text = "First paragraph\n\nSecond paragraph";
    const result = deriveSegments(text);

    expect(result).toHaveLength(2);
    expect(result[0]).toMatchObject({
      index: 0,
      text: "First paragraph",
      start: 0,
      end: 15,
    });
    expect(result[1]).toMatchObject({
      index: 1,
      text: "Second paragraph",
      start: 17,
      end: 33,
    });
  });

  it("handles triple+ newlines as a single separator", () => {
    const text = "Para one\n\n\n\nPara two";
    const result = deriveSegments(text);

    expect(result).toHaveLength(2);
    expect(result[0]!.text).toBe("Para one");
    expect(result[1]!.text).toBe("Para two");
  });

  it("handles trailing newlines", () => {
    const text = "First\n\nSecond\n\n";
    const result = deriveSegments(text);

    expect(result).toHaveLength(2);
    expect(result[0]!.text).toBe("First");
    expect(result[1]!.text).toBe("Second");
  });

  it("handles leading newlines", () => {
    const text = "\n\nFirst\n\nSecond";
    const result = deriveSegments(text);

    expect(result).toHaveLength(2);
    expect(result[0]!.text).toBe("First");
    expect(result[1]!.text).toBe("Second");
  });

  it("preserves multi-line paragraphs (single newlines)", () => {
    const text = "Line one\nLine two\n\nSecond para";
    const result = deriveSegments(text);

    expect(result).toHaveLength(2);
    expect(result[0]!.text).toBe("Line one\nLine two");
    expect(result[1]!.text).toBe("Second para");
  });

  it("computes correct offsets for three paragraphs", () => {
    const text = "AAA\n\nBBB\n\nCCC";
    const result = deriveSegments(text);

    expect(result).toHaveLength(3);
    // Verify slicing the original text with offsets returns the paragraph
    for (const para of result) {
      expect(text.slice(para.start, para.end)).toBe(para.text);
    }
  });
});

describe("reconcileReview", () => {
  function unit(paragraphId: string, index: number, text = ""): ReviewUnit {
    return {
      paragraphId,
      index,
      text,
      start: index * 100,
      end: index * 100 + text.length,
    };
  }
  function prior(
    paragraphId: string,
    index: number,
    status: ReviewUnitState["status"],
    ignored?: boolean
  ): ReviewUnitState {
    return ignored
      ? { paragraphId, index, status, ignored }
      : { paragraphId, index, status };
  }

  it("assigns draft to all units on first run (no prior)", () => {
    const result = reconcileReview(
      [unit("a:0", 0), unit("b:1", 1), unit("c:2", 2)],
      []
    );

    expect(Object.keys(result.units)).toHaveLength(3);
    expect(result.units["a:0"]).toEqual({ status: "draft" });
    expect(result.units["b:1"]).toEqual({ status: "draft" });
    expect(result.units["c:2"]).toEqual({ status: "draft" });
    expect(result.transitions).toHaveLength(0);
  });

  it("retains status for an exact id match", () => {
    const result = reconcileReview(
      [unit("a:0", 0), unit("b:1", 1)],
      [prior("a:0", 0, "reviewed"), prior("b:1", 1, "edited")]
    );

    expect(result.units["a:0"]).toEqual({ status: "reviewed" });
    expect(result.units["b:1"]).toEqual({ status: "edited" });
    expect(result.transitions).toHaveLength(0);
  });

  it("preserves the ignored flag on an exact match", () => {
    const result = reconcileReview(
      [unit("a:0", 0)],
      [prior("a:0", 0, "draft", true)]
    );
    expect(result.units["a:0"]).toEqual({ status: "draft", ignored: true });
  });

  it("marks a brand-new paragraph as draft", () => {
    const result = reconcileReview(
      [unit("a:0", 0), unit("new:1", 1)],
      [prior("a:0", 0, "reviewed")]
    );

    expect(result.units["a:0"]).toEqual({ status: "reviewed" });
    expect(result.units["new:1"]).toEqual({ status: "draft" });
    expect(result.transitions).toHaveLength(0);
  });

  it("drops deleted paragraphs (no unit emitted for absent ids)", () => {
    const result = reconcileReview(
      [unit("a:0", 0)],
      [prior("a:0", 0, "draft"), prior("gone:1", 1, "reviewed")]
    );

    expect(Object.keys(result.units)).toEqual(["a:0"]);
  });

  it("downgrades reviewed → edited on a positional content change", () => {
    // Old reviewed paragraph at index 0 was edited → its content hash changed →
    // a new id appears at index 0; positional inheritance lands it on `edited`.
    const result = reconcileReview(
      [unit("changed:0", 0)],
      [prior("orig:0", 0, "reviewed")]
    );

    expect(result.units["changed:0"]).toEqual({ status: "edited" });
    expect(result.transitions).toEqual([
      { paragraphId: "changed:0", from: "reviewed", to: "edited" },
    ]);
  });

  it("downgrades edited → edited (stays edited) on a positional content change", () => {
    const result = reconcileReview(
      [unit("changed:0", 0)],
      [prior("orig:0", 0, "edited")]
    );
    expect(result.units["changed:0"]).toEqual({ status: "edited" });
    expect(result.transitions[0]).toEqual({
      paragraphId: "changed:0",
      from: "edited",
      to: "edited",
    });
  });

  it("does not inherit status from a prior draft unit (only reviewed/edited)", () => {
    const result = reconcileReview(
      [unit("changed:0", 0)],
      [prior("orig:0", 0, "draft")]
    );
    expect(result.units["changed:0"]).toEqual({ status: "draft" });
    expect(result.transitions).toHaveLength(0);
  });

  it("matches duplicate identical paragraphs in document order (per-hash queue)", () => {
    // Two paragraphs share the same content hash `dup` (distinct offsets → distinct
    // ids). The per-hash FIFO queue must match them positionally, not collapse them.
    const result = reconcileReview(
      [unit("dup:0", 0), unit("dup:40", 1)],
      [prior("dup:0", 0, "reviewed"), prior("dup:40", 1, "edited")]
    );

    expect(result.units["dup:0"]).toEqual({ status: "reviewed" });
    expect(result.units["dup:40"]).toEqual({ status: "edited" });
    expect(result.transitions).toHaveLength(0);
  });

  it("keeps surrounding statuses when a paragraph is inserted in the middle", () => {
    const result = reconcileReview(
      [unit("a:0", 0), unit("ins:1", 1), unit("b:2", 2)],
      [prior("a:0", 0, "reviewed"), prior("b:2", 2, "reviewed")]
    );

    expect(result.units["a:0"]).toEqual({ status: "reviewed" });
    expect(result.units["ins:1"]).toEqual({ status: "draft" });
    expect(result.units["b:2"]).toEqual({ status: "reviewed" });
  });
});

describe("deriveReviewUnits + reconcileReview (paragraphId identity)", () => {
  async function priorFrom(
    text: string,
    statuses: Record<number, ReviewUnitState["status"]>
  ): Promise<ReviewUnitState[]> {
    const units = await deriveReviewUnits(text);
    return units.map((u) => ({
      paragraphId: u.paragraphId,
      index: u.index,
      status: statuses[u.index] ?? "draft",
    }));
  }

  it("keeps reviewed status across a whitespace-only edit (same paragraphId)", async () => {
    const before = "Es ta fla un kuza\n\nKes otu";
    const after = "Es  ta   fla un kuza\n\nKes otu"; // only para 0 whitespace changed
    const prior = await priorFrom(before, { 0: "reviewed", 1: "reviewed" });
    const current = await deriveReviewUnits(after);

    const result = reconcileReview(current, prior);

    // Whitespace-only edit normalizes to the same hash → same id → status kept.
    expect(result.units[current[0]!.paragraphId]).toEqual({
      status: "reviewed",
    });
    expect(result.units[current[1]!.paragraphId]).toEqual({
      status: "reviewed",
    });
    expect(result.transitions).toHaveLength(0);
  });

  it("downgrades reviewed → edited when a paragraph is content-edited", async () => {
    const before = "Es ta fla un kuza\n\nKes otu";
    const after = "Es ta fla otu kuza\n\nKes otu"; // para 0 content changed
    const prior = await priorFrom(before, { 0: "reviewed", 1: "reviewed" });
    const current = await deriveReviewUnits(after);

    const result = reconcileReview(current, prior);

    expect(result.units[current[0]!.paragraphId]).toEqual({ status: "edited" });
    expect(result.units[current[1]!.paragraphId]).toEqual({
      status: "reviewed",
    });
    expect(result.transitions).toHaveLength(1);
    expect(result.transitions[0]).toMatchObject({
      from: "reviewed",
      to: "edited",
    });
  });
});
