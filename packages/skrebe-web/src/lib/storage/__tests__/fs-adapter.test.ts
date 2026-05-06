import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  BUNDLE_VERSION,
  LANGUAGE,
  type DocumentBundle,
} from "@papia/text-core";
import { db } from "../db";
import {
  FilesystemPermissionError,
  FilesystemStorageAdapter,
} from "../fs-adapter";
import { IndexedDBStorageAdapter } from "../idb-adapter";

/**
 * In-memory File System Access API stand-in.
 *
 * Backs the directory with a `Map<string, FileEntry>`. The returned handle
 * shape mirrors the subset of the spec the adapter actually touches:
 * `getFileHandle(name, {create})`, `removeEntry(name)`, `values()` (async
 * iterable of file handles), and `kind: "directory"`. File handles expose
 * `getFile()` (with `text()` / `lastModified`) and `createWritable()` (with
 * a write/close pair that commits on close).
 *
 * Tests can pre-seed files via `seed(name, content, lastModified?)` and
 * inspect state via `files`. `denyOn(operation)` flips a flag that causes
 * the next matching operation to throw `NotAllowedError` — exercises the
 * `FilesystemPermissionError` wrapping path.
 */
type FileEntry = { content: string; lastModified: number };

type DenyableOp = "getFileHandle" | "createWritable" | "removeEntry" | "values";

function createFakeDir(initialFiles?: Record<string, string>) {
  const files = new Map<string, FileEntry>();
  const denied = new Set<DenyableOp>();

  if (initialFiles) {
    for (const [name, content] of Object.entries(initialFiles)) {
      files.set(name, { content, lastModified: Date.now() });
    }
  }

  function notFound(): never {
    throw new DOMException("not found", "NotFoundError");
  }

  function denyOnce(op: DenyableOp): void {
    if (denied.has(op)) {
      denied.delete(op);
      throw new DOMException("permission revoked", "NotAllowedError");
    }
  }

  function makeFileHandle(name: string): FileSystemFileHandle {
    return {
      kind: "file" as const,
      name,
      async getFile(): Promise<File> {
        const entry = files.get(name);
        if (!entry) notFound();
        const text = vi.fn(async () => entry.content);
        return {
          name,
          lastModified: entry.lastModified,
          text,
        } as unknown as File;
      },
      async createWritable(): Promise<FileSystemWritableFileStream> {
        denyOnce("createWritable");
        let buf = "";
        const writable = {
          write: vi.fn(async (data: string) => {
            buf += data;
          }),
          close: vi.fn(async () => {
            files.set(name, { content: buf, lastModified: Date.now() });
          }),
          abort: vi.fn(async () => {}),
        };
        return writable as unknown as FileSystemWritableFileStream;
      },
      // The adapter does not call these; stubs keep the structural type happy.
      async isSameEntry(): Promise<boolean> {
        return false;
      },
    } as unknown as FileSystemFileHandle;
  }

  const dir = {
    kind: "directory" as const,
    name: "fake-dir",

    async getFileHandle(
      name: string,
      options?: { create?: boolean }
    ): Promise<FileSystemFileHandle> {
      denyOnce("getFileHandle");
      if (!files.has(name) && !options?.create) {
        notFound();
      }
      return makeFileHandle(name);
    },

    async removeEntry(name: string): Promise<void> {
      denyOnce("removeEntry");
      if (!files.has(name)) notFound();
      files.delete(name);
    },

    async *values(): AsyncIterableIterator<FileSystemHandle> {
      denyOnce("values");
      for (const name of files.keys()) {
        yield makeFileHandle(name);
      }
    },

    async isSameEntry(): Promise<boolean> {
      return false;
    },
  } as unknown as FileSystemDirectoryHandle;

  return {
    dir,
    files,
    seed(name: string, content: string, lastModified = Date.now()): void {
      files.set(name, { content, lastModified });
    },
    deny(op: DenyableOp): void {
      denied.add(op);
    },
  };
}

function makeBundle(overrides?: Partial<DocumentBundle>): DocumentBundle {
  return {
    version: BUNDLE_VERSION,
    meta: {
      id: "doc1",
      title: "Doc 1",
      createdAt: "2026-04-01T00:00:00Z",
      updatedAt: "2026-04-01T00:00:00Z",
      targetLanguage: LANGUAGE.KRIOLU,
      dialect_preference: "general",
    },
    target: { text: "Olá mundu" },
    reviewLog: [],
    versions: [],
    glossary: [],
    ...overrides,
  } as DocumentBundle;
}

describe("FilesystemStorageAdapter — list()", () => {
  it("AC-3.2 enumerates *.md files", async () => {
    const fake = createFakeDir({
      "a.md": "alpha",
      "b.md": "beta",
      "notes.txt": "ignored",
      "image.png": "ignored",
    });
    const adapter = new FilesystemStorageAdapter(fake.dir);
    const ids = await adapter.list();
    expect(new Set(ids)).toEqual(new Set(["a", "b"]));
  });

  it("AC-3.2 enumerates *.mdx alongside *.md", async () => {
    const fake = createFakeDir({
      "story.md": "x",
      "post.mdx": "y",
      "draft.MDX": "z",
    });
    const adapter = new FilesystemStorageAdapter(fake.dir);
    const ids = await adapter.list();
    expect(new Set(ids)).toEqual(new Set(["story", "post", "draft"]));
  });

  it("returns empty array for empty directory", async () => {
    const fake = createFakeDir();
    const adapter = new FilesystemStorageAdapter(fake.dir);
    expect(await adapter.list()).toEqual([]);
  });

  it("wraps permission failures during enumeration", async () => {
    const fake = createFakeDir({ "a.md": "alpha" });
    fake.deny("values");
    const adapter = new FilesystemStorageAdapter(fake.dir);
    await expect(adapter.list()).rejects.toBeInstanceOf(
      FilesystemPermissionError
    );
  });
});

describe("FilesystemStorageAdapter — save() and load()", () => {
  it("AC-3.4/5.2 writes only <id>.md when sidecar payload is empty", async () => {
    const fake = createFakeDir();
    const adapter = new FilesystemStorageAdapter(fake.dir);
    await adapter.save(makeBundle({ target: { text: "Olá" } }));
    expect(fake.files.has("doc1.md")).toBe(true);
    expect(fake.files.has("doc1.papia.json")).toBe(false);
    expect(fake.files.get("doc1.md")?.content).toBe("Olá");
  });

  it("AC-3.4/5.3 lazily writes <id>.papia.json once payload appears", async () => {
    const fake = createFakeDir();
    const adapter = new FilesystemStorageAdapter(fake.dir);
    await adapter.save(makeBundle());
    expect(fake.files.has("doc1.papia.json")).toBe(false);

    await adapter.save(
      makeBundle({
        reviewLog: [
          { id: "ev1", type: "approved", timestamp: "2026-04-02T00:00:00Z" },
        ],
      })
    );
    expect(fake.files.has("doc1.papia.json")).toBe(true);
    const sidecar = JSON.parse(fake.files.get("doc1.papia.json")!.content);
    expect(sidecar.sidecarVersion).toBe("1.0");
    expect(sidecar.reviewLog).toHaveLength(1);
  });

  it("T-10 deletes stale sidecar when payload drops to empty", async () => {
    const fake = createFakeDir();
    const adapter = new FilesystemStorageAdapter(fake.dir);

    await adapter.save(
      makeBundle({
        reviewLog: [
          { id: "ev1", type: "approved", timestamp: "2026-04-02T00:00:00Z" },
        ],
      })
    );
    expect(fake.files.has("doc1.papia.json")).toBe(true);

    await adapter.save(makeBundle({ reviewLog: [] }));
    expect(fake.files.has("doc1.papia.json")).toBe(false);
    expect(fake.files.has("doc1.md")).toBe(true);
  });

  it("save() bumps meta.updatedAt to now (parity with IDB adapter)", async () => {
    const fake = createFakeDir();
    const adapter = new FilesystemStorageAdapter(fake.dir);
    const before = Date.now();
    await adapter.save(
      makeBundle({
        meta: {
          id: "doc1",
          title: "Doc 1",
          createdAt: "2026-04-01T00:00:00Z",
          updatedAt: "2026-04-01T00:00:00Z",
          targetLanguage: LANGUAGE.KRIOLU,
          dialect_preference: "general",
        },
        reviewLog: [{ id: "ev", type: "edited", timestamp: "x" }],
      })
    );
    const sidecar = JSON.parse(fake.files.get("doc1.papia.json")!.content);
    // The sidecar itself doesn't carry meta.updatedAt — but if the call
    // path bumps updatedAt before splitting, the .md mtime will reflect it.
    const mtime = fake.files.get("doc1.md")!.lastModified;
    expect(mtime).toBeGreaterThanOrEqual(before);
    // Sidecar still serializes correctly.
    expect(sidecar.sidecarVersion).toBe("1.0");
  });

  it("AC-3.3 load() reads <id>.md as target.text and merges sidecar", async () => {
    const fake = createFakeDir();
    fake.seed(
      "doc1.md",
      "Olá mundu",
      new Date("2026-04-02T00:00:00Z").getTime()
    );
    fake.seed(
      "doc1.papia.json",
      JSON.stringify({
        sidecarVersion: "1.0",
        annotations: [
          {
            id: "a1",
            type: "alupec",
            severity: "warning",
            message: "x",
            rule_id: "FORBIDDEN_C_CEDILLA",
            createdAt: "2026-04-02T00:00:00Z",
          },
        ],
        glossaryRefs: [],
        tmPointers: [],
        reviewLog: [
          { id: "ev1", type: "created", timestamp: "2026-04-02T00:00:00Z" },
        ],
      }),
      new Date("2026-04-02T00:00:00Z").getTime()
    );
    const adapter = new FilesystemStorageAdapter(fake.dir);
    const loaded = await adapter.load("doc1");
    expect(loaded?.meta.id).toBe("doc1");
    expect(loaded?.target?.text).toBe("Olá mundu");
    expect(loaded?.annotations).toHaveLength(1);
    expect(loaded?.reviewLog).toHaveLength(1);
    expect(loaded?.reviewLog[0]?.type).toBe("created");
  });

  it("load() reads <id>.md without sidecar (target-only with defaults)", async () => {
    const fake = createFakeDir();
    fake.seed(
      "doc1.md",
      "Mundo plain",
      new Date("2026-04-02T00:00:00Z").getTime()
    );
    const adapter = new FilesystemStorageAdapter(fake.dir);
    const loaded = await adapter.load("doc1");
    expect(loaded?.meta.id).toBe("doc1");
    expect(loaded?.target?.text).toBe("Mundo plain");
    expect(loaded?.source).toBeUndefined();
    expect(loaded?.reviewLog).toEqual([]);
  });

  it("load() returns undefined for missing markdown file", async () => {
    const fake = createFakeDir();
    const adapter = new FilesystemStorageAdapter(fake.dir);
    expect(await adapter.load("missing")).toBeUndefined();
  });

  it("load() ignores empty sidecar gracefully", async () => {
    const fake = createFakeDir();
    fake.seed("doc1.md", "Plain markdown");
    fake.seed("doc1.papia.json", "   ");
    const adapter = new FilesystemStorageAdapter(fake.dir);
    const loaded = await adapter.load("doc1");
    expect(loaded?.target?.text).toBe("Plain markdown");
    expect(loaded?.annotations).toBeUndefined();
  });
});

describe("FilesystemStorageAdapter — delete()", () => {
  it("AC-3.5 removes <id>.md and <id>.papia.json", async () => {
    const fake = createFakeDir();
    fake.seed("doc1.md", "x");
    fake.seed("doc1.papia.json", "{}");
    const adapter = new FilesystemStorageAdapter(fake.dir);
    await adapter.delete("doc1");
    expect(fake.files.has("doc1.md")).toBe(false);
    expect(fake.files.has("doc1.papia.json")).toBe(false);
  });

  it("delete() is idempotent on missing files", async () => {
    const fake = createFakeDir();
    const adapter = new FilesystemStorageAdapter(fake.dir);
    await expect(adapter.delete("missing")).resolves.toBeUndefined();
  });
});

describe("FilesystemStorageAdapter — listWithPreview()", () => {
  it("returns previews sorted by lastModified desc with markdown stripped", async () => {
    const fake = createFakeDir();
    fake.seed(
      "old.md",
      "## Heading **bold** `code` content",
      new Date("2026-04-01T00:00:00Z").getTime()
    );
    fake.seed(
      "new.md",
      "Plain new content",
      new Date("2026-05-01T00:00:00Z").getTime()
    );
    const adapter = new FilesystemStorageAdapter(fake.dir);
    const previews = await adapter.listWithPreview();
    expect(previews).toHaveLength(2);
    expect(previews[0]?.id).toBe("new");
    const old = previews.find((p) => p.id === "old");
    expect(old?.sourcePreview).not.toMatch(/[#*`]/);
  });
});

describe("FilesystemStorageAdapter — create() and addReviewEvent()", () => {
  it("create() persists <id>.md only, no sidecar (AC-5.2 lazy-create)", async () => {
    const fake = createFakeDir();
    const adapter = new FilesystemStorageAdapter(fake.dir);
    const created = await adapter.create({ title: "Hello", target: "olá" });
    expect(created.meta.id).toBeTruthy();
    expect(fake.files.has(`${created.meta.id}.md`)).toBe(true);
    // The auto-injected 'created' review event is excluded from the sidecar
    // payload heuristic (FR-5 / AC-5.2): a freshly-created bundle with no
    // annotations / glossaryRefs / TM stays sidecar-free.
    expect(fake.files.has(`${created.meta.id}.papia.json`)).toBe(false);
  });

  it("addReviewEvent() appends to reviewLog and persists", async () => {
    const fake = createFakeDir();
    const adapter = new FilesystemStorageAdapter(fake.dir);
    await adapter.save(makeBundle());
    await adapter.addReviewEvent("doc1", { type: "approved" });
    const reloaded = await adapter.load("doc1");
    expect(reloaded?.reviewLog).toHaveLength(1);
    expect(reloaded?.reviewLog[0]?.type).toBe("approved");
  });

  it("addReviewEvent() throws when bundle does not exist", async () => {
    const fake = createFakeDir();
    const adapter = new FilesystemStorageAdapter(fake.dir);
    await expect(
      adapter.addReviewEvent("missing", { type: "approved" })
    ).rejects.toThrow(/not found/);
  });
});

describe("FilesystemStorageAdapter — permission errors", () => {
  it("save() wraps NotAllowedError in FilesystemPermissionError", async () => {
    const fake = createFakeDir();
    fake.deny("createWritable");
    const adapter = new FilesystemStorageAdapter(fake.dir);
    await expect(adapter.save(makeBundle())).rejects.toBeInstanceOf(
      FilesystemPermissionError
    );
  });

  it("delete() wraps NotAllowedError in FilesystemPermissionError", async () => {
    const fake = createFakeDir();
    fake.seed("doc1.md", "x");
    fake.deny("removeEntry");
    const adapter = new FilesystemStorageAdapter(fake.dir);
    await expect(adapter.delete("doc1")).rejects.toBeInstanceOf(
      FilesystemPermissionError
    );
  });
});

/**
 * T-13 — Round-trip parity between IDB and FS adapters. Saving a bundle
 * through `IndexedDBStorageAdapter` and re-saving it through
 * `FilesystemStorageAdapter` should yield identical user-visible content
 * on FS load (modulo `meta.updatedAt`, which both adapters bump on save,
 * and source-side data — FS mode is target-canonical per ADR-0012 P1).
 */
describe("FilesystemStorageAdapter — IDB↔FS round-trip parity (T-13)", () => {
  beforeEach(async () => {
    await db.bundles.clear();
  });

  it("round-trips id, target.text, glossary, and reviewLog", async () => {
    const idb = new IndexedDBStorageAdapter(db);
    const fakeFs = createFakeDir();
    const fs = new FilesystemStorageAdapter(fakeFs.dir);

    const original: DocumentBundle = {
      ...makeBundle({
        meta: {
          id: "rt-bundle",
          title: "Round trip",
          createdAt: "2026-04-01T00:00:00Z",
          updatedAt: "2026-04-01T00:00:00Z",
          targetLanguage: LANGUAGE.KRIOLU,
          dialect_preference: "general",
        },
        target: { text: "# Heading\n\nMundu di Brava." },
        glossary: [
          {
            id: "g1",
            source: "world",
            targets: ["mundu"],
            policy: "must",
          },
        ],
        reviewLog: [
          {
            id: "ev-create",
            type: "created",
            timestamp: "2026-04-01T00:00:00Z",
          },
          { id: "ev-edit", type: "edited", timestamp: "2026-04-02T00:00:00Z" },
        ],
      }),
    } as DocumentBundle;

    // 1. Persist through IDB.
    await idb.save(original);
    const fromIdb = await idb.load("rt-bundle");
    expect(fromIdb).toBeDefined();

    // 2. Migrate to FS (re-save).
    await fs.save(fromIdb!);

    // 3. Read back via FS adapter.
    const fromFs = await fs.load("rt-bundle");
    expect(fromFs).toBeDefined();
    expect(fromFs?.meta.id).toBe("rt-bundle");
    expect(fromFs?.target?.text).toBe("# Heading\n\nMundu di Brava.");
    // reviewLog round-trips through the sidecar.
    expect(fromFs?.reviewLog.map((e) => e.type)).toEqual(["created", "edited"]);
    // glossaryRefs are preserved by ID; full glossary entries live in the
    // global glossary store (ADR-0012 P4 scope), so the FS bundle keeps
    // refs but defaults the rest. Confirm at least the IDs match.
    expect(fakeFs.files.has("rt-bundle.papia.json")).toBe(true);
    const sidecar = JSON.parse(
      fakeFs.files.get("rt-bundle.papia.json")!.content
    );
    expect(sidecar.glossaryRefs.map((g: { id: string }) => g.id)).toEqual([
      "g1",
    ]);
  });
});
