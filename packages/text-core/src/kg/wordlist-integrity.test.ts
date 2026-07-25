import { describe, it, expect } from "vitest";
import { getEntries } from "../alupec/wordlist.js";
import { buildReverseIndex, getCanonical } from "./graph.js";

describe("kg wordlist integrity", () => {
  it("builds the reverse index over the real wordlist without throwing", () => {
    expect(() => buildReverseIndex(getEntries())).not.toThrow();
  });

  it("round-trips every orthographic variant back to its parent canonical", () => {
    const failures: string[] = [];
    for (const entry of getEntries()) {
      const parent = entry.word.toLowerCase();
      for (const variant of entry.orthographic_variants) {
        const resolved = getCanonical(variant).some(
          (m) => m.relation === "orthographicVariantOf" && m.word === parent
        );
        if (!resolved) failures.push(`${variant} -> ${parent}`);
      }
    }
    expect(failures).toEqual([]);
  });

  it("has zero orthographic variant strings mapping to multiple distinct canonicals", () => {
    // Baseline: 0 collisions today. If this fails, the wordlist introduced an
    // ambiguous variant — verify it is intentional, then update this baseline.
    const index = buildReverseIndex(getEntries());
    const collisions: string[] = [];
    for (const [variant, matches] of index) {
      const canonicals = new Set(
        matches
          .filter((m) => m.relation === "orthographicVariantOf")
          .map((m) => m.word)
      );
      if (canonicals.size > 1)
        collisions.push(`${variant} -> {${[...canonicals].join(", ")}}`);
    }
    expect(collisions).toEqual([]);
  });
});
