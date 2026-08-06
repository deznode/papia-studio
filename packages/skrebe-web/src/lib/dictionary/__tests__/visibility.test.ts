import { describe, it, expect } from "vitest";
import type { DictEntry } from "@papia/text-core";
import type { WordCorrection } from "@/lib/storage/db";
import { isUnverifiedEntry } from "../visibility";

/**
 * Spec 065 FR-001 — the ADR-0011 Phase-0 virtual `needs-review` predicate.
 *
 * The `reviewedAt`-vs-`flags` distinction is the part worth locking: spec 047
 * W5d deliberately separated them so that editing a gloss does not implicitly
 * resolve a low-confidence review.
 */

function entry(confidence?: number): DictEntry {
  return {
    uid: "peace-corps:abajour",
    headword: "abajour",
    definitions: [{ gloss: "kitchen", targetLang: "en", pos: "noun" }],
    dialects: ["santiago"],
    sourceId: "peace-corps",
    pos: "noun",
    ...(confidence === undefined ? {} : { confidence }),
  };
}

function correction(fields: Partial<WordCorrection> = {}): WordCorrection {
  return {
    id: "c1",
    sourceId: "peace-corps",
    originalWord: "abajour",
    corrections: {},
    flags: [],
    createdAt: "2026-08-04T00:00:00.000Z",
    updatedAt: "2026-08-04T00:00:00.000Z",
    ...fields,
  };
}

describe("isUnverifiedEntry", () => {
  it("is true for confidence 0 with no correction", () => {
    expect(isUnverifiedEntry(entry(0))).toBe(true);
  });

  it("is false once a curator has marked it reviewed", () => {
    expect(
      isUnverifiedEntry(entry(0), correction({ reviewedAt: "2026-08-04" }))
    ).toBe(false);
  });

  it("stays true when a correction exists but carries no reviewedAt", () => {
    // Editing a gloss must NOT implicitly resolve the review (spec 047 W5d) —
    // a correction row alone is not acknowledgement.
    expect(
      isUnverifiedEntry(
        entry(0),
        correction({ corrections: { english: "lampshade" } })
      )
    ).toBe(true);
  });

  it("is false for a non-zero confidence", () => {
    expect(isUnverifiedEntry(entry(1))).toBe(false);
    expect(isUnverifiedEntry(entry(0.4))).toBe(false);
  });

  it("is false when confidence is absent entirely", () => {
    // User-collection entries omit the field unless flagged, and bundled
    // datasets predating the confidence column do too. Absent != zero.
    expect(isUnverifiedEntry(entry(undefined))).toBe(false);
  });
});
