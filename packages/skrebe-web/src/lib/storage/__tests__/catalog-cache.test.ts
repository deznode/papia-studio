import "fake-indexeddb/auto";
import { describe, it, expect, beforeEach, vi } from "vitest";
import {
  CATALOG_CACHE_TTL_MS,
  MarketplaceError,
  type CatalogIndex,
} from "@papia/text-core";
import { db, type CatalogCacheEntry } from "../db";
import { CatalogCacheService } from "../catalog-cache";

beforeEach(async () => {
  await db.catalogCache.clear();
});

const TEST_URL = "https://example.org/catalog/index.json";

function makeIndex(overrides: Partial<CatalogIndex> = {}): CatalogIndex {
  return {
    schemaVersion: 1,
    generatedAt: "2026-05-01T00:00:00Z",
    catalogName: "test-catalog",
    catalogVersion: "1.0.0",
    domains: ["health"],
    presets: [],
    ...overrides,
  };
}

/**
 * Seed an entry directly through Dexie with a controlled `fetchedAt`.
 * The service-level `set()` always stamps `Date.now()`, which makes
 * deterministic staleness boundary testing awkward without fake timers
 * (which collide with fake-indexeddb's internal queue).
 */
async function seed(
  url: string,
  index: CatalogIndex,
  fetchedAt: number
): Promise<void> {
  const entry: CatalogCacheEntry = { url, index, fetchedAt };
  await db.catalogCache.put(entry);
}

describe("CatalogCacheService", () => {
  describe("get()", () => {
    it("returns null when no entry exists for the URL", async () => {
      expect(
        await CatalogCacheService.get("https://unknown.example/")
      ).toBeNull();
    });

    it("returns stale=false when the entry is within TTL", async () => {
      const nowSpy = vi.spyOn(Date, "now").mockReturnValue(1_700_000_000_000);
      try {
        // Seeded one minute ago — well within the 24h TTL.
        await seed(TEST_URL, makeIndex(), 1_700_000_000_000 - 60_000);

        const lookup = await CatalogCacheService.get(TEST_URL);
        expect(lookup).not.toBeNull();
        expect(lookup!.index.catalogName).toBe("test-catalog");
        expect(lookup!.stale).toBe(false);
        expect(lookup!.fetchedAt).toBe(1_700_000_000_000 - 60_000);
      } finally {
        nowSpy.mockRestore();
      }
    });

    it("returns stale=true once Date.now() - fetchedAt exceeds the TTL", async () => {
      const NOW = 1_700_000_000_000;
      const nowSpy = vi.spyOn(Date, "now").mockReturnValue(NOW);
      try {
        // Entry written CATALOG_CACHE_TTL_MS + 1 ms ago — just past stale.
        await seed(TEST_URL, makeIndex(), NOW - CATALOG_CACHE_TTL_MS - 1);

        const lookup = await CatalogCacheService.get(TEST_URL);
        expect(lookup?.stale).toBe(true);
      } finally {
        nowSpy.mockRestore();
      }
    });

    it("returns stale=false at exactly the TTL boundary", async () => {
      // Boundary semantics: "older than TTL" — equal-to is still fresh.
      const NOW = 1_700_000_000_000;
      const nowSpy = vi.spyOn(Date, "now").mockReturnValue(NOW);
      try {
        await seed(TEST_URL, makeIndex(), NOW - CATALOG_CACHE_TTL_MS);

        const lookup = await CatalogCacheService.get(TEST_URL);
        expect(lookup?.stale).toBe(false);
      } finally {
        nowSpy.mockRestore();
      }
    });

    it("keeps separate entries per URL", async () => {
      const a = "https://a.example/index.json";
      const b = "https://b.example/index.json";

      await CatalogCacheService.set(a, makeIndex({ catalogName: "A" }));
      await CatalogCacheService.set(b, makeIndex({ catalogName: "B" }));

      const lookupA = await CatalogCacheService.get(a);
      const lookupB = await CatalogCacheService.get(b);
      expect(lookupA?.index.catalogName).toBe("A");
      expect(lookupB?.index.catalogName).toBe("B");
    });
  });

  describe("set()", () => {
    it("overwrites the prior entry on second write (upsert by URL)", async () => {
      await CatalogCacheService.set(TEST_URL, makeIndex({ catalogName: "v1" }));
      await CatalogCacheService.set(TEST_URL, makeIndex({ catalogName: "v2" }));

      expect(await db.catalogCache.count()).toBe(1);
      const lookup = await CatalogCacheService.get(TEST_URL);
      expect(lookup?.index.catalogName).toBe("v2");
    });

    it("stamps fetchedAt with Date.now() at write time", async () => {
      const FROZEN = 1_700_000_000_000;
      const nowSpy = vi.spyOn(Date, "now").mockReturnValue(FROZEN);
      try {
        await CatalogCacheService.set(TEST_URL, makeIndex());

        const stored = await db.catalogCache.get(TEST_URL);
        expect(stored?.fetchedAt).toBe(FROZEN);
      } finally {
        nowSpy.mockRestore();
      }
    });
  });

  describe("clear()", () => {
    it("removes a single entry when given a URL", async () => {
      const a = "https://a.example/index.json";
      const b = "https://b.example/index.json";
      await CatalogCacheService.set(a, makeIndex());
      await CatalogCacheService.set(b, makeIndex());

      await CatalogCacheService.clear(a);

      expect(await CatalogCacheService.get(a)).toBeNull();
      expect(await CatalogCacheService.get(b)).not.toBeNull();
    });

    it("clears every entry when called without arguments", async () => {
      await CatalogCacheService.set("https://a.example/", makeIndex());
      await CatalogCacheService.set("https://b.example/", makeIndex());

      await CatalogCacheService.clear();

      expect(await db.catalogCache.count()).toBe(0);
    });

    it("is a no-op when the URL has no entry", async () => {
      await expect(
        CatalogCacheService.clear("https://nothing.example/")
      ).resolves.toBeUndefined();
    });
  });

  describe("error wrapping", () => {
    it("wraps Dexie failures as MarketplaceError on get()", async () => {
      db.close();
      try {
        await expect(CatalogCacheService.get(TEST_URL)).rejects.toBeInstanceOf(
          MarketplaceError
        );
      } finally {
        await db.open();
      }
    });

    it("wraps Dexie failures as MarketplaceError on set()", async () => {
      db.close();
      try {
        await expect(
          CatalogCacheService.set(TEST_URL, makeIndex())
        ).rejects.toBeInstanceOf(MarketplaceError);
      } finally {
        await db.open();
      }
    });
  });
});
