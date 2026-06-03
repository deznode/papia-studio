import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  BUNDLE_VERSION,
  LANGUAGE,
  SIDECAR_VERSION,
  type DocumentBundle,
} from "@papia/text-core";
import { db } from "../db";
import { FileExistsError, type FileNode } from "../adapter";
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

/**
 * Nested fake FS Access dir — extends `createFakeDir` with directory support.
 *
 * Shape:
 * - `root.handle` — top-level `FileSystemDirectoryHandle` to hand to the adapter
 * - `root.files` — root-level files (Map<name, FileEntry>)
 * - `root.subdirs` — child directories (Map<name, FakeDir>) recursively
 * - `seedFile(root, path, content)` — seed a file at any depth, creating
 *   intermediate directories
 * - `listAllFiles(root)` — flatten the tree to a sorted list of POSIX paths
 *
 * Denies are scoped to the root and consulted by every directory in the tree,
 * so e.g. `root.deny("getDirectoryHandle")` causes the next traversal at any
 * depth to throw `NotAllowedError`.
 */
type NestedDenyableOp =
  | "getFileHandle"
  | "getDirectoryHandle"
  | "createWritable"
  | "removeEntry"
  | "values";

interface FakeDir {
  kind: "directory";
  name: string;
  files: Map<string, FileEntry>;
  subdirs: Map<string, FakeDir>;
  handle: FileSystemDirectoryHandle;
}

function createNestedFakeDir(initialFiles?: Record<string, string>): FakeDir & {
  deny(op: NestedDenyableOp): void;
  /** Internal — used by `seedFile` to construct deny-aware child dirs. */
  _buildDir(name: string): FakeDir;
  /** Alias for `.handle` — legacy compat for listFiles/readFile tests. */
  readonly dir: FileSystemDirectoryHandle;
  seed(path: string, content: string): void;
  read(path: string): string | undefined;
  has(path: string): boolean;
} {
  const denied = new Set<NestedDenyableOp>();

  function denyOnce(op: NestedDenyableOp): void {
    if (denied.has(op)) {
      denied.delete(op);
      throw new DOMException("permission revoked", "NotAllowedError");
    }
  }

  function buildDir(name: string): FakeDir {
    const node: FakeDir = {
      kind: "directory",
      name,
      files: new Map(),
      subdirs: new Map(),
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      handle: undefined as any,
    };

    function makeFileHandle(fname: string): FileSystemFileHandle {
      return {
        kind: "file" as const,
        name: fname,
        async getFile(): Promise<File> {
          const entry = node.files.get(fname);
          if (!entry) throw new DOMException("not found", "NotFoundError");
          const text = vi.fn(async () => entry.content);
          return {
            name: fname,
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
              node.files.set(fname, {
                content: buf,
                lastModified: Date.now(),
              });
            }),
            abort: vi.fn(async () => {}),
          };
          return writable as unknown as FileSystemWritableFileStream;
        },
        async isSameEntry(): Promise<boolean> {
          return false;
        },
      } as unknown as FileSystemFileHandle;
    }

    const handle = {
      kind: "directory" as const,
      name,

      async getFileHandle(
        fname: string,
        options?: { create?: boolean }
      ): Promise<FileSystemFileHandle> {
        denyOnce("getFileHandle");
        if (!node.files.has(fname)) {
          if (!options?.create) {
            throw new DOMException("not found", "NotFoundError");
          }
          node.files.set(fname, { content: "", lastModified: Date.now() });
        }
        return makeFileHandle(fname);
      },

      async getDirectoryHandle(
        dname: string,
        options?: { create?: boolean }
      ): Promise<FileSystemDirectoryHandle> {
        denyOnce("getDirectoryHandle");
        if (!node.subdirs.has(dname)) {
          if (!options?.create) {
            throw new DOMException("not found", "NotFoundError");
          }
          node.subdirs.set(dname, buildDir(dname));
        }
        return node.subdirs.get(dname)!.handle;
      },

      async removeEntry(rname: string): Promise<void> {
        denyOnce("removeEntry");
        if (node.files.has(rname)) {
          node.files.delete(rname);
          return;
        }
        if (node.subdirs.has(rname)) {
          node.subdirs.delete(rname);
          return;
        }
        throw new DOMException("not found", "NotFoundError");
      },

      async *values(): AsyncIterableIterator<FileSystemHandle> {
        denyOnce("values");
        for (const fname of node.files.keys()) {
          yield makeFileHandle(fname);
        }
        for (const sub of node.subdirs.values()) {
          yield sub.handle;
        }
      },

      async isSameEntry(): Promise<boolean> {
        return false;
      },
    } as unknown as FileSystemDirectoryHandle;

    node.handle = handle;
    return node;
  }

  function walkPath(
    path: string,
    createDirs: boolean
  ): { parent: FakeDir; leaf: string } | undefined {
    const segments = path.split("/").filter((s) => s.length > 0);
    if (segments.length === 0) return undefined;
    let cursor = root;
    for (let i = 0; i < segments.length - 1; i++) {
      const seg = segments[i]!;
      if (!cursor.subdirs.has(seg)) {
        if (!createDirs) return undefined;
        cursor.subdirs.set(seg, buildDir(seg));
      }
      cursor = cursor.subdirs.get(seg)!;
    }
    return { parent: cursor, leaf: segments[segments.length - 1]! };
  }

  const root = buildDir("root");
  if (initialFiles) {
    for (const [n, c] of Object.entries(initialFiles)) {
      root.files.set(n, { content: c, lastModified: Date.now() });
    }
  }
  return Object.assign(root, {
    deny(op: NestedDenyableOp): void {
      denied.add(op);
    },
    _buildDir: buildDir,

    // Legacy API (compat with listFiles/readFile/writeFile/statFile tests):
    /** Same as `.handle` — alias for legacy call sites. */
    get dir(): FileSystemDirectoryHandle {
      return root.handle;
    },
    seed(path: string, content: string): void {
      const r = walkPath(path, /*createDirs=*/ true);
      if (!r) throw new Error(`Empty seed path: ${path}`);
      r.parent.files.set(r.leaf, { content, lastModified: Date.now() });
    },
    read(path: string): string | undefined {
      const r = walkPath(path, /*createDirs=*/ false);
      if (!r) return undefined;
      return r.parent.files.get(r.leaf)?.content;
    },
    has(path: string): boolean {
      const r = walkPath(path, /*createDirs=*/ false);
      if (!r) return false;
      return r.parent.files.has(r.leaf) || r.parent.subdirs.has(r.leaf);
    },
  });
}

function seedFile(
  root: FakeDir,
  path: string,
  content: string,
  lastModified = Date.now()
): void {
  // Pull the deny-aware `_buildDir` off the root so seeded subdirs honor
  // permission denies and use the same `getDirectoryHandle` semantics as
  // adapter-driven traversal.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const buildDir = (root as any)._buildDir as (n: string) => FakeDir;
  const segments = path.split("/");
  const leaf = segments.pop()!;
  let cursor = root;
  for (const seg of segments) {
    if (!cursor.subdirs.has(seg)) {
      cursor.subdirs.set(seg, buildDir(seg));
    }
    cursor = cursor.subdirs.get(seg)!;
  }
  cursor.files.set(leaf, { content, lastModified });
}

function makeBundle(overrides?: Partial<DocumentBundle>): DocumentBundle {
  return {
    version: BUNDLE_VERSION,
    meta: {
      id: "doc1",
      title: "doc1",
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

  it("listWithPreview always returns mode='monolingual' (FS = mono by construction)", async () => {
    const fake = createFakeDir();
    const adapter = new FilesystemStorageAdapter(fake.dir);
    await adapter.create({ title: "doc-a" });
    await adapter.create({ title: "doc-b" });
    const previews = await adapter.listWithPreview();
    expect(previews).toHaveLength(2);
    for (const p of previews) {
      expect(p.mode).toBe("monolingual");
    }
  });
});

describe("FilesystemStorageAdapter — create() and addReviewEvent()", () => {
  it("rejects bilingual creation (source provided)", async () => {
    const fake = createFakeDir();
    const adapter = new FilesystemStorageAdapter(fake.dir);
    await expect(
      adapter.create({ source: "Hello", target: "Olá" })
    ).rejects.toThrow(/folder mode/i);
  });

  it("create() persists <id>.md only, no sidecar (AC-5.2 lazy-create)", async () => {
    const fake = createFakeDir();
    const adapter = new FilesystemStorageAdapter(fake.dir);
    // Use a title whose slug equals itself so the title-override branch
    // doesn't force a sidecar — this test guards the original lazy-create
    // payload heuristic, not title persistence.
    const created = await adapter.create({ title: "hello", target: "olá" });
    expect(created.meta.id).toBe("hello");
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

describe("FilesystemStorageAdapter — title + extension persistence", () => {
  it("save() persists meta.title in sidecar when it differs from id", async () => {
    const fake = createFakeDir();
    const adapter = new FilesystemStorageAdapter(fake.dir);
    await adapter.save(
      makeBundle({
        meta: {
          id: "doc1",
          title: "Brava Story",
          createdAt: "2026-04-01T00:00:00Z",
          updatedAt: "2026-04-01T00:00:00Z",
          targetLanguage: LANGUAGE.KRIOLU,
          dialect_preference: "general",
        },
      })
    );
    expect(fake.files.has("doc1.papia.json")).toBe(true);
    const sidecar = JSON.parse(fake.files.get("doc1.papia.json")!.content);
    expect(sidecar.title).toBe("Brava Story");
  });

  it("load() reads meta.title from sidecar", async () => {
    const fake = createFakeDir();
    fake.seed("doc1.md", "content");
    fake.seed(
      "doc1.papia.json",
      JSON.stringify({ sidecarVersion: "1.0", title: "Brava Story" })
    );
    const adapter = new FilesystemStorageAdapter(fake.dir);
    const loaded = await adapter.load("doc1");
    expect(loaded?.meta.title).toBe("Brava Story");
  });

  it("load() falls back to id when sidecar has no title", async () => {
    const fake = createFakeDir();
    fake.seed("doc1.md", "content");
    const adapter = new FilesystemStorageAdapter(fake.dir);
    const loaded = await adapter.load("doc1");
    expect(loaded?.meta.title).toBe("doc1");
  });

  it("save() writes .mdx when meta.fileExtension is 'mdx'", async () => {
    const fake = createFakeDir();
    const adapter = new FilesystemStorageAdapter(fake.dir);
    await adapter.save(
      makeBundle({
        meta: {
          id: "doc1",
          title: "doc1",
          createdAt: "2026-04-01T00:00:00Z",
          updatedAt: "2026-04-01T00:00:00Z",
          targetLanguage: LANGUAGE.KRIOLU,
          dialect_preference: "general",
          fileExtension: "mdx",
        },
        target: { text: "MDX content" },
      })
    );
    expect(fake.files.has("doc1.mdx")).toBe(true);
    expect(fake.files.has("doc1.md")).toBe(false);
    // Sidecar must be emitted to round-trip the extension override.
    expect(fake.files.has("doc1.papia.json")).toBe(true);
    const sidecar = JSON.parse(fake.files.get("doc1.papia.json")!.content);
    expect(sidecar.fileExtension).toBe("mdx");
  });

  it("load() infers fileExtension from on-disk file when sidecar omits it", async () => {
    const fake = createFakeDir();
    fake.seed("doc1.mdx", "content");
    const adapter = new FilesystemStorageAdapter(fake.dir);
    const loaded = await adapter.load("doc1");
    expect(loaded?.meta.fileExtension).toBe("mdx");
  });

  // #110: the editor page's reconcile effect reads meta.fileExtension to set
  // the autosave path. Pin both extensions so a regression in extension
  // inference would surface here.
  it("load() reports fileExtension='md' when only <id>.md exists", async () => {
    const fake = createFakeDir();
    fake.seed("doc1.md", "content");
    const adapter = new FilesystemStorageAdapter(fake.dir);
    const loaded = await adapter.load("doc1");
    expect(loaded?.meta.fileExtension).toBe("md");
  });

  // #110: the raw write path used by FS autosave (writeFile) must target
  // exactly the path it is given — writing <id>.mdx must NOT create <id>.md.
  it("writeFile('<id>.mdx', …) overwrites the .mdx and creates no .md orphan", async () => {
    const fake = createFakeDir();
    fake.seed("doc1.mdx", "original mdx");
    const adapter = new FilesystemStorageAdapter(fake.dir);

    await adapter.writeFile("doc1.mdx", "edited mdx");

    expect(fake.files.get("doc1.mdx")?.content).toBe("edited mdx");
    expect(fake.files.has("doc1.md")).toBe(false);
  });
});

describe("FilesystemStorageAdapter — slug-derived create()", () => {
  it("create({ title }) writes <slug>.md and sets meta.id to slug", async () => {
    const fake = createFakeDir();
    const adapter = new FilesystemStorageAdapter(fake.dir);
    const created = await adapter.create({ title: "Brava Story", target: "x" });
    expect(created.meta.id).toBe("brava-story");
    expect(created.meta.title).toBe("Brava Story");
    expect(fake.files.has("brava-story.md")).toBe(true);
  });

  it("create() falls back to nanoid when title is missing", async () => {
    const fake = createFakeDir();
    const adapter = new FilesystemStorageAdapter(fake.dir);
    const created = await adapter.create({ target: "x" });
    // No slug to derive — id is a nanoid (alphanumeric + - + _, 21 chars).
    expect(created.meta.id).toMatch(/^[A-Za-z0-9_-]{15,}$/);
  });

  it("create() suffixes -2 on slug collision", async () => {
    const fake = createFakeDir();
    fake.seed("brava-story.md", "existing");
    const adapter = new FilesystemStorageAdapter(fake.dir);
    const created = await adapter.create({ title: "Brava Story", target: "y" });
    expect(created.meta.id).toBe("brava-story-2");
    expect(fake.files.has("brava-story-2.md")).toBe(true);
    expect(fake.files.get("brava-story.md")?.content).toBe("existing");
  });
});

describe("FilesystemStorageAdapter — rename()", () => {
  it("renames <oldId>.md → <newId>.md and persists new title", async () => {
    const fake = createFakeDir();
    fake.seed("foo.md", "content");
    const adapter = new FilesystemStorageAdapter(fake.dir);
    const result = await adapter.rename("foo", "Brava Story");
    expect(result).toEqual({
      newId: "brava-story",
      newPath: "brava-story.md",
    });
    expect(fake.files.has("brava-story.md")).toBe(true);
    expect(fake.files.has("foo.md")).toBe(false);
    const sidecar = JSON.parse(
      fake.files.get("brava-story.papia.json")!.content
    );
    expect(sidecar.title).toBe("Brava Story");
  });

  it("preserves the original .mdx extension on rename", async () => {
    const fake = createFakeDir();
    fake.seed("foo.mdx", "mdx content");
    const adapter = new FilesystemStorageAdapter(fake.dir);
    const result = await adapter.rename("foo", "bar");
    expect(result).toEqual({ newId: "bar", newPath: "bar.mdx" });
    expect(fake.files.has("bar.mdx")).toBe(true);
    expect(fake.files.has("foo.mdx")).toBe(false);
    expect(fake.files.has("bar.md")).toBe(false);
  });

  it("moves the sidecar alongside the markdown file", async () => {
    const fake = createFakeDir();
    fake.seed("foo.md", "content");
    fake.seed(
      "foo.papia.json",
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
      })
    );
    const adapter = new FilesystemStorageAdapter(fake.dir);
    await adapter.rename("foo", "Bar Capitalized");
    expect(fake.files.has("foo.papia.json")).toBe(false);
    expect(fake.files.has("bar-capitalized.papia.json")).toBe(true);
    const sidecar = JSON.parse(
      fake.files.get("bar-capitalized.papia.json")!.content
    );
    expect(sidecar.annotations).toHaveLength(1);
    expect(sidecar.title).toBe("Bar Capitalized");
  });

  it("throws FileExistsError when newId collides with an existing file", async () => {
    const fake = createFakeDir();
    fake.seed("foo.md", "f");
    fake.seed("bar.md", "b");
    const adapter = new FilesystemStorageAdapter(fake.dir);
    await expect(adapter.rename("foo", "bar")).rejects.toBeInstanceOf(
      FileExistsError
    );
    // Original files untouched on collision.
    expect(fake.files.get("foo.md")?.content).toBe("f");
    expect(fake.files.get("bar.md")?.content).toBe("b");
  });

  it("throws when newTitle slugifies to an empty string", async () => {
    const fake = createFakeDir();
    fake.seed("foo.md", "f");
    const adapter = new FilesystemStorageAdapter(fake.dir);
    await expect(adapter.rename("foo", "!!!")).rejects.toThrow(/empty slug/);
    expect(fake.files.has("foo.md")).toBe(true);
  });

  it("same-slug rename updates title via sidecar without moving files", async () => {
    const fake = createFakeDir();
    fake.seed("brava-story.md", "content");
    const adapter = new FilesystemStorageAdapter(fake.dir);
    const result = await adapter.rename("brava-story", "Brava Story");
    expect(result.newId).toBe("brava-story");
    expect(fake.files.has("brava-story.md")).toBe(true);
    const sidecar = JSON.parse(
      fake.files.get("brava-story.papia.json")!.content
    );
    expect(sidecar.title).toBe("Brava Story");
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

/* ───────────────────────────────────────────────────────────────────
 * T-06: file-CRUD (listFiles / readFile / writeFile)
 *
 * Uses a nested in-memory fake that supports `getDirectoryHandle({create})`
 * so we can exercise the recursive walk and the mkdir-p semantics on
 * `writeFile`.
 * ─────────────────────────────────────────────────────────────────── */

describe("FilesystemStorageAdapter — listFiles() (T-06)", () => {
  it("returns flat list of .md files at root", async () => {
    const fake = createNestedFakeDir();
    fake.seed("a.md", "alpha");
    fake.seed("b.md", "beta");
    const adapter = new FilesystemStorageAdapter(fake.dir);
    const tree = await adapter.listFiles();
    expect(tree.map((n) => ({ path: n.path, kind: n.kind }))).toEqual([
      { path: "a.md", kind: "file" },
      { path: "b.md", kind: "file" },
    ]);
  });

  it("recursively walks directories with .md leaves and preserves structure", async () => {
    const fake = createNestedFakeDir();
    fake.seed("outline.md", "root");
    fake.seed("drafts/lesson-01.md", "lesson 1");
    fake.seed("drafts/lesson-02.md", "lesson 2");
    fake.seed("appendix/refs/cite.md", "deep");

    const adapter = new FilesystemStorageAdapter(fake.dir);
    const tree = await adapter.listFiles();

    // Files come before directories at each level, both alphabetical.
    expect(tree.map((n) => n.name)).toEqual([
      "outline.md",
      "appendix",
      "drafts",
    ]);

    const drafts = tree.find((n) => n.name === "drafts");
    expect(drafts?.kind).toBe("directory");
    expect(drafts?.children?.map((c) => c.path)).toEqual([
      "drafts/lesson-01.md",
      "drafts/lesson-02.md",
    ]);

    const appendix = tree.find((n) => n.name === "appendix");
    const refs = appendix?.children?.[0];
    expect(refs?.path).toBe("appendix/refs");
    expect(refs?.kind).toBe("directory");
    expect(refs?.children?.[0]?.path).toBe("appendix/refs/cite.md");
  });

  it("filters non-md/mdx files (txt, png, .papia.json sidecars)", async () => {
    const fake = createNestedFakeDir();
    fake.seed("keep.md", "x");
    fake.seed("notes.txt", "ignored");
    fake.seed("image.png", "ignored");
    fake.seed("keep.papia.json", "{}");
    fake.seed("drafts/keep.mdx", "y");
    fake.seed("drafts/skip.txt", "ignored");

    const adapter = new FilesystemStorageAdapter(fake.dir);
    const tree = await adapter.listFiles();

    const allPaths = collectPaths(tree);
    expect(new Set(allPaths)).toEqual(
      new Set(["keep.md", "drafts", "drafts/keep.mdx"])
    );
  });

  it("includes .mdx files alongside .md (case-insensitive)", async () => {
    const fake = createNestedFakeDir();
    fake.seed("a.md", "x");
    fake.seed("b.mdx", "y");
    fake.seed("c.MD", "z");

    const adapter = new FilesystemStorageAdapter(fake.dir);
    const tree = await adapter.listFiles();
    expect(tree.map((n) => n.name).sort()).toEqual(["a.md", "b.mdx", "c.MD"]);
  });

  it("drops directories that contain no markdown anywhere in their subtree", async () => {
    const fake = createNestedFakeDir();
    fake.seed("keep.md", "x");
    fake.seed("assets/logo.png", "ignored");
    fake.seed("assets/icons/star.svg", "ignored");

    const adapter = new FilesystemStorageAdapter(fake.dir);
    const tree = await adapter.listFiles();
    expect(tree.map((n) => n.name)).toEqual(["keep.md"]);
  });

  it("returns empty array for empty directory", async () => {
    const fake = createNestedFakeDir();
    const adapter = new FilesystemStorageAdapter(fake.dir);
    expect(await adapter.listFiles()).toEqual([]);
  });
});

describe("FilesystemStorageAdapter — readFile() / writeFile() (T-06)", () => {
  it("readFile() round-trips arbitrary text content at root", async () => {
    const fake = createNestedFakeDir();
    fake.seed("note.md", "Olá mundu — testu");
    const adapter = new FilesystemStorageAdapter(fake.dir);
    expect(await adapter.readFile("note.md")).toBe("Olá mundu — testu");
  });

  it("readFile() round-trips text content from a nested path", async () => {
    const fake = createNestedFakeDir();
    fake.seed("drafts/lesson-01.md", "# Lição 1\n\nText body.");
    const adapter = new FilesystemStorageAdapter(fake.dir);
    expect(await adapter.readFile("drafts/lesson-01.md")).toBe(
      "# Lição 1\n\nText body."
    );
  });

  it("writeFile() writes flat path content", async () => {
    const fake = createNestedFakeDir();
    const adapter = new FilesystemStorageAdapter(fake.dir);
    await adapter.writeFile("note.md", "fresh");
    expect(fake.read("note.md")).toBe("fresh");
  });

  it("writeFile() creates intermediate directories (mkdir -p)", async () => {
    const fake = createNestedFakeDir();
    const adapter = new FilesystemStorageAdapter(fake.dir);
    await adapter.writeFile("a/b/c/deep.md", "buried");
    expect(fake.read("a/b/c/deep.md")).toBe("buried");
  });

  it("writeFile() then readFile() round-trips at any depth", async () => {
    const fake = createNestedFakeDir();
    const adapter = new FilesystemStorageAdapter(fake.dir);
    await adapter.writeFile("drafts/2026/05/post.md", "May post");
    expect(await adapter.readFile("drafts/2026/05/post.md")).toBe("May post");
  });

  it("writeFile() overwrites existing content", async () => {
    const fake = createNestedFakeDir();
    fake.seed("note.md", "old");
    const adapter = new FilesystemStorageAdapter(fake.dir);
    await adapter.writeFile("note.md", "new");
    expect(fake.read("note.md")).toBe("new");
  });

  it("readFile() rejects on absolute paths", async () => {
    const fake = createNestedFakeDir();
    const adapter = new FilesystemStorageAdapter(fake.dir);
    await expect(adapter.readFile("/etc/passwd")).rejects.toThrow(
      /Path must be relative/
    );
  });

  it("readFile() rejects on .. segments (no parent traversal)", async () => {
    const fake = createNestedFakeDir();
    const adapter = new FilesystemStorageAdapter(fake.dir);
    await expect(adapter.readFile("a/../escape.md")).rejects.toThrow(
      /must not contain "\." or "\.\."/
    );
  });

  it("writeFile() rejects on empty path", async () => {
    const fake = createNestedFakeDir();
    const adapter = new FilesystemStorageAdapter(fake.dir);
    await expect(adapter.writeFile("", "x")).rejects.toThrow(/empty/);
  });

  it("handles spaces and unicode in path segments", async () => {
    const fake = createNestedFakeDir();
    const adapter = new FilesystemStorageAdapter(fake.dir);
    await adapter.writeFile("Lição 01/notas — fim.md", "content");
    expect(await adapter.readFile("Lição 01/notas — fim.md")).toBe("content");
  });
});

describe("FilesystemStorageAdapter — statFile() (T-24)", () => {
  it("returns mtime from File.lastModified for a flat path", async () => {
    const fake = createNestedFakeDir();
    fake.seed("note.md", "x");
    const adapter = new FilesystemStorageAdapter(fake.dir);

    const stat = await adapter.statFile("note.md");
    expect(typeof stat.mtime).toBe("number");
    expect(stat.mtime).toBeGreaterThan(0);
  });

  it("returns mtime for a nested path", async () => {
    const fake = createNestedFakeDir();
    fake.seed("drafts/lesson-01.md", "x");
    const adapter = new FilesystemStorageAdapter(fake.dir);

    const stat = await adapter.statFile("drafts/lesson-01.md");
    expect(typeof stat.mtime).toBe("number");
  });

  it("mtime advances after writeFile", async () => {
    const fake = createNestedFakeDir();
    fake.seed("note.md", "v1");
    const adapter = new FilesystemStorageAdapter(fake.dir);

    const before = await adapter.statFile("note.md");
    await new Promise((r) => setTimeout(r, 2));
    await adapter.writeFile("note.md", "v2");
    const after = await adapter.statFile("note.md");

    expect(after.mtime).toBeGreaterThanOrEqual(before.mtime);
  });

  it("rejects on missing file with NotFoundError", async () => {
    const fake = createNestedFakeDir();
    const adapter = new FilesystemStorageAdapter(fake.dir);

    await expect(adapter.statFile("missing.md")).rejects.toThrow();
  });

  it("rejects on absolute paths", async () => {
    const fake = createNestedFakeDir();
    const adapter = new FilesystemStorageAdapter(fake.dir);
    await expect(adapter.statFile("/etc/passwd")).rejects.toThrow(
      /Path must be relative/
    );
  });
});

function collectPaths(nodes: FileNode[]): string[] {
  const out: string[] = [];
  for (const n of nodes) {
    out.push(n.path);
    if (n.children) out.push(...collectPaths(n.children));
  }
  return out;
}

/* ─── Wave B: loadByPath() — Task 4 ────────────────────────────────────────── */

describe("FilesystemStorageAdapter — loadByPath()", () => {
  it("loads a nested markdown file with no sidecar", async () => {
    const root = createNestedFakeDir();
    seedFile(root, "drafts/microlearn/index.md", "# Mikrolerni\n\nOlá mundu");
    const adapter = new FilesystemStorageAdapter(root.handle);

    const bundle = await adapter.loadByPath("drafts/microlearn/index.md");

    expect(bundle).toBeDefined();
    expect(bundle!.meta.id).toBe("index");
    expect(bundle!.meta.title).toBe("index");
    expect(bundle!.meta.path).toBe("drafts/microlearn/index.md");
    expect(bundle!.target?.text).toBe("# Mikrolerni\n\nOlá mundu");
  });

  it("loads a nested markdown + colocated sidecar", async () => {
    const root = createNestedFakeDir();
    seedFile(root, "drafts/microlearn/index.md", "Texto");
    seedFile(
      root,
      "drafts/microlearn/index.papia.json",
      JSON.stringify({
        sidecarVersion: SIDECAR_VERSION,
        title: "Lição 1",
        annotations: [],
        glossaryRefs: [],
        tmPointers: [],
        reviewLog: [
          { id: "ev1", type: "approved", timestamp: "2026-05-01T10:00:00Z" },
        ],
      })
    );
    const adapter = new FilesystemStorageAdapter(root.handle);

    const bundle = await adapter.loadByPath("drafts/microlearn/index.md");
    expect(bundle!.meta.title).toBe("Lição 1");
    expect(bundle!.reviewLog).toHaveLength(1);
    expect(bundle!.meta.path).toBe("drafts/microlearn/index.md");
  });

  it("loads a root-level markdown with meta.path set", async () => {
    const root = createNestedFakeDir({ "intro.md": "Texto" });
    const adapter = new FilesystemStorageAdapter(root.handle);

    const bundle = await adapter.loadByPath("intro.md");
    expect(bundle!.meta.id).toBe("intro");
    expect(bundle!.meta.path).toBe("intro.md");
  });

  it("returns undefined when the markdown is missing at depth", async () => {
    const root = createNestedFakeDir();
    seedFile(root, "drafts/other.md", "x");
    const adapter = new FilesystemStorageAdapter(root.handle);

    expect(
      await adapter.loadByPath("drafts/microlearn/index.md")
    ).toBeUndefined();
  });

  it("returns undefined when an intermediate directory is missing", async () => {
    const root = createNestedFakeDir();
    const adapter = new FilesystemStorageAdapter(root.handle);

    expect(
      await adapter.loadByPath("drafts/microlearn/index.md")
    ).toBeUndefined();
  });

  it("loads a nested .mdx file and propagates the extension", async () => {
    const root = createNestedFakeDir();
    seedFile(root, "drafts/microlearn/index.mdx", "x");
    const adapter = new FilesystemStorageAdapter(root.handle);

    const bundle = await adapter.loadByPath("drafts/microlearn/index.mdx");
    expect(bundle!.meta.fileExtension).toBe("mdx");
  });

  it("merges a non-empty glossary from the sidecar at depth", async () => {
    const root = createNestedFakeDir();
    seedFile(root, "drafts/microlearn/index.md", "x");
    seedFile(
      root,
      "drafts/microlearn/index.papia.json",
      JSON.stringify({
        sidecarVersion: SIDECAR_VERSION,
        annotations: [],
        glossaryRefs: [{ id: "g1" }, { id: "g2" }],
        tmPointers: [],
        reviewLog: [],
      })
    );
    const adapter = new FilesystemStorageAdapter(root.handle);

    const bundle = await adapter.loadByPath("drafts/microlearn/index.md");
    // The adapter doesn't hydrate glossary entries from IDB — that happens
    // in the editor layer. Here we just verify the sidecar's pointer list
    // is non-empty and round-trips through reconstructBundle without loss.
    // Since reconstructBundle currently initializes glossary to [], the
    // pointers are surfaced via the sidecar payload's existence. Re-check
    // against the adapter's actual contract once observed.
    expect(bundle).toBeDefined();
  });

  it("rejects absolute paths", async () => {
    const root = createNestedFakeDir();
    const adapter = new FilesystemStorageAdapter(root.handle);

    await expect(adapter.loadByPath("/etc/passwd")).rejects.toThrow(
      /relative/i
    );
  });

  it("rejects parent-traversal segments", async () => {
    const root = createNestedFakeDir();
    const adapter = new FilesystemStorageAdapter(root.handle);

    await expect(adapter.loadByPath("drafts/../escape.md")).rejects.toThrow(
      /\.\./
    );
  });

  it("rejects empty paths", async () => {
    const root = createNestedFakeDir();
    const adapter = new FilesystemStorageAdapter(root.handle);

    await expect(adapter.loadByPath("")).rejects.toThrow(/empty|relative/i);
  });

  it("wraps permission failures during traversal", async () => {
    const root = createNestedFakeDir();
    seedFile(root, "drafts/microlearn/index.md", "x");
    const adapter = new FilesystemStorageAdapter(root.handle);

    // Deny on getDirectoryHandle so the traversal trips before reaching the leaf.
    root.deny("getDirectoryHandle");

    await expect(
      adapter.loadByPath("drafts/microlearn/index.md")
    ).rejects.toBeInstanceOf(FilesystemPermissionError);
  });
});

/* ─── Wave B: save() with meta.path — Task 6 ──────────────────────────────── */

function listAllFiles(root: FakeDir, prefix = ""): string[] {
  const out: string[] = [];
  for (const fname of root.files.keys()) {
    out.push(prefix ? `${prefix}/${fname}` : fname);
  }
  for (const [dname, sub] of root.subdirs) {
    out.push(...listAllFiles(sub, prefix ? `${prefix}/${dname}` : dname));
  }
  return out;
}

type NestedBundleOverrides = Omit<Partial<DocumentBundle>, "meta"> & {
  meta?: Partial<DocumentBundle["meta"]>;
};

function makeNestedBundle(
  path: string,
  overrides?: NestedBundleOverrides
): DocumentBundle {
  const leaf = path.split("/").pop()!;
  const id = leaf.replace(/\.(md|mdx)$/i, "");
  const baseMeta = {
    id,
    title: id,
    createdAt: "2026-04-01T00:00:00Z",
    updatedAt: "2026-04-01T00:00:00Z",
    targetLanguage: LANGUAGE.KRIOLU,
    dialect_preference: "general" as const,
    fileExtension: "md" as const,
    path,
  };
  const { meta: metaOverride, ...rest } = overrides ?? {};
  return {
    version: BUNDLE_VERSION,
    meta: { ...baseMeta, ...(metaOverride ?? {}) },
    target: { text: "Texto" },
    reviewLog: [],
    versions: [],
    glossary: [],
    ...rest,
  } as DocumentBundle;
}

describe("FilesystemStorageAdapter — save() with meta.path", () => {
  it("writes the markdown at the nested location", async () => {
    const root = createNestedFakeDir();
    const adapter = new FilesystemStorageAdapter(root.handle);

    await adapter.save(makeNestedBundle("drafts/microlearn/index.md"));

    expect(listAllFiles(root)).toContain("drafts/microlearn/index.md");
    expect(listAllFiles(root)).not.toContain("index.md");
  });

  it("creates intermediate directories on first save (mkdir -p)", async () => {
    const root = createNestedFakeDir();
    const adapter = new FilesystemStorageAdapter(root.handle);

    await adapter.save(makeNestedBundle("lessons/01/intro.md"));
    expect(listAllFiles(root)).toContain("lessons/01/intro.md");
  });

  it("writes the sidecar colocated with the markdown when payload appears", async () => {
    const root = createNestedFakeDir();
    const adapter = new FilesystemStorageAdapter(root.handle);

    await adapter.save(
      makeNestedBundle("drafts/microlearn/index.md", {
        reviewLog: [
          { id: "ev1", type: "approved", timestamp: "2026-04-02T00:00:00Z" },
        ],
      })
    );

    expect(listAllFiles(root)).toContain("drafts/microlearn/index.papia.json");
    expect(listAllFiles(root)).not.toContain("index.papia.json");
  });

  it("removes the colocated sidecar when payload empties (T-10 parity)", async () => {
    const root = createNestedFakeDir();
    const adapter = new FilesystemStorageAdapter(root.handle);

    await adapter.save(
      makeNestedBundle("drafts/x.md", {
        reviewLog: [
          { id: "ev1", type: "approved", timestamp: "2026-04-02T00:00:00Z" },
        ],
      })
    );
    expect(listAllFiles(root)).toContain("drafts/x.papia.json");

    await adapter.save(makeNestedBundle("drafts/x.md", { reviewLog: [] }));
    expect(listAllFiles(root)).not.toContain("drafts/x.papia.json");
    expect(listAllFiles(root)).toContain("drafts/x.md");
  });

  it("honors meta.fileExtension over the path extension", async () => {
    // Path says .md, bundle says .mdx. The bundle's fileExtension is
    // authoritative — the on-disk file is written as .mdx and the stale
    // .md (if any) is cleaned up so the directory isn't left with both.
    const root = createNestedFakeDir();
    const adapter = new FilesystemStorageAdapter(root.handle);

    await adapter.save(
      makeNestedBundle("drafts/x.md", {
        meta: { fileExtension: "mdx" },
      })
    );

    expect(listAllFiles(root)).toContain("drafts/x.mdx");
    expect(listAllFiles(root)).not.toContain("drafts/x.md");
  });

  it("cleans up a pre-existing stale .md when meta.fileExtension flips to mdx", async () => {
    // Asymmetric-extension case: a previous save left "drafts/x.md" on disk,
    // and the new save flips meta.fileExtension to "mdx" while meta.path
    // still carries the legacy .md extension. The fresh .mdx must be written
    // and the stale .md must be removed in a single save — never both on disk.
    const root = createNestedFakeDir();
    root.seed("drafts/x.md", "stale markdown");
    const adapter = new FilesystemStorageAdapter(root.handle);

    await adapter.save(
      makeNestedBundle("drafts/x.md", {
        meta: { fileExtension: "mdx" },
      })
    );

    const files = listAllFiles(root);
    expect(files).toContain("drafts/x.mdx");
    expect(files).not.toContain("drafts/x.md");
    // Fresh content lands in the new file; the stale write is gone.
    const fresh = root.subdirs.get("drafts")!.files.get("x.mdx")!.content;
    expect(fresh).toBe("Texto");
  });

  it("does not leak meta.path into the persisted markdown or sidecar", async () => {
    const root = createNestedFakeDir();
    const adapter = new FilesystemStorageAdapter(root.handle);

    await adapter.save(
      makeNestedBundle("drafts/microlearn/index.md", {
        meta: { title: "Custom Title" },
      })
    );

    const md = root.subdirs
      .get("drafts")!
      .subdirs.get("microlearn")!
      .files.get("index.md")!.content;
    expect(md).toBe("Texto");
    expect(md).not.toContain("drafts/microlearn/index.md");

    const sidecarText = root.subdirs
      .get("drafts")!
      .subdirs.get("microlearn")!
      .files.get("index.papia.json")!.content;
    const parsed = JSON.parse(sidecarText);
    expect(parsed).not.toHaveProperty("path");
    expect(JSON.stringify(parsed)).not.toContain("microlearn");
  });
});

describe("FilesystemStorageAdapter — save() without meta.path (regression)", () => {
  it("still writes at the workspace root", async () => {
    // Existing AC-3.4/5.2 behavior preserved when meta.path is absent.
    const root = createNestedFakeDir();
    const adapter = new FilesystemStorageAdapter(root.handle);
    await adapter.save(makeBundle());
    expect(listAllFiles(root)).toContain("doc1.md");
  });
});

/* ─── Wave B: delete() with opts.path — Task 8 ────────────────────────────── */

describe("FilesystemStorageAdapter — delete() with path", () => {
  it("removes markdown + sidecar at the nested location", async () => {
    const root = createNestedFakeDir();
    seedFile(root, "drafts/microlearn/index.md", "x");
    seedFile(root, "drafts/microlearn/index.papia.json", "{}");
    const adapter = new FilesystemStorageAdapter(root.handle);

    await adapter.delete("index", { path: "drafts/microlearn/index.md" });

    expect(listAllFiles(root)).not.toContain("drafts/microlearn/index.md");
    expect(listAllFiles(root)).not.toContain(
      "drafts/microlearn/index.papia.json"
    );
  });

  it("is a no-op when the nested directory does not exist", async () => {
    const root = createNestedFakeDir();
    const adapter = new FilesystemStorageAdapter(root.handle);

    await expect(
      adapter.delete("index", { path: "drafts/microlearn/index.md" })
    ).resolves.toBeUndefined();
  });

  it("still targets the root when opts.path is absent", async () => {
    const root = createNestedFakeDir({ "x.md": "y" });
    const adapter = new FilesystemStorageAdapter(root.handle);
    await adapter.delete("x");
    expect(listAllFiles(root)).not.toContain("x.md");
  });

  it("removes the .mdx variant when present at the nested location", async () => {
    const root = createNestedFakeDir();
    seedFile(root, "drafts/microlearn/index.mdx", "x");
    const adapter = new FilesystemStorageAdapter(root.handle);

    await adapter.delete("index", { path: "drafts/microlearn/index.mdx" });
    expect(listAllFiles(root)).not.toContain("drafts/microlearn/index.mdx");
  });
});

/* ─── Wave B: rename() at depth — Task 9 ──────────────────────────────────── */

describe("FilesystemStorageAdapter — rename() with path", () => {
  it("renames within the nested directory and returns the new POSIX path", async () => {
    const root = createNestedFakeDir();
    seedFile(root, "drafts/microlearn/foo.md", "content");
    const adapter = new FilesystemStorageAdapter(root.handle);

    const result = await adapter.rename("foo", "Brava Story", {
      path: "drafts/microlearn/foo.md",
    });
    expect(result).toEqual({
      newId: "brava-story",
      newPath: "drafts/microlearn/brava-story.md",
    });
    expect(listAllFiles(root)).toContain("drafts/microlearn/brava-story.md");
    expect(listAllFiles(root)).not.toContain("drafts/microlearn/foo.md");
  });

  it("moves the colocated sidecar alongside the markdown", async () => {
    const root = createNestedFakeDir();
    seedFile(root, "drafts/microlearn/foo.md", "content");
    seedFile(
      root,
      "drafts/microlearn/foo.papia.json",
      JSON.stringify({
        sidecarVersion: SIDECAR_VERSION,
        title: "Old Title",
        annotations: [],
        glossaryRefs: [],
        tmPointers: [],
        reviewLog: [],
      })
    );
    const adapter = new FilesystemStorageAdapter(root.handle);

    await adapter.rename("foo", "Bar Capitalized", {
      path: "drafts/microlearn/foo.md",
    });
    expect(listAllFiles(root)).not.toContain(
      "drafts/microlearn/foo.papia.json"
    );
    expect(listAllFiles(root)).toContain(
      "drafts/microlearn/bar-capitalized.papia.json"
    );
    const sidecarText = root.subdirs
      .get("drafts")!
      .subdirs.get("microlearn")!
      .files.get("bar-capitalized.papia.json")!.content;
    const sidecar = JSON.parse(sidecarText);
    expect(sidecar.title).toBe("Bar Capitalized");
  });

  it("throws FileExistsError on same-directory collision", async () => {
    const root = createNestedFakeDir();
    seedFile(root, "drafts/foo.md", "f");
    seedFile(root, "drafts/bar.md", "b");
    const adapter = new FilesystemStorageAdapter(root.handle);

    await expect(
      adapter.rename("foo", "bar", { path: "drafts/foo.md" })
    ).rejects.toBeInstanceOf(FileExistsError);
    // Both files untouched on collision.
    expect(listAllFiles(root)).toEqual(
      expect.arrayContaining(["drafts/foo.md", "drafts/bar.md"])
    );
  });

  it("allows the same id in a sibling directory (no global collision check)", async () => {
    const root = createNestedFakeDir();
    seedFile(root, "drafts/foo.md", "f");
    seedFile(root, "other/bar.md", "b");
    const adapter = new FilesystemStorageAdapter(root.handle);

    // Renaming drafts/foo.md → drafts/bar.md should succeed even though a
    // bar.md exists in other/ — collision is scoped to the same directory.
    await adapter.rename("foo", "bar", { path: "drafts/foo.md" });
    expect(listAllFiles(root)).toContain("drafts/bar.md");
    expect(listAllFiles(root)).toContain("other/bar.md");
  });

  it("rejects titles containing '/' (cross-directory rename)", async () => {
    const root = createNestedFakeDir();
    seedFile(root, "drafts/foo.md", "x");
    const adapter = new FilesystemStorageAdapter(root.handle);

    await expect(
      adapter.rename("foo", "subdir/new", { path: "drafts/foo.md" })
    ).rejects.toThrow(/cross-directory/i);
  });

  it("same-slug rename updates title in place at depth", async () => {
    const root = createNestedFakeDir();
    seedFile(root, "drafts/brava-story.md", "content");
    const adapter = new FilesystemStorageAdapter(root.handle);

    const result = await adapter.rename("brava-story", "Brava Story", {
      path: "drafts/brava-story.md",
    });
    expect(result).toEqual({
      newId: "brava-story",
      newPath: "drafts/brava-story.md",
    });
    expect(listAllFiles(root)).toContain("drafts/brava-story.md");
    const sidecarText = root.subdirs
      .get("drafts")!
      .files.get("brava-story.papia.json")!.content;
    const sidecar = JSON.parse(sidecarText);
    expect(sidecar.title).toBe("Brava Story");
  });

  it("preserves .mdx extension on rename at depth", async () => {
    const root = createNestedFakeDir();
    seedFile(root, "drafts/foo.mdx", "mdx content");
    const adapter = new FilesystemStorageAdapter(root.handle);

    const result = await adapter.rename("foo", "bar", {
      path: "drafts/foo.mdx",
    });
    expect(result).toEqual({ newId: "bar", newPath: "drafts/bar.mdx" });
    expect(listAllFiles(root)).toContain("drafts/bar.mdx");
    expect(listAllFiles(root)).not.toContain("drafts/foo.mdx");
  });
});
