import { describe, expect, it } from "vitest";

import { buildHunks } from "@/lib/editor/proofread-overlay";
import { toTokenSwap } from "@/lib/proofread/token-swap";

describe("toTokenSwap", () => {
  it("reduces a single-word substitution to a normalized swap candidate", () => {
    const before = "Kel é bo kaza.";
    const after = "Kel é bu kaza.";
    const hunks = buildHunks(before, after);
    const swaps = hunks
      .map((h) => toTokenSwap(h, before))
      .filter((s) => s !== null);

    expect(swaps).toEqual([
      { key: expect.any(String), normBefore: "bo", normAfter: "bu" },
    ]);
  });

  it("snaps a mid-word char-diff hunk out to the full word boundary", () => {
    // fast-diff will typically isolate just the differing suffix
    // ("prendi" -> "prende"); toTokenSwap must still key the whole word.
    const before = "Nu ta prendi kriolu.";
    const after = "Nu ta prende kriolu.";
    const hunks = buildHunks(before, after);
    const swaps = hunks
      .map((h) => toTokenSwap(h, before))
      .filter((s) => s !== null);

    expect(swaps.length).toBe(1);
    expect(swaps[0]!.normBefore).toBe("prendi");
    expect(swaps[0]!.normAfter).toBe("prende");
  });

  it("never collapses diacritic-distinct forms onto the same key (más vs mas)", () => {
    const before = "El te mas trabadju.";
    const after = "El te más trabadju.";
    const hunks = buildHunks(before, after);
    const swaps = hunks
      .map((h) => toTokenSwap(h, before))
      .filter((s) => s !== null);

    expect(swaps.length).toBe(1);
    expect(swaps[0]!.normBefore).toBe("mas");
    expect(swaps[0]!.normAfter).toBe("más");
    expect(swaps[0]!.normBefore).not.toBe(swaps[0]!.normAfter);
  });

  it("never collapses e vs é onto the same key", () => {
    const before = "Bo e un studanti.";
    const after = "Bo é un studanti.";
    const hunks = buildHunks(before, after);
    const swaps = hunks
      .map((h) => toTokenSwap(h, before))
      .filter((s) => s !== null);

    expect(swaps.length).toBe(1);
    expect(swaps[0]!.normBefore).toBe("e");
    expect(swaps[0]!.normAfter).toBe("é");
  });

  it("produces distinct keys for distinct (before, after) pairs that would collide under a naive space-joined key", () => {
    // "a b" -> "c" and "a" -> "b c" both naive-join (plain space) to "a b c".
    const twoToOne = toTokenSwap(
      { beforeStart: 0, beforeEnd: 3, insText: "c" },
      "a b rest"
    );
    const oneToTwo = toTokenSwap(
      { beforeStart: 0, beforeEnd: 1, insText: "b c" },
      "a rest"
    );
    expect(twoToOne).not.toBeNull();
    expect(oneToTwo).not.toBeNull();
    expect(twoToOne!.normBefore).toBe("a b");
    expect(twoToOne!.normAfter).toBe("c");
    expect(oneToTwo!.normBefore).toBe("a");
    expect(oneToTwo!.normAfter).toBe("b c");
    expect(twoToOne!.key).not.toBe(oneToTwo!.key);
  });

  it("returns null for a pure insertion (no before text removed)", () => {
    const result = toTokenSwap(
      { beforeStart: 5, beforeEnd: 5, insText: "gosi " },
      "Kel é kaza."
    );
    expect(result).toBeNull();
  });

  it("returns null for a pure deletion (no replacement text)", () => {
    const result = toTokenSwap(
      { beforeStart: 4, beforeEnd: 7, insText: "" },
      "Kel gosi é kaza."
    );
    expect(result).toBeNull();
  });

  it("returns null when the snapped span covers more than 2 words", () => {
    const before = "Es kuza é diferenti di kel otu.";
    // Hunk spans "kuza é diferenti" (3 words) - a structural rephrase.
    const start = before.indexOf("kuza");
    const end = before.indexOf("diferenti") + "diferenti".length;
    const result = toTokenSwap(
      {
        beforeStart: start,
        beforeEnd: end,
        insText: "algu totalmenti diferenti",
      },
      before
    );
    expect(result).toBeNull();
  });

  it("returns null for a whitespace/case-only change (no real normalized difference)", () => {
    const result = toTokenSwap(
      { beforeStart: 0, beforeEnd: 4, insText: "Bora" },
      "bora vamu."
    );
    expect(result).toBeNull();
  });

  it("returns null when the after-side alone exceeds the token cap, even though the before-side is within it", () => {
    const before = "Kel palavra é sabi.";
    const start = before.indexOf("palavra");
    const end = start + "palavra".length;
    // Before-side is a single word (within cap); after-side is 3 words.
    const result = toTokenSwap(
      { beforeStart: start, beforeEnd: end, insText: "un tarbaju grandi" },
      before
    );
    expect(result).toBeNull();
  });

  it("succeeds when the after-side is exactly at the token cap (2 words)", () => {
    const before = "Kel palavra é sabi.";
    const start = before.indexOf("palavra");
    const end = start + "palavra".length;
    const result = toTokenSwap(
      { beforeStart: start, beforeEnd: end, insText: "un tarbaju" },
      before
    );
    expect(result).not.toBeNull();
    expect(result!.normBefore).toBe("palavra");
    expect(result!.normAfter).toBe("un tarbaju");
  });
});
