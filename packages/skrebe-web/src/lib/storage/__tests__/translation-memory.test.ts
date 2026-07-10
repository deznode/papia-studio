import "fake-indexeddb/auto";
import { describe, it, expect, beforeEach } from "vitest";
import { db } from "../db";
import { TranslationMemoryService } from "../translation-memory";

beforeEach(async () => {
  await db.translationMemory.clear();
});

describe("TranslationMemoryService", () => {
  const baseTMEntry = {
    sourceText: "Hello world",
    targetText: "Ola mundu",
    sourceNormalized: "hello world",
    confidence: 1.0,
    approved: true,
    bundleId: "bundle-1",
    segmentId: "seg-1",
    sourceLanguage: "en",
    targetLanguage: "kea",
  };

  describe("upsert()", () => {
    it("creates a new entry with generated id and timestamps", async () => {
      const result = await TranslationMemoryService.upsert(baseTMEntry);

      expect(result.id).toBeDefined();
      expect(result.sourceText).toBe("Hello world");
      expect(result.targetText).toBe("Ola mundu");
      expect(result.sourceNormalized).toBe("hello world");
      expect(result.createdAt).toBeDefined();
      expect(result.updatedAt).toBeDefined();
    });

    it("updates existing entry when sourceNormalized + bundleId match", async () => {
      const first = await TranslationMemoryService.upsert(baseTMEntry);
      const second = await TranslationMemoryService.upsert({
        ...baseTMEntry,
        targetText: "Ola mundu updated",
      });

      expect(second.id).toBe(first.id);
      expect(second.targetText).toBe("Ola mundu updated");

      const count = await TranslationMemoryService.count();
      expect(count).toBe(1);
    });

    it("creates separate entries for different bundles with same source", async () => {
      await TranslationMemoryService.upsert(baseTMEntry);
      await TranslationMemoryService.upsert({
        ...baseTMEntry,
        bundleId: "bundle-2",
        targetText: "Ola mundo",
      });

      const count = await TranslationMemoryService.count();
      expect(count).toBe(2);
    });
  });

  describe("findExact()", () => {
    it("returns entries matching sourceNormalized sorted by updatedAt desc", async () => {
      await TranslationMemoryService.upsert({
        ...baseTMEntry,
        bundleId: "bundle-old",
      });
      // Small delay to ensure different updatedAt
      await new Promise((r) => setTimeout(r, 10));
      await TranslationMemoryService.upsert({
        ...baseTMEntry,
        bundleId: "bundle-new",
        targetText: "Newer translation",
      });

      const results = await TranslationMemoryService.findExact("hello world");

      expect(results).toHaveLength(2);
      expect(results[0]!.bundleId).toBe("bundle-new");
      expect(results[1]!.bundleId).toBe("bundle-old");
    });

    it("returns empty array for no match", async () => {
      const results = await TranslationMemoryService.findExact("nonexistent");
      expect(results).toEqual([]);
    });
  });

  describe("findBySegment()", () => {
    it("finds entry by bundleId + segmentId compound key", async () => {
      await TranslationMemoryService.upsert(baseTMEntry);

      const result = await TranslationMemoryService.findBySegment(
        "bundle-1",
        "seg-1"
      );
      expect(result).toBeDefined();
      expect(result!.sourceText).toBe("Hello world");
    });

    it("returns undefined for non-existent segment", async () => {
      const result = await TranslationMemoryService.findBySegment(
        "bundle-1",
        "nonexistent"
      );
      expect(result).toBeUndefined();
    });
  });

  describe("getByBundle()", () => {
    it("returns all entries for a bundle", async () => {
      await TranslationMemoryService.upsert(baseTMEntry);
      await TranslationMemoryService.upsert({
        ...baseTMEntry,
        sourceText: "Goodbye",
        sourceNormalized: "goodbye",
        segmentId: "seg-2",
      });
      await TranslationMemoryService.upsert({
        ...baseTMEntry,
        bundleId: "bundle-other",
      });

      const results = await TranslationMemoryService.getByBundle("bundle-1");
      expect(results).toHaveLength(2);
    });
  });

  describe("getAll()", () => {
    it("returns all entries", async () => {
      await TranslationMemoryService.upsert(baseTMEntry);
      await TranslationMemoryService.upsert({
        ...baseTMEntry,
        bundleId: "bundle-2",
      });

      const all = await TranslationMemoryService.getAll();
      expect(all).toHaveLength(2);
    });
  });

  describe("deleteBySegment()", () => {
    it("deletes entry matching bundleId + segmentId", async () => {
      await TranslationMemoryService.upsert(baseTMEntry);
      const deleted = await TranslationMemoryService.deleteBySegment(
        "bundle-1",
        "seg-1"
      );

      expect(deleted).toBe(true);
      expect(await TranslationMemoryService.count()).toBe(0);
    });

    it("returns false for non-existent entry", async () => {
      const deleted = await TranslationMemoryService.deleteBySegment(
        "bundle-1",
        "nonexistent"
      );
      expect(deleted).toBe(false);
    });
  });

  describe("sentence-level (G2)", () => {
    it("persists sentenceIndex on upsert", async () => {
      const e = await TranslationMemoryService.upsert({
        ...baseTMEntry,
        sourceText: "One.",
        targetText: "Un.",
        sourceNormalized: "one.",
        segmentId: "s1",
        sentenceIndex: 0,
      });
      const stored = await db.translationMemory.get(e.id);
      expect(stored?.sentenceIndex).toBe(0);
    });

    it("deleteBySegment removes ALL sentence rows for a paragraph", async () => {
      for (const [i, src] of ["One.", "Two.", "Three."].entries()) {
        await TranslationMemoryService.upsert({
          ...baseTMEntry,
          sourceText: src,
          targetText: `t${i}`,
          sourceNormalized: src.toLowerCase(),
          segmentId: "seg-A",
          sentenceIndex: i,
        });
      }
      // A different paragraph's entry must survive.
      await TranslationMemoryService.upsert({
        ...baseTMEntry,
        sourceText: "Other.",
        targetText: "o",
        sourceNormalized: "other.",
        segmentId: "seg-B",
        sentenceIndex: 0,
      });

      const removed = await TranslationMemoryService.deleteBySegment(
        "bundle-1",
        "seg-A"
      );
      expect(removed).toBe(true);
      expect(
        await db.translationMemory
          .where("[bundleId+segmentId]")
          .equals(["bundle-1", "seg-A"])
          .count()
      ).toBe(0);
      expect(
        await db.translationMemory
          .where("[bundleId+segmentId]")
          .equals(["bundle-1", "seg-B"])
          .count()
      ).toBe(1);
    });
  });

  describe("delete()", () => {
    it("deletes entry by id", async () => {
      const entry = await TranslationMemoryService.upsert(baseTMEntry);
      const deleted = await TranslationMemoryService.delete(entry.id);

      expect(deleted).toBe(true);
      expect(await TranslationMemoryService.count()).toBe(0);
    });
  });

  describe("bulkImport()", () => {
    it("imports multiple entries", async () => {
      const entries = [
        {
          ...baseTMEntry,
          id: "import-1",
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
        {
          ...baseTMEntry,
          id: "import-2",
          sourceNormalized: "goodbye",
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
      ];

      const count = await TranslationMemoryService.bulkImport(entries);
      expect(count).toBe(2);
      expect(await TranslationMemoryService.count()).toBe(2);
    });
  });

  describe("count()", () => {
    it("returns 0 for empty table", async () => {
      expect(await TranslationMemoryService.count()).toBe(0);
    });
  });
});
