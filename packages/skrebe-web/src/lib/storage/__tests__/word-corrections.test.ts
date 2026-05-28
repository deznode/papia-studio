import "fake-indexeddb/auto";
import { describe, it, expect, beforeEach, vi } from "vitest";
import { db } from "../db";
import { WordCorrectionService } from "../word-corrections";

beforeEach(async () => {
  await db.wordCorrections.clear();
});

describe("WordCorrectionService", () => {
  describe("create()", () => {
    it("creates a correction with generated id and timestamps", async () => {
      const result = await WordCorrectionService.create({
        sourceId: "peace-corps",
        originalWord: "Abandona",
        corrections: { english: "To abandon" },
        flags: ["needs-review"],
      });

      expect(result.id).toBeDefined();
      expect(result.sourceId).toBe("peace-corps");
      expect(result.originalWord).toBe("abandona"); // normalized
      expect(result.corrections.english).toBe("To abandon");
      expect(result.flags).toEqual(["needs-review"]);
      expect(result.createdAt).toBeDefined();
      expect(result.updatedAt).toBeDefined();
    });
  });

  describe("getByWord()", () => {
    it("finds a correction by sourceId + originalWord", async () => {
      await WordCorrectionService.create({
        sourceId: "peace-corps",
        originalWord: "abandona",
        corrections: { word: "abandona" },
      });

      const found = await WordCorrectionService.getByWord(
        "peace-corps",
        "abandona"
      );
      expect(found).toBeDefined();
      expect(found!.originalWord).toBe("abandona");
    });

    it("returns undefined for non-existent word", async () => {
      const found = await WordCorrectionService.getByWord(
        "peace-corps",
        "nonexistent"
      );
      expect(found).toBeUndefined();
    });
  });

  describe("getAll()", () => {
    it("returns all corrections sorted by creation date", async () => {
      await WordCorrectionService.create({
        sourceId: "peace-corps",
        originalWord: "word1",
        corrections: {},
      });
      await WordCorrectionService.create({
        sourceId: "peace-corps",
        originalWord: "word2",
        corrections: {},
      });

      const all = await WordCorrectionService.getAll();
      expect(all).toHaveLength(2);
    });
  });

  describe("getBySource()", () => {
    it("filters by sourceId", async () => {
      await WordCorrectionService.create({
        sourceId: "peace-corps",
        originalWord: "word1",
        corrections: {},
      });
      await WordCorrectionService.create({
        sourceId: "other-source",
        originalWord: "word2",
        corrections: {},
      });

      const pcOnly = await WordCorrectionService.getBySource("peace-corps");
      expect(pcOnly).toHaveLength(1);
      expect(pcOnly[0]!.sourceId).toBe("peace-corps");
    });
  });

  describe("getAllFlagged()", () => {
    it("returns only corrections with flags", async () => {
      await WordCorrectionService.create({
        sourceId: "peace-corps",
        originalWord: "word1",
        corrections: {},
        flags: ["ocr-artifact"],
      });
      await WordCorrectionService.create({
        sourceId: "peace-corps",
        originalWord: "word2",
        corrections: {},
      });

      const flagged = await WordCorrectionService.getAllFlagged();
      expect(flagged).toHaveLength(1);
      expect(flagged[0]!.flags).toContain("ocr-artifact");
    });
  });

  describe("update()", () => {
    it("updates correction fields", async () => {
      vi.useFakeTimers({ toFake: ["Date"] });
      try {
        vi.setSystemTime(new Date("2026-01-01T00:00:00.000Z"));
        const created = await WordCorrectionService.create({
          sourceId: "peace-corps",
          originalWord: "word1",
          corrections: { english: "old" },
        });

        vi.setSystemTime(new Date("2026-01-01T00:00:00.001Z"));
        const updated = await WordCorrectionService.update(created.id, {
          corrections: { english: "new" },
        });

        expect(updated).toBeDefined();
        expect(updated!.corrections.english).toBe("new");
        expect(updated!.updatedAt).not.toBe(created.updatedAt);
      } finally {
        vi.useRealTimers();
      }
    });

    it("returns undefined for non-existent id", async () => {
      const result = await WordCorrectionService.update("nonexistent", {
        corrections: {},
      });
      expect(result).toBeUndefined();
    });

    // PR #116 review (codex bot): documents the replace contract so
    // consumers know they MUST merge before update. The previous
    // DictionaryWorkbench.handleSave and MobileDictionary.handleSubmitFix
    // bug was a naked replace that silently dropped prior overrides
    // (e.g. editing only flags/notes erased word/english/pos).
    it("update() with partial corrections REPLACES the prior object", async () => {
      const created = await WordCorrectionService.create({
        sourceId: "peace-corps",
        originalWord: "word1",
        corrections: { word: "kanpu", english: "old", pos: "noun" },
      });
      await WordCorrectionService.update(created.id, {
        corrections: { english: "new" },
      });
      const fetched = await WordCorrectionService.getByWord(
        "peace-corps",
        "word1"
      );
      expect(fetched?.corrections).toEqual({ english: "new" });
    });

    it("update() preserves prior fields when consumer merges first", async () => {
      const created = await WordCorrectionService.create({
        sourceId: "peace-corps",
        originalWord: "word1",
        corrections: { word: "kanpu", english: "old", pos: "noun" },
      });
      const partial = { english: "new" };
      await WordCorrectionService.update(created.id, {
        corrections: { ...created.corrections, ...partial },
      });
      const fetched = await WordCorrectionService.getByWord(
        "peace-corps",
        "word1"
      );
      expect(fetched?.corrections).toEqual({
        word: "kanpu",
        english: "new",
        pos: "noun",
      });
    });
  });

  describe("reviewedAt (spec 047 W5d)", () => {
    it("create() persists reviewedAt when provided", async () => {
      const created = await WordCorrectionService.create({
        sourceId: "peace-corps",
        originalWord: "abandona",
        corrections: {},
        flags: [],
        reviewedAt: "2026-05-28T12:00:00.000Z",
      });

      expect(created.reviewedAt).toBe("2026-05-28T12:00:00.000Z");
      const fetched = await WordCorrectionService.getByWord(
        "peace-corps",
        "abandona"
      );
      expect(fetched?.reviewedAt).toBe("2026-05-28T12:00:00.000Z");
    });

    it("create() omits reviewedAt when not provided (undefined, not null)", async () => {
      const created = await WordCorrectionService.create({
        sourceId: "peace-corps",
        originalWord: "abandona",
        corrections: { english: "to abandon" },
      });

      expect(created.reviewedAt).toBeUndefined();
    });

    it("update() sets reviewedAt on an existing correction", async () => {
      const created = await WordCorrectionService.create({
        sourceId: "peace-corps",
        originalWord: "abandona",
        corrections: { english: "to abandon" },
        flags: ["needs-review"],
      });
      expect(created.reviewedAt).toBeUndefined();

      const updated = await WordCorrectionService.update(created.id, {
        flags: [],
        reviewedAt: "2026-05-28T12:00:00.000Z",
      });

      expect(updated?.reviewedAt).toBe("2026-05-28T12:00:00.000Z");
      expect(updated?.flags).toEqual([]);
      // Editing fields without passing reviewedAt must NOT clobber it.
      const refetched = await WordCorrectionService.update(created.id, {
        corrections: { english: "feel low" },
      });
      expect(refetched?.reviewedAt).toBe("2026-05-28T12:00:00.000Z");
    });
  });

  describe("delete()", () => {
    it("deletes a correction", async () => {
      const created = await WordCorrectionService.create({
        sourceId: "peace-corps",
        originalWord: "word1",
        corrections: {},
      });

      const deleted = await WordCorrectionService.delete(created.id);
      expect(deleted).toBe(true);

      const count = await WordCorrectionService.count();
      expect(count).toBe(0);
    });

    it("returns false for non-existent id", async () => {
      expect(await WordCorrectionService.delete("nonexistent")).toBe(false);
    });
  });

  describe("count()", () => {
    it("returns total correction count", async () => {
      expect(await WordCorrectionService.count()).toBe(0);

      await WordCorrectionService.create({
        sourceId: "peace-corps",
        originalWord: "word1",
        corrections: {},
      });

      expect(await WordCorrectionService.count()).toBe(1);
    });
  });

  describe("exportPatch()", () => {
    it("exports corrections as a patch with stats", async () => {
      await WordCorrectionService.create({
        sourceId: "peace-corps",
        originalWord: "abandona",
        corrections: { english: "To leave behind" },
        flags: ["needs-review"],
      });

      const patch = await WordCorrectionService.exportPatch("peace-corps");

      expect(patch.version).toBe(1);
      expect(patch.sourceId).toBe("peace-corps");
      expect(patch.exportedAt).toBeDefined();
      expect(patch.corrections).toHaveLength(1);
      expect(patch.corrections[0]!.originalWord).toBe("abandona");
      expect(patch.flags).toHaveLength(1);
      expect(patch.stats.totalCorrections).toBe(1);
      expect(patch.stats.totalFlagged).toBe(1);
    });
  });

  describe("importPatch()", () => {
    it("imports a patch and creates corrections", async () => {
      const patch = {
        version: 1 as const,
        sourceId: "peace-corps",
        exportedAt: new Date().toISOString(),
        corrections: [{ originalWord: "word1", fields: { english: "test" } }],
        flags: [{ originalWord: "word1", flags: ["needs-review" as const] }],
        stats: { totalCorrections: 1, totalFlagged: 1 },
      };

      const count = await WordCorrectionService.importPatch(patch);
      expect(count).toBe(1); // 1 correction (flags merged into same entry)

      const all = await WordCorrectionService.getAll();
      expect(all).toHaveLength(1);
      expect(all[0]!.corrections.english).toBe("test");
      expect(all[0]!.flags).toContain("needs-review");
    });

    it("round-trips export/import", async () => {
      await WordCorrectionService.create({
        sourceId: "peace-corps",
        originalWord: "abandona",
        corrections: { english: "To leave" },
        flags: ["non-alupec"],
      });

      const exported = await WordCorrectionService.exportPatch("peace-corps");

      // Clear and re-import
      await db.wordCorrections.clear();
      const imported = await WordCorrectionService.importPatch(exported);
      expect(imported).toBe(1);

      const found = await WordCorrectionService.getByWord(
        "peace-corps",
        "abandona"
      );
      expect(found).toBeDefined();
      expect(found!.corrections.english).toBe("To leave");
      expect(found!.flags).toContain("non-alupec");
    });
  });
});
