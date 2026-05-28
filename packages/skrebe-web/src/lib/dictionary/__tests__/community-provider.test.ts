import { describe, it, expect, beforeEach } from "vitest";
import { CommunityProvider } from "../community-provider";
import type { UserWord } from "@/lib/storage/db";

/**
 * Pure in-memory tests against the `setSnapshot` injection point.
 * No Dexie / IDB required: `CommunityProvider` keeps its own array and
 * the consuming hook is responsible for feeding it via `useLiveQuery`.
 */

function row(partial: Partial<UserWord> & Pick<UserWord, "word">): UserWord {
  return {
    id: partial.id ?? partial.word,
    word: partial.word,
    english: partial.english,
    pos: partial.pos,
    dialect: partial.dialect,
    createdAt: partial.createdAt ?? "2026-01-01T00:00:00.000Z",
    source: partial.source ?? "user",
    notes: partial.notes,
    flags: partial.flags,
    example: partial.example,
  };
}

describe("CommunityProvider", () => {
  let provider: CommunityProvider;

  beforeEach(() => {
    provider = new CommunityProvider();
  });

  describe("meta", () => {
    it("starts with entryCount 0", () => {
      expect(provider.meta).toMatchObject({
        id: "community",
        name: "Community",
        shortName: "C",
        entryCount: 0,
        license: "user-contributed",
      });
    });

    it("setSnapshot updates entryCount in place", () => {
      const metaRef = provider.meta;
      provider.setSnapshot([
        row({ word: "abi" }),
        row({ word: "bati" }),
        row({ word: "kazu" }),
      ]);
      expect(provider.meta.entryCount).toBe(3);
      // Same object reference — must mutate in place so the consuming
      // registry's pill count is reactive without a re-register.
      expect(provider.meta).toBe(metaRef);
    });
  });

  describe("lookup()", () => {
    beforeEach(() => {
      provider.setSnapshot([
        row({ word: "abi", english: "to open", pos: "verb" }),
        row({ word: "bati", english: "to hit" }),
      ]);
    });

    it("matches case-insensitively", () => {
      const entry = provider.lookup("ABI");
      expect(entry?.headword).toBe("abi");
      expect(entry?.sourceId).toBe("community");
      expect(entry?.definitions[0]?.gloss).toBe("to open");
    });

    it("returns undefined for misses", () => {
      expect(provider.lookup("zztop")).toBeUndefined();
    });
  });

  describe("search()", () => {
    beforeEach(() => {
      provider.setSnapshot([
        row({ word: "abi" }),
        row({ word: "abu" }),
        row({ word: "bati" }),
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
    beforeEach(() => {
      const rows: UserWord[] = [];
      for (let i = 0; i < 5; i += 1) {
        rows.push(row({ word: `w${i}` }));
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

  describe("ADR-0011 virtual needs-review channel (T-13)", () => {
    it("rows flagged `needs-review` map to `confidence: 0`", () => {
      provider.setSnapshot([
        row({ word: "abi", flags: ["needs-review"] }),
        row({ word: "bati" }),
      ]);
      expect(provider.lookup("abi")?.confidence).toBe(0);
      // Unflagged rows do NOT get confidence:0 (must be undefined so
      // the workbench progress bar treats them as clean).
      expect(provider.lookup("bati")?.confidence).toBeUndefined();
    });

    it("rows flagged `ocr-artifact` also surface as confidence: 0", () => {
      provider.setSnapshot([row({ word: "abi", flags: ["ocr-artifact"] })]);
      expect(provider.lookup("abi")?.confidence).toBe(0);
    });

    it("`non-alupec` flag alone does NOT trigger confidence: 0", () => {
      provider.setSnapshot([row({ word: "abi", flags: ["non-alupec"] })]);
      expect(provider.lookup("abi")?.confidence).toBeUndefined();
    });
  });

  describe("DictEntry mapping", () => {
    it("dialect → DialectTag (badiu → santiago)", () => {
      provider.setSnapshot([row({ word: "abi", dialect: "badiu" })]);
      expect(provider.lookup("abi")?.dialects).toEqual(["santiago"]);
    });

    it("dialect → DialectTag (sanpajudu → sao-vicente)", () => {
      provider.setSnapshot([row({ word: "abi", dialect: "sanpajudu" })]);
      expect(provider.lookup("abi")?.dialects).toEqual(["sao-vicente"]);
    });

    it("missing dialect defaults to 'common'", () => {
      provider.setSnapshot([row({ word: "abi" })]);
      expect(provider.lookup("abi")?.dialects).toEqual(["common"]);
    });

    it("example string lands in the first definition's examples array", () => {
      provider.setSnapshot([row({ word: "abi", example: "N abi porta" })]);
      const entry = provider.lookup("abi");
      expect(entry?.definitions[0]?.examples).toEqual(["N abi porta"]);
    });

    it("no example → empty examples array", () => {
      provider.setSnapshot([row({ word: "abi" })]);
      expect(provider.lookup("abi")?.definitions[0]?.examples).toEqual([]);
    });
  });
});
