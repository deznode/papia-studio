import { describe, it, expect, beforeEach } from "vitest";
import { UserCollectionProvider } from "../user-collection-provider";
import type { CollectionEntry } from "@/lib/storage/db";

/**
 * Pure in-memory tests against the `setSnapshot` injection point.
 *
 * Two-instance isolation focus (spec 048 T-11 AC): each provider holds its
 * own snapshot and `meta`. Snapshots dispatched to one instance must NOT
 * cross-pollute another. This is the contract `useDictionaryEntries` relies
 * on when it dispatches per-`collectionId` slices to the right provider.
 */

function entry(
  partial: Partial<CollectionEntry> &
    Pick<CollectionEntry, "id" | "collectionId" | "word">
): CollectionEntry {
  return {
    id: partial.id,
    collectionId: partial.collectionId,
    word: partial.word,
    english: partial.english,
    pos: partial.pos,
    dialect: partial.dialect,
    example: partial.example,
    notes: partial.notes,
    flags: partial.flags,
    createdAt: partial.createdAt ?? 1_700_000_000_000,
  };
}

describe("UserCollectionProvider", () => {
  describe("meta", () => {
    it("constructs meta with constructor options", () => {
      const provider = new UserCollectionProvider({
        collectionId: "default-user-collection",
        name: "My words",
      });
      expect(provider.meta).toMatchObject({
        id: "default-user-collection",
        name: "My words",
        shortName: "M",
        entryCount: 0,
        license: "user-contributed",
      });
    });

    it("honors explicit shortName + license overrides", () => {
      const provider = new UserCollectionProvider({
        collectionId: "field-trip-2026",
        name: "Field trip 2026",
        shortName: "FT",
        license: "CC-BY-4.0",
      });
      expect(provider.meta.shortName).toBe("FT");
      expect(provider.meta.license).toBe("CC-BY-4.0");
    });

    it("setSnapshot updates entryCount in place (same meta ref)", () => {
      const provider = new UserCollectionProvider({
        collectionId: "c1",
        name: "C1",
      });
      const metaRef = provider.meta;
      provider.setSnapshot([
        entry({ id: "e1", collectionId: "c1", word: "abi" }),
        entry({ id: "e2", collectionId: "c1", word: "bati" }),
      ]);
      expect(provider.meta.entryCount).toBe(2);
      // Same object reference — must mutate in place so the registry's
      // sidebar pill is reactive without a re-register.
      expect(provider.meta).toBe(metaRef);
    });
  });

  describe("two-instance isolation (T-11 AC)", () => {
    let providerA: UserCollectionProvider;
    let providerB: UserCollectionProvider;

    beforeEach(() => {
      providerA = new UserCollectionProvider({
        collectionId: "default-user-collection",
        name: "My words",
      });
      providerB = new UserCollectionProvider({
        collectionId: "field-trip",
        name: "Field trip",
      });
    });

    it("distinct snapshots — A's setSnapshot does not affect B", () => {
      providerA.setSnapshot([
        entry({
          id: "a1",
          collectionId: "default-user-collection",
          word: "abi",
        }),
        entry({
          id: "a2",
          collectionId: "default-user-collection",
          word: "bati",
        }),
      ]);
      providerB.setSnapshot([
        entry({ id: "b1", collectionId: "field-trip", word: "kola" }),
      ]);
      expect(providerA.meta.entryCount).toBe(2);
      expect(providerB.meta.entryCount).toBe(1);
      expect(providerA.listEntries().map((e) => e.headword)).toEqual([
        "abi",
        "bati",
      ]);
      expect(providerB.listEntries().map((e) => e.headword)).toEqual(["kola"]);
    });

    it("lookup is scoped to each provider's own snapshot", () => {
      providerA.setSnapshot([
        entry({
          id: "a1",
          collectionId: "default-user-collection",
          word: "abi",
        }),
      ]);
      providerB.setSnapshot([
        entry({ id: "b1", collectionId: "field-trip", word: "abi" }),
      ]);
      // Same headword, distinct providers → each lookup returns ITS row,
      // tagged with ITS sourceId and uid.
      const aMatch = providerA.lookup("abi");
      const bMatch = providerB.lookup("abi");
      expect(aMatch?.sourceId).toBe("default-user-collection");
      expect(aMatch?.uid).toBe("a1");
      expect(bMatch?.sourceId).toBe("field-trip");
      expect(bMatch?.uid).toBe("b1");
    });

    it("meta refs are independent — mutating one doesn't shift the other", () => {
      const metaA = providerA.meta;
      const metaB = providerB.meta;
      providerA.setSnapshot([
        entry({
          id: "a1",
          collectionId: "default-user-collection",
          word: "abi",
        }),
      ]);
      expect(metaA.entryCount).toBe(1);
      expect(metaB.entryCount).toBe(0);
      expect(metaA).not.toBe(metaB);
    });
  });

  describe("uid identity (ADR-0020)", () => {
    it("toEntry sets uid = row.id (the stored nanoid)", () => {
      const provider = new UserCollectionProvider({
        collectionId: "c1",
        name: "C1",
      });
      provider.setSnapshot([
        entry({ id: "pTkN0Sf9XzQyA1bC2dE3F", collectionId: "c1", word: "abi" }),
      ]);
      const match = provider.lookup("abi");
      expect(match?.uid).toBe("pTkN0Sf9XzQyA1bC2dE3F");
    });

    it("uid survives a hypothetical headword rename (same row.id, new word)", () => {
      const provider = new UserCollectionProvider({
        collectionId: "c1",
        name: "C1",
      });
      provider.setSnapshot([
        entry({ id: "stable-uid", collectionId: "c1", word: "kaza" }),
      ]);
      expect(provider.lookup("kaza")?.uid).toBe("stable-uid");
      // Curator edits the headword: same row.id (rename, not delete+add).
      provider.setSnapshot([
        entry({ id: "stable-uid", collectionId: "c1", word: "kasa" }),
      ]);
      expect(provider.lookup("kasa")?.uid).toBe("stable-uid");
      // The rename-stable uid is the curator-workflow ergonomics win
      // documented in ADR-0020.
    });
  });

  describe("lookup()", () => {
    let provider: UserCollectionProvider;

    beforeEach(() => {
      provider = new UserCollectionProvider({
        collectionId: "c1",
        name: "C1",
      });
      provider.setSnapshot([
        entry({
          id: "e1",
          collectionId: "c1",
          word: "abi",
          english: "to open",
          pos: "verb",
        }),
        entry({
          id: "e2",
          collectionId: "c1",
          word: "bati",
          english: "to hit",
        }),
      ]);
    });

    it("matches case-insensitively", () => {
      const match = provider.lookup("ABI");
      expect(match?.headword).toBe("abi");
      expect(match?.sourceId).toBe("c1");
      expect(match?.definitions[0]?.gloss).toBe("to open");
    });

    it("returns undefined for misses", () => {
      expect(provider.lookup("zztop")).toBeUndefined();
    });
  });

  describe("search()", () => {
    let provider: UserCollectionProvider;

    beforeEach(() => {
      provider = new UserCollectionProvider({
        collectionId: "c1",
        name: "C1",
      });
      provider.setSnapshot([
        entry({ id: "e1", collectionId: "c1", word: "abi" }),
        entry({ id: "e2", collectionId: "c1", word: "abu" }),
        entry({ id: "e3", collectionId: "c1", word: "bati" }),
      ]);
    });

    it("returns prefix matches", () => {
      const results = provider.search("ab");
      expect(results.map((r) => r.headword)).toEqual(["abi", "abu"]);
    });

    it("respects limit", () => {
      expect(provider.search("ab", { limit: 1 })).toHaveLength(1);
    });

    it("returns empty array for misses", () => {
      expect(provider.search("zz")).toEqual([]);
    });
  });

  describe("listEntries()", () => {
    let provider: UserCollectionProvider;

    beforeEach(() => {
      provider = new UserCollectionProvider({
        collectionId: "c1",
        name: "C1",
      });
      const rows: CollectionEntry[] = [];
      for (let i = 0; i < 5; i += 1) {
        rows.push(entry({ id: `e${i}`, collectionId: "c1", word: `w${i}` }));
      }
      provider.setSnapshot(rows);
    });

    it("returns all entries by default", () => {
      expect(provider.listEntries()).toHaveLength(5);
    });

    it("respects offset + limit", () => {
      const page = provider.listEntries(2, 2);
      expect(page.map((e) => e.headword)).toEqual(["w2", "w3"]);
    });
  });

  describe("ADR-0011 virtual needs-review channel", () => {
    it("rows flagged `needs-review` map to `confidence: 0`", () => {
      const provider = new UserCollectionProvider({
        collectionId: "c1",
        name: "C1",
      });
      provider.setSnapshot([
        entry({
          id: "e1",
          collectionId: "c1",
          word: "abi",
          flags: ["needs-review"],
        }),
        entry({ id: "e2", collectionId: "c1", word: "bati" }),
      ]);
      expect(provider.lookup("abi")?.confidence).toBe(0);
      // Unflagged rows must NOT get confidence:0 — the workbench progress
      // bar treats them as clean.
      expect(provider.lookup("bati")?.confidence).toBeUndefined();
    });

    it("rows flagged `ocr-artifact` also surface as confidence: 0", () => {
      const provider = new UserCollectionProvider({
        collectionId: "c1",
        name: "C1",
      });
      provider.setSnapshot([
        entry({
          id: "e1",
          collectionId: "c1",
          word: "abi",
          flags: ["ocr-artifact"],
        }),
      ]);
      expect(provider.lookup("abi")?.confidence).toBe(0);
    });

    it("`non-alupec` flag alone does NOT trigger confidence: 0", () => {
      const provider = new UserCollectionProvider({
        collectionId: "c1",
        name: "C1",
      });
      provider.setSnapshot([
        entry({
          id: "e1",
          collectionId: "c1",
          word: "abi",
          flags: ["non-alupec"],
        }),
      ]);
      expect(provider.lookup("abi")?.confidence).toBeUndefined();
    });
  });

  describe("DictEntry mapping", () => {
    let provider: UserCollectionProvider;

    beforeEach(() => {
      provider = new UserCollectionProvider({
        collectionId: "c1",
        name: "C1",
      });
    });

    it("dialect → DialectTag (badiu → santiago)", () => {
      provider.setSnapshot([
        entry({ id: "e1", collectionId: "c1", word: "abi", dialect: "badiu" }),
      ]);
      expect(provider.lookup("abi")?.dialects).toEqual(["santiago"]);
    });

    it("dialect → DialectTag (sanpajudu → sao-vicente)", () => {
      provider.setSnapshot([
        entry({
          id: "e1",
          collectionId: "c1",
          word: "abi",
          dialect: "sanpajudu",
        }),
      ]);
      expect(provider.lookup("abi")?.dialects).toEqual(["sao-vicente"]);
    });

    it("missing dialect defaults to 'common'", () => {
      provider.setSnapshot([
        entry({ id: "e1", collectionId: "c1", word: "abi" }),
      ]);
      expect(provider.lookup("abi")?.dialects).toEqual(["common"]);
    });

    it("example string lands in the first definition's examples array", () => {
      provider.setSnapshot([
        entry({
          id: "e1",
          collectionId: "c1",
          word: "abi",
          example: "N abi porta",
        }),
      ]);
      const match = provider.lookup("abi");
      expect(match?.definitions[0]?.examples).toEqual(["N abi porta"]);
    });

    it("no example → empty examples array", () => {
      provider.setSnapshot([
        entry({ id: "e1", collectionId: "c1", word: "abi" }),
      ]);
      expect(provider.lookup("abi")?.definitions[0]?.examples).toEqual([]);
    });
  });
});
