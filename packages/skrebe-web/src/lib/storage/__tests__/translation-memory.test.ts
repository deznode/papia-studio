import "fake-indexeddb/auto";
import { describe, it, expect, beforeEach } from "vitest";
import { alignSentencePairs, normalizeTMKey } from "@papia/text-core";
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

    it("updates existing entry when sourceNormalized + bundleId + segmentId match", async () => {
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

    it("creates separate entries for the same sentence in different paragraphs", async () => {
      // "Thank you." in two paragraphs of ONE bundle. Before the dedup key
      // included segmentId these collapsed into a single last-writer-owned row.
      await TranslationMemoryService.upsert({
        ...baseTMEntry,
        sourceText: "Thank you.",
        targetText: "Obrigadu.",
        sourceNormalized: "thank you.",
        segmentId: "seg-A",
        sentenceIndex: 1,
      });
      await TranslationMemoryService.upsert({
        ...baseTMEntry,
        sourceText: "Thank you.",
        targetText: "Obrigadu.",
        sourceNormalized: "thank you.",
        segmentId: "seg-B",
        sentenceIndex: 0,
      });

      expect(await TranslationMemoryService.count()).toBe(2);
    });

    it("still dedups on sourceNormalized + bundleId when segmentId is absent", async () => {
      // TMX import (`tmx-export.ts`) writes rows with no segmentId; they are
      // excluded from the [bundleId+segmentId] index, so the coarse key stands.
      const { segmentId: _drop, ...noSegment } = baseTMEntry;
      const first = await TranslationMemoryService.upsert(noSegment);
      const second = await TranslationMemoryService.upsert({
        ...noSegment,
        targetText: "Ola mundu updated",
      });

      expect(second.id).toBe(first.id);
      expect(await TranslationMemoryService.count()).toBe(1);
    });

    it("does not adopt a segmentId-less row when a paragraph is approved", async () => {
      // A TMX-imported row must not be captured by an approving paragraph —
      // otherwise unapproving that paragraph deletes the user's imported memory.
      const { segmentId: _drop, ...imported } = baseTMEntry;
      const tmxRow = await TranslationMemoryService.upsert(imported);

      await TranslationMemoryService.upsert({
        ...baseTMEntry,
        segmentId: "seg-A",
        targetText: "Ola mundu (approved)",
      });

      const stored = await db.translationMemory.get(tmxRow.id);
      expect(stored?.segmentId).toBeUndefined();
      expect(await TranslationMemoryService.count()).toBe(2);

      await TranslationMemoryService.deleteBySegment("bundle-1", "seg-A");
      expect(await db.translationMemory.get(tmxRow.id)).toBeDefined();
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

    it("resolves a duplicated sentence to the most recent translation", async () => {
      // Splitting the row per paragraph must not change WHICH translation is
      // reused. `tmLookupExact` sorts by updatedAt desc, so the last approval
      // still wins — exactly what the old single collapsed row held.
      await TranslationMemoryService.upsert({
        ...baseTMEntry,
        sourceText: "Thank you.",
        targetText: "Obrigadu.",
        sourceNormalized: "thank you.",
        segmentId: "seg-A",
      });
      await new Promise((r) => setTimeout(r, 10));
      await TranslationMemoryService.upsert({
        ...baseTMEntry,
        sourceText: "Thank you.",
        targetText: "Grasa.",
        sourceNormalized: "thank you.",
        segmentId: "seg-B",
      });

      const results = await TranslationMemoryService.findExact("thank you.");
      expect(results).toHaveLength(2);
      expect(results[0]!.targetText).toBe("Grasa.");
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

    it("unapproving one paragraph keeps a sentence shared with another", async () => {
      // The G2 data-loss case. Paragraph A and paragraph B of the same bundle
      // both contain "Thank you."; B is approved last. Unapproving B must not
      // delete the memory that still-approved A depends on.
      for (const [i, src] of ["Hello.", "Thank you."].entries()) {
        await TranslationMemoryService.upsert({
          ...baseTMEntry,
          sourceText: src,
          targetText: `a${i}`,
          sourceNormalized: src.toLowerCase(),
          segmentId: "seg-A",
          sentenceIndex: i,
        });
      }
      for (const [i, src] of ["Thank you.", "Goodbye."].entries()) {
        await TranslationMemoryService.upsert({
          ...baseTMEntry,
          sourceText: src,
          targetText: `b${i}`,
          sourceNormalized: src.toLowerCase(),
          segmentId: "seg-B",
          sentenceIndex: i,
        });
      }

      await TranslationMemoryService.deleteBySegment("bundle-1", "seg-B");

      // A's two sentences survive intact...
      const survivors = await TranslationMemoryService.getByBundle("bundle-1");
      expect(survivors).toHaveLength(2);
      expect(survivors.every((e) => e.segmentId === "seg-A")).toBe(true);

      // ...and the shared sentence is still reusable.
      const found = await TranslationMemoryService.findExact("thank you.");
      expect(found).toHaveLength(1);
      expect(found[0]!.segmentId).toBe("seg-A");
    });

    it("survives unapproval when ingested through the real alignSentencePairs", async () => {
      // Mirrors useTMIngestion: align a paragraph, then upsert each sentence
      // under the paragraph's segmentId. Driving the real aligner rather than
      // hand-written keys is what the eval harness never did — it builds its
      // corpus from segmentSentenceTexts and so could not observe this bug.
      const ingest = async (
        segmentId: string,
        source: string,
        target: string
      ) => {
        for (const pair of alignSentencePairs(source, target)) {
          await TranslationMemoryService.upsert({
            ...baseTMEntry,
            sourceText: pair.source,
            targetText: pair.target,
            sourceNormalized: normalizeTMKey(pair.source),
            segmentId,
            sentenceIndex: pair.sentenceIndex,
          });
        }
      };

      await ingest("seg-A", "Hello. Thank you.", "Ola. Obrigadu.");
      await ingest("seg-B", "Thank you. Goodbye.", "Obrigadu. Txau.");
      expect(await TranslationMemoryService.count()).toBe(4);

      await TranslationMemoryService.deleteBySegment("bundle-1", "seg-B");

      const survivors = await TranslationMemoryService.getByBundle("bundle-1");
      expect(survivors).toHaveLength(2);

      const shared = await TranslationMemoryService.findExact(
        normalizeTMKey("Thank you.")
      );
      expect(shared).toHaveLength(1);
      expect(shared[0]!.targetText).toBe("Obrigadu.");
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
