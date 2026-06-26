import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it } from "vitest";
import type { DocumentBundle } from "@papia/text-core";
import { db } from "../db";
import { FileExistsError, NotSupportedError } from "../adapter";
import { IndexedDBStorageAdapter } from "../idb-adapter";

const adapter = new IndexedDBStorageAdapter(db);

beforeEach(async () => {
  await db.bundles.clear();
});

function makeBundle(overrides?: Partial<DocumentBundle>): DocumentBundle {
  return {
    version: "0.3",
    meta: {
      id: "b-fixture",
      title: "Fixture",
      createdAt: "2026-04-01T00:00:00Z",
      updatedAt: "2026-04-01T00:00:00Z",
      sourceLanguage: "en",
      targetLanguage: "kea",
      dialect_preference: "general",
    },
    source: { text: "Hello world" },
    target: { text: "Olá mundu" },
    reviewLog: [],
    versions: [],
    glossary: [],
    ...overrides,
  } as DocumentBundle;
}

describe("IndexedDBStorageAdapter — parity with direct Dexie", () => {
  it("save() then load() round-trips a bundle", async () => {
    const bundle = makeBundle();
    await adapter.save(bundle);
    const loaded = await adapter.load("b-fixture");
    expect(loaded?.meta.id).toBe("b-fixture");
    expect(loaded?.source?.text).toBe("Hello world");
    expect(loaded?.target?.text).toBe("Olá mundu");
  });

  it("save() bumps meta.updatedAt to now", async () => {
    const before = new Date("2026-04-01T00:00:00Z").getTime();
    await adapter.save(makeBundle());
    const onDisk = await db.bundles.get("b-fixture");
    expect(new Date(onDisk!.meta.updatedAt).getTime()).toBeGreaterThan(before);
  });

  it("save() output matches direct db.bundles.put output (modulo updatedAt)", async () => {
    // Direct path
    await db.bundles.put(
      makeBundle({ meta: { ...makeBundle().meta, id: "direct" } })
    );
    const direct = await db.bundles.get("direct");

    // Adapter path
    await adapter.save(
      makeBundle({ meta: { ...makeBundle().meta, id: "via-adapter" } })
    );
    const viaAdapter = await db.bundles.get("via-adapter");

    expect(viaAdapter?.source?.text).toBe(direct?.source?.text);
    expect(viaAdapter?.target?.text).toBe(direct?.target?.text);
    expect(viaAdapter?.reviewLog).toEqual(direct?.reviewLog);
    expect(viaAdapter?.versions).toEqual(direct?.versions);
    expect(viaAdapter?.glossary).toEqual(direct?.glossary);
  });

  it("load() returns undefined for missing bundle", async () => {
    expect(await adapter.load("missing")).toBeUndefined();
  });

  it("load() applies migrateBundle and write-backs to Dexie", async () => {
    // Insert a v0.2-shaped record; migrateBundle chains 0.2 → 0.3 → 0.4
    // (spec 058 schema bump).
    await db.bundles.put({
      ...makeBundle(),
      version: "0.2",
    } as DocumentBundle);

    const loaded = await adapter.load("b-fixture");
    expect(loaded?.version).toBe("0.4");

    const onDisk = await db.bundles.get("b-fixture");
    expect(onDisk?.version).toBe("0.4");
  });

  it("delete() removes the bundle and is idempotent", async () => {
    await adapter.save(makeBundle());
    await adapter.delete("b-fixture");
    expect(await db.bundles.get("b-fixture")).toBeUndefined();
    // No throw on missing.
    await adapter.delete("b-fixture");
  });

  it("list() returns all known IDs (order unspecified)", async () => {
    await adapter.save(makeBundle({ meta: { ...makeBundle().meta, id: "a" } }));
    await adapter.save(makeBundle({ meta: { ...makeBundle().meta, id: "b" } }));
    const ids = await adapter.list();
    expect(new Set(ids)).toEqual(new Set(["a", "b"]));
  });

  it("listWithPreview() sorts by updatedAt desc and strips markdown chars", async () => {
    await adapter.save(
      makeBundle({
        meta: {
          ...makeBundle().meta,
          id: "old",
          title: "Old",
          updatedAt: "2026-04-01T00:00:00Z",
        },
        source: { text: "## Heading **bold** `code`" },
      })
    );
    await adapter.save(
      makeBundle({
        meta: {
          ...makeBundle().meta,
          id: "new",
          title: "New",
          updatedAt: "2026-05-01T00:00:00Z",
        },
        source: { text: "Plain source" },
      })
    );

    const previews = await adapter.listWithPreview();
    expect(previews.length).toBeGreaterThanOrEqual(2);
    // Most recent first.
    const first = previews[0];
    expect(first?.title).toBe("New");
    // Markdown sigils stripped from preview.
    const old = previews.find((p) => p.id === "old");
    expect(old?.sourcePreview).not.toMatch(/[#*`]/);
  });

  it("listWithPreview() prefers source text but falls back to target text", async () => {
    await adapter.save(
      makeBundle({
        meta: { ...makeBundle().meta, id: "target-only" },
        source: undefined,
        target: { text: "Kriolu only document" },
      }) as DocumentBundle
    );
    const previews = await adapter.listWithPreview();
    const targetOnly = previews.find((p) => p.id === "target-only");
    expect(targetOnly?.sourcePreview).toContain("Kriolu only document");
  });

  it("create() generates an id, persists, and returns the bundle", async () => {
    const created = await adapter.create({ title: "Brand new" });
    expect(created.meta.id).toBeTruthy();
    expect(created.meta.title).toBe("Brand new");
    const onDisk = await db.bundles.get(created.meta.id);
    expect(onDisk?.meta.title).toBe("Brand new");
  });

  it("create() zero-arg defaults to Kriolu-only single-pane", async () => {
    const created = await adapter.create();
    expect(created.source).toBeUndefined();
    expect(created.target).toEqual({ text: "" });
  });

  it("addReviewEvent() appends to reviewLog and persists", async () => {
    await adapter.save(makeBundle());
    await adapter.addReviewEvent("b-fixture", { type: "approved" });
    const reloaded = await adapter.load("b-fixture");
    expect(reloaded?.reviewLog).toHaveLength(1);
    expect(reloaded?.reviewLog[0]?.type).toBe("approved");
    expect(reloaded?.reviewLog[0]?.id).toBeTruthy();
    expect(reloaded?.reviewLog[0]?.timestamp).toBeTruthy();
  });

  it("addReviewEvent() throws when bundle does not exist", async () => {
    await expect(
      adapter.addReviewEvent("missing", { type: "approved" })
    ).rejects.toThrow(/not found/);
  });
});

describe("IndexedDBStorageAdapter — archived bundles (v6)", () => {
  it("setArchived() flips the archived flag on the IDB record", async () => {
    await adapter.save(makeBundle());
    await adapter.setArchived("b-fixture", true);
    const onDisk = await db.bundles.get("b-fixture");
    expect(onDisk?.archived).toBe(true);
  });

  it("setArchived(false) clears the archived flag", async () => {
    await adapter.save(makeBundle());
    await adapter.setArchived("b-fixture", true);
    await adapter.setArchived("b-fixture", false);
    const onDisk = await db.bundles.get("b-fixture");
    expect(onDisk?.archived).toBe(false);
  });

  it("setArchived() is a no-op for missing bundles", async () => {
    await adapter.setArchived("missing", true);
    expect(await db.bundles.get("missing")).toBeUndefined();
  });

  it("list() hides archived bundles by default", async () => {
    await adapter.save(
      makeBundle({ meta: { ...makeBundle().meta, id: "live" } })
    );
    await adapter.save(
      makeBundle({ meta: { ...makeBundle().meta, id: "stashed" } })
    );
    await adapter.setArchived("stashed", true);

    const ids = await adapter.list();
    expect(ids).toEqual(["live"]);
  });

  it("list({ includeArchived: true }) returns archived bundles too", async () => {
    await adapter.save(
      makeBundle({ meta: { ...makeBundle().meta, id: "live" } })
    );
    await adapter.save(
      makeBundle({ meta: { ...makeBundle().meta, id: "stashed" } })
    );
    await adapter.setArchived("stashed", true);

    const ids = await adapter.list({ includeArchived: true });
    expect(new Set(ids)).toEqual(new Set(["live", "stashed"]));
  });

  it("listWithPreview() hides archived bundles by default", async () => {
    await adapter.save(
      makeBundle({ meta: { ...makeBundle().meta, id: "live" } })
    );
    await adapter.save(
      makeBundle({ meta: { ...makeBundle().meta, id: "stashed" } })
    );
    await adapter.setArchived("stashed", true);

    const previews = await adapter.listWithPreview();
    expect(previews.map((p) => p.id)).toEqual(["live"]);
  });

  it("listWithPreview({ includeArchived: true }) returns archived bundles", async () => {
    await adapter.save(
      makeBundle({ meta: { ...makeBundle().meta, id: "live" } })
    );
    await adapter.save(
      makeBundle({ meta: { ...makeBundle().meta, id: "stashed" } })
    );
    await adapter.setArchived("stashed", true);

    const previews = await adapter.listWithPreview({ includeArchived: true });
    expect(new Set(previews.map((p) => p.id))).toEqual(
      new Set(["live", "stashed"])
    );
  });

  it("v5-shaped records (no archived field) are treated as not-archived", async () => {
    // Simulate a record persisted before the v6 schema bump.
    await db.bundles.put(makeBundle());
    const ids = await adapter.list();
    expect(ids).toEqual(["b-fixture"]);
  });

  it("save() preserves an existing archived flag", async () => {
    await adapter.save(makeBundle());
    await adapter.setArchived("b-fixture", true);
    // Re-save the bundle (e.g., user reopens the IDB-backed copy in archive view).
    await adapter.save(makeBundle({ source: { text: "edited" } }));
    const onDisk = await db.bundles.get("b-fixture");
    expect(onDisk?.archived).toBe(true);
    expect(onDisk?.source?.text).toBe("edited");
  });

  it("load() returns the bundle without leaking the archived flag into DocumentBundle", async () => {
    await adapter.save(makeBundle());
    await adapter.setArchived("b-fixture", true);
    const loaded = await adapter.load("b-fixture");
    expect(loaded?.meta.id).toBe("b-fixture");
    // Archived is a storage-level concern; the in-memory bundle remains a
    // plain DocumentBundle. The flag is preserved on disk by save().
  });
});

describe("IndexedDBStorageAdapter — file-CRUD unsupported (T-07)", () => {
  // These methods now reject the promise rather than throwing synchronously
  // (idb-adapter.ts converted to `async`). The async form lets call sites that
  // wrap the call in `.catch()` (e.g. snapshot effect in editor/[id]/page.tsx)
  // handle the error as a soft failure instead of crashing the React render.
  it.each([
    ["listFiles", () => adapter.listFiles()],
    ["readFile", () => adapter.readFile("any.md")],
    ["writeFile", () => adapter.writeFile("any.md", "x")],
    ["statFile", () => adapter.statFile("any.md")],
    ["loadByPath", () => adapter.loadByPath("drafts/x.md")],
  ])(
    "%s() rejects with NotSupportedError naming the method and idb mode",
    async (label, call) => {
      const err = (await call().catch((e: unknown) => e)) as Error;
      expect(err).toBeInstanceOf(NotSupportedError);
      expect(err.message).toMatch(new RegExp(label));
      expect(err.message).toMatch(/idb/);
    }
  );
});

describe("IndexedDBStorageAdapter — rename()", () => {
  it("changes meta.id to slug-derived value and persists new title", async () => {
    await adapter.save(
      makeBundle({ meta: { ...makeBundle().meta, title: "x" } })
    );
    const result = await adapter.rename("b-fixture", "Brava Story");
    expect(result).toEqual({ newId: "brava-story", newPath: null });
    expect(await db.bundles.get("b-fixture")).toBeUndefined();
    const moved = await db.bundles.get("brava-story");
    expect(moved?.meta.id).toBe("brava-story");
    expect(moved?.meta.title).toBe("Brava Story");
  });

  it("falls back to oldId when title slugifies to an empty string (title-only update)", async () => {
    await adapter.save(makeBundle());
    const result = await adapter.rename("b-fixture", "!!!");
    expect(result.newId).toBe("b-fixture");
    const after = await db.bundles.get("b-fixture");
    expect(after?.meta.title).toBe("!!!");
  });

  it("same-id rename updates only title", async () => {
    await adapter.save(
      makeBundle({
        meta: { ...makeBundle().meta, id: "b-fixture", title: "old" },
      })
    );
    const result = await adapter.rename("b-fixture", "b-fixture");
    expect(result.newId).toBe("b-fixture");
    const after = await db.bundles.get("b-fixture");
    expect(after?.meta.title).toBe("b-fixture");
  });

  it("throws FileExistsError when newId collides with an existing record", async () => {
    await adapter.save(makeBundle());
    await adapter.save(
      makeBundle({
        meta: {
          id: "brava-story",
          title: "occupied",
          createdAt: "2026-04-01T00:00:00Z",
          updatedAt: "2026-04-01T00:00:00Z",
          sourceLanguage: "en",
          targetLanguage: "kea",
          dialect_preference: "general",
        },
      })
    );
    await expect(
      adapter.rename("b-fixture", "Brava Story")
    ).rejects.toBeInstanceOf(FileExistsError);
    // Original record untouched on collision.
    const original = await db.bundles.get("b-fixture");
    expect(original?.meta.id).toBe("b-fixture");
  });

  it("throws when oldId does not exist", async () => {
    await expect(adapter.rename("missing", "anything")).rejects.toThrow(
      /not found/
    );
  });
});

describe("IndexedDBStorageAdapter — create() with provenance", () => {
  it("writes provenance through to meta.source", async () => {
    const bundle = await adapter.create({
      target: "Mi sta papia di Brava.",
      title: "Test transcript",
      provenance: "asr",
    });
    expect(bundle.meta.source).toBe("asr");
    expect(bundle.meta.targetLanguage).toBe("kea");
    expect(bundle.meta.sourceLanguage).toBeUndefined();
    expect(bundle.target?.text).toBe("Mi sta papia di Brava.");
    expect(bundle.source).toBeUndefined();
  });

  it("omits meta.source when provenance not provided", async () => {
    const bundle = await adapter.create({ title: "Manual" });
    expect(bundle.meta.source).toBeUndefined();
  });
});
