import { describe, expect, it } from "vitest";
import type { GlossaryEntry } from "@papia/text-core";
import type { Collection, CollectionEntry } from "@/lib/storage/db";
import {
  buildCrossRefIndex,
  dictHitsForTargets,
  glossaryForEntry,
} from "../cross-ref";

const g = (
  id: string,
  source: string,
  targets: string[],
  extra: Partial<GlossaryEntry> = {}
): GlossaryEntry => ({
  id,
  source,
  targets,
  policy: "should",
  ...extra,
});

const c = (id: string, name: string, createdAt = 1): Collection => ({
  id,
  name,
  createdAt,
  updatedAt: createdAt,
});

const e = (
  id: string,
  collectionId: string,
  word: string,
  english?: string,
  createdAt = 1
): CollectionEntry => ({
  id,
  collectionId,
  word,
  english,
  createdAt,
});

describe("cross-ref selectors", () => {
  describe("glossaryForEntry", () => {
    it("returns the glossary entry for an exact English match", () => {
      const idx = buildCrossRefIndex([g("g1", "To walk", ["anda"])], [], []);
      expect(glossaryForEntry(idx, "To walk")).toEqual(
        expect.objectContaining({ id: "g1", source: "To walk" })
      );
    });

    it("matches case-insensitively on the English side", () => {
      const idx = buildCrossRefIndex([g("g1", "To Walk", ["anda"])], [], []);
      expect(glossaryForEntry(idx, "to walk")?.id).toBe("g1");
      expect(glossaryForEntry(idx, "TO WALK")?.id).toBe("g1");
    });

    it("tolerates leading/trailing whitespace on the source", () => {
      const idx = buildCrossRefIndex(
        [g("g1", "  To walk  ", ["anda"])],
        [],
        []
      );
      expect(glossaryForEntry(idx, "to walk")?.id).toBe("g1");
    });

    it("returns null on no match", () => {
      const idx = buildCrossRefIndex([g("g1", "To walk", ["anda"])], [], []);
      expect(glossaryForEntry(idx, "to run")).toBeNull();
    });

    it("returns null for empty/whitespace English input", () => {
      const idx = buildCrossRefIndex([g("g1", "x", ["y"])], [], []);
      expect(glossaryForEntry(idx, "")).toBeNull();
      expect(glossaryForEntry(idx, "   ")).toBeNull();
      expect(glossaryForEntry(idx, undefined)).toBeNull();
    });

    it("last entry wins when two glossary rows share the same source key", () => {
      const idx = buildCrossRefIndex(
        [g("g1", "Hello", ["olá"]), g("g2", "hello", ["ai"])],
        [],
        []
      );
      expect(glossaryForEntry(idx, "hello")?.id).toBe("g2");
    });
  });

  describe("dictHitsForTargets", () => {
    const collections = [c("c1", "Peace Corps"), c("c2", "My Words")];

    it("returns ALL collection hits when a target appears in multiple collections", () => {
      const entries = [
        e("e1", "c1", "kanta", "to sing"),
        e("e2", "c2", "kanta", "to sing"),
      ];
      const idx = buildCrossRefIndex([], collections, entries);
      const hits = dictHitsForTargets(idx, ["kanta"]);
      expect(hits.map((h) => h.collectionId).sort()).toEqual(["c1", "c2"]);
      expect(hits.find((h) => h.collectionId === "c1")?.collectionName).toBe(
        "Peace Corps"
      );
      expect(hits.find((h) => h.collectionId === "c2")?.entryUid).toBe("e2");
    });

    it("matches ALUPEC-exact on the Kriolu side (no case folding)", () => {
      const entries = [e("e1", "c1", "kanta", "to sing")];
      const idx = buildCrossRefIndex([], collections, entries);
      expect(dictHitsForTargets(idx, ["Kanta"])).toEqual([]);
      expect(dictHitsForTargets(idx, ["kanta"])).toHaveLength(1);
    });

    it("returns empty when no targets match", () => {
      const idx = buildCrossRefIndex([], collections, [
        e("e1", "c1", "kanta", "to sing"),
      ]);
      expect(dictHitsForTargets(idx, ["badju"])).toEqual([]);
    });

    it("dedups when the same target is passed multiple times", () => {
      const idx = buildCrossRefIndex([], collections, [
        e("e1", "c1", "kanta", "to sing"),
      ]);
      const hits = dictHitsForTargets(idx, ["kanta", "kanta"]);
      expect(hits).toHaveLength(1);
    });

    it("skips collection entries whose collectionId has no matching Collection row", () => {
      const idx = buildCrossRefIndex(
        [],
        [c("c1", "Peace Corps")],
        [e("orphan", "c-gone", "kanta", "to sing")]
      );
      expect(dictHitsForTargets(idx, ["kanta"])).toEqual([]);
    });
  });

  describe("buildCrossRefIndex", () => {
    it("ignores collection entries with empty english (still indexes for Kriolu lookup)", () => {
      // Spec note: "Match function ignores entries where the dictionary english is empty"
      // applies to GLOSSARY-side lookup only — empty-english entries can still be
      // dict-hit targets via Kriolu match.
      const collections = [c("c1", "My Words")];
      const entries = [e("e1", "c1", "kanta", undefined)];
      const idx = buildCrossRefIndex(
        [g("g1", "to sing", ["kanta"])],
        collections,
        entries
      );
      expect(dictHitsForTargets(idx, ["kanta"])).toHaveLength(1);
      // empty english does not collide with the glossary lookup
      expect(glossaryForEntry(idx, "")).toBeNull();
    });

    it("returns a plain object (memoizable, JSON-roundtrippable)", () => {
      const idx = buildCrossRefIndex(
        [g("g1", "Hello", ["olá"])],
        [c("c1", "X")],
        [e("e1", "c1", "olá", "hello")]
      );
      expect(Object.getPrototypeOf(idx)).toBe(Object.prototype);
      expect(() => JSON.stringify(idx)).not.toThrow();
    });
  });
});
