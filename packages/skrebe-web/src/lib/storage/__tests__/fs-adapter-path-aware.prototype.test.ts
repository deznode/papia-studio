/**
 * Wave B prototype — colocated-sidecar round-trip validation.
 *
 * Goal: prove that the spec's `loadByPath` / nested-save design works with
 * the existing FilesystemStorageAdapter machinery, using only its public
 * path-aware methods (`readFile`/`writeFile`/`statFile`) plus the exported
 * sidecar serializer from `@papia/text-core`.
 *
 * This file is intentionally a prototype — no production code is modified.
 * Findings feed the Wave B plan; the production implementation will land
 * helpers (e.g. `loadByPath`) directly on the adapter.
 *
 * NOT for permanent retention. Delete after Wave B's real tests subsume it.
 */
import { describe, expect, it, vi } from "vitest";
import {
  BUNDLE_VERSION,
  LANGUAGE,
  SIDECAR_VERSION,
  migrateSidecar,
  sidecarSchema,
  splitBundleSidecar,
  validateBundle,
  type DocumentBundle,
  type Sidecar,
} from "@papia/text-core";
import { FilesystemStorageAdapter } from "../fs-adapter";

// ---------- Nested fake FS Access dir ----------

type FileEntry = { content: string; lastModified: number };

interface FakeDir {
  kind: "directory";
  name: string;
  files: Map<string, FileEntry>;
  subdirs: Map<string, FakeDir>;
  handle: FileSystemDirectoryHandle;
}

function makeFileHandle(dir: FakeDir, name: string): FileSystemFileHandle {
  return {
    kind: "file" as const,
    name,
    async getFile(): Promise<File> {
      const entry = dir.files.get(name);
      if (!entry) throw new DOMException("not found", "NotFoundError");
      const text = vi.fn(async () => entry.content);
      return {
        name,
        lastModified: entry.lastModified,
        text,
      } as unknown as File;
    },
    async createWritable(): Promise<FileSystemWritableFileStream> {
      let buf = "";
      const writable = {
        write: vi.fn(async (data: string) => {
          buf += data;
        }),
        close: vi.fn(async () => {
          dir.files.set(name, { content: buf, lastModified: Date.now() });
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

function createNestedFakeDir(name = "root"): FakeDir {
  const dir: FakeDir = {
    kind: "directory",
    name,
    files: new Map(),
    subdirs: new Map(),
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    handle: undefined as any,
  };

  const handle = {
    kind: "directory" as const,
    name,

    async getFileHandle(
      fname: string,
      options?: { create?: boolean }
    ): Promise<FileSystemFileHandle> {
      if (!dir.files.has(fname)) {
        if (!options?.create) {
          throw new DOMException("not found", "NotFoundError");
        }
        dir.files.set(fname, { content: "", lastModified: Date.now() });
      }
      return makeFileHandle(dir, fname);
    },

    async getDirectoryHandle(
      dname: string,
      options?: { create?: boolean }
    ): Promise<FileSystemDirectoryHandle> {
      if (!dir.subdirs.has(dname)) {
        if (!options?.create) {
          throw new DOMException("not found", "NotFoundError");
        }
        dir.subdirs.set(dname, createNestedFakeDir(dname));
      }
      return dir.subdirs.get(dname)!.handle;
    },

    async removeEntry(rname: string): Promise<void> {
      if (dir.files.has(rname)) {
        dir.files.delete(rname);
        return;
      }
      if (dir.subdirs.has(rname)) {
        dir.subdirs.delete(rname);
        return;
      }
      throw new DOMException("not found", "NotFoundError");
    },

    async *values(): AsyncIterableIterator<FileSystemHandle> {
      for (const fname of dir.files.keys()) {
        yield makeFileHandle(dir, fname);
      }
      for (const sub of dir.subdirs.values()) {
        yield sub.handle;
      }
    },

    async isSameEntry(): Promise<boolean> {
      return false;
    },
  } as unknown as FileSystemDirectoryHandle;

  dir.handle = handle;
  return dir;
}

function seedFile(
  root: FakeDir,
  path: string,
  content: string,
  lastModified = Date.now()
): void {
  const segments = path.split("/");
  const leaf = segments.pop()!;
  let cursor = root;
  for (const seg of segments) {
    if (!cursor.subdirs.has(seg)) {
      cursor.subdirs.set(seg, createNestedFakeDir(seg));
    }
    cursor = cursor.subdirs.get(seg)!;
  }
  cursor.files.set(leaf, { content, lastModified });
}

function listAllFiles(root: FakeDir, prefix = ""): string[] {
  const out: string[] = [];
  for (const fname of root.files.keys()) {
    out.push(prefix ? `${prefix}/${fname}` : fname);
  }
  for (const [sname, sub] of root.subdirs) {
    out.push(...listAllFiles(sub, prefix ? `${prefix}/${sname}` : sname));
  }
  return out.sort();
}

// ---------- Prototype loadByPath / saveByPath ----------

/**
 * Mirrors the proposed Wave B `loadByPath`. Uses only public adapter methods
 * (`readFile`, `statFile`) and exported text-core helpers — proving the spec's
 * design can be expressed without new private helpers.
 */
async function prototypeLoadByPath(
  adapter: FilesystemStorageAdapter,
  path: string
): Promise<DocumentBundle | undefined> {
  let markdown: string;
  try {
    markdown = await adapter.readFile(path);
  } catch {
    return undefined;
  }
  const stat = await adapter.statFile(path);
  const sidecarPath = path.replace(/\.(md|mdx)$/i, ".papia.json");
  let sidecar: Sidecar | undefined;
  try {
    const sidecarText = await adapter.readFile(sidecarPath);
    if (sidecarText.trim()) {
      sidecar = sidecarSchema.parse(migrateSidecar(JSON.parse(sidecarText)));
    }
  } catch {
    sidecar = undefined;
  }

  const leaf = path.split("/").pop() ?? "";
  const basename = leaf.replace(/\.(md|mdx)$/i, "");
  const extension: "md" | "mdx" = /\.mdx$/i.test(leaf) ? "mdx" : "md";
  const updatedAt = new Date(stat.mtime).toISOString();
  const reviewLog = sidecar?.reviewLog ?? [];
  const createdAt =
    reviewLog.find((e) => e.type === "created")?.timestamp ?? updatedAt;

  const candidate: DocumentBundle = {
    version: BUNDLE_VERSION,
    meta: {
      id: basename,
      title: sidecar?.title ?? basename,
      createdAt,
      updatedAt,
      targetLanguage: LANGUAGE.KRIOLU,
      dialect_preference: "general",
      fileExtension: sidecar?.fileExtension ?? extension,
      // Wave B field — in-memory only, must NOT round-trip through sidecar.
      // The spec promises this; the prototype verifies it.
      path,
    } as DocumentBundle["meta"] & { path: string },
    target: { text: markdown },
    reviewLog: reviewLog as DocumentBundle["reviewLog"],
    versions: [],
    glossary: [],
    ...(sidecar?.annotations && {
      annotations:
        sidecar.annotations as unknown as DocumentBundle["annotations"],
    }),
  };
  return validateBundle(candidate);
}

async function prototypeSaveByPath(
  adapter: FilesystemStorageAdapter,
  bundle: DocumentBundle & { meta: { path?: string } }
): Promise<void> {
  const path = bundle.meta.path;
  if (!path) {
    throw new Error("prototypeSaveByPath requires meta.path");
  }
  const updated: DocumentBundle = {
    ...bundle,
    meta: {
      ...bundle.meta,
      updatedAt: new Date().toISOString(),
    },
  };
  const { markdown, sidecar } = splitBundleSidecar(updated);
  const ext = updated.meta.fileExtension ?? "md";
  const dir = path.substring(0, path.lastIndexOf("/"));
  const basename = (path.split("/").pop() ?? "").replace(/\.(md|mdx)$/i, "");
  const mdPath = dir ? `${dir}/${basename}.${ext}` : `${basename}.${ext}`;
  const sidecarPath = dir
    ? `${dir}/${basename}.papia.json`
    : `${basename}.papia.json`;

  await adapter.writeFile(mdPath, markdown);
  if (sidecar) {
    await adapter.writeFile(sidecarPath, JSON.stringify(sidecar, null, 2));
  }
  // (delete-stale-sidecar branch omitted from prototype — covered by
  //  existing root-level test; nested behavior is structurally identical
  //  once writeFile resolves to the right directory)
}

// ---------- Tests ----------

describe("Wave B prototype — colocated-sidecar round-trip", () => {
  it("loads a nested markdown file with no sidecar", async () => {
    const root = createNestedFakeDir();
    seedFile(root, "drafts/microlearn/index.md", "# Mikrolerni\n\nOlá mundu");
    const adapter = new FilesystemStorageAdapter(root.handle);

    const bundle = await prototypeLoadByPath(
      adapter,
      "drafts/microlearn/index.md"
    );

    expect(bundle).toBeDefined();
    expect(bundle!.meta.id).toBe("index");
    expect(bundle!.meta.title).toBe("index");
    expect(bundle!.target?.text).toBe("# Mikrolerni\n\nOlá mundu");
    // Wave B in-memory marker
    expect((bundle!.meta as { path?: string }).path).toBe(
      "drafts/microlearn/index.md"
    );
  });

  it("loads a nested markdown + colocated sidecar", async () => {
    const root = createNestedFakeDir();
    const sidecar: Sidecar = {
      sidecarVersion: SIDECAR_VERSION,
      title: "Microlearning · Lição 1",
      annotations: [],
      glossaryRefs: [],
      tmPointers: [],
      reviewLog: [
        {
          id: "ev1",
          type: "approved",
          timestamp: "2026-05-01T10:00:00Z",
        },
      ],
    };
    seedFile(root, "drafts/microlearn/index.md", "Texto…");
    seedFile(
      root,
      "drafts/microlearn/index.papia.json",
      JSON.stringify(sidecar)
    );
    const adapter = new FilesystemStorageAdapter(root.handle);

    const bundle = await prototypeLoadByPath(
      adapter,
      "drafts/microlearn/index.md"
    );

    expect(bundle).toBeDefined();
    expect(bundle!.meta.id).toBe("index");
    expect(bundle!.meta.title).toBe("Microlearning · Lição 1");
    expect(bundle!.reviewLog).toHaveLength(1);
    expect(bundle!.reviewLog[0]?.type).toBe("approved");
    expect((bundle!.meta as { path?: string }).path).toBe(
      "drafts/microlearn/index.md"
    );
  });

  it("returns undefined when the nested markdown is missing", async () => {
    const root = createNestedFakeDir();
    seedFile(root, "drafts/other.md", "x");
    const adapter = new FilesystemStorageAdapter(root.handle);

    expect(
      await prototypeLoadByPath(adapter, "drafts/microlearn/index.md")
    ).toBeUndefined();
  });

  it("round-trips load → save → reload at depth without sidecar drift", async () => {
    const root = createNestedFakeDir();
    const sidecar: Sidecar = {
      sidecarVersion: SIDECAR_VERSION,
      title: "Lição 1",
      annotations: [],
      glossaryRefs: [],
      tmPointers: [],
      reviewLog: [
        {
          id: "ev1",
          type: "approved",
          timestamp: "2026-05-01T10:00:00Z",
        },
      ],
    };
    seedFile(root, "drafts/microlearn/index.md", "Texto original");
    seedFile(
      root,
      "drafts/microlearn/index.papia.json",
      JSON.stringify(sidecar, null, 2)
    );
    const adapter = new FilesystemStorageAdapter(root.handle);

    const first = await prototypeLoadByPath(
      adapter,
      "drafts/microlearn/index.md"
    );
    expect(first).toBeDefined();

    // Mutate the text, save back.
    const edited: DocumentBundle = {
      ...first!,
      target: { text: "Texto atualizadu" },
    };
    await prototypeSaveByPath(
      adapter,
      edited as DocumentBundle & { meta: { path?: string } }
    );

    const second = await prototypeLoadByPath(
      adapter,
      "drafts/microlearn/index.md"
    );
    expect(second).toBeDefined();
    expect(second!.target?.text).toBe("Texto atualizadu");
    expect(second!.meta.title).toBe("Lição 1");
    expect(second!.reviewLog).toHaveLength(1);
  });

  it("strips meta.path from the persisted sidecar (in-memory only)", async () => {
    const root = createNestedFakeDir();
    seedFile(root, "drafts/microlearn/index.md", "Texto");
    const adapter = new FilesystemStorageAdapter(root.handle);

    // Synthesize a bundle with meta.path set + payload that forces sidecar.
    const bundle: DocumentBundle & { meta: { path?: string } } = {
      version: BUNDLE_VERSION,
      meta: {
        id: "index",
        title: "Custom Title", // forces sidecar via title != id
        createdAt: "2026-05-01T00:00:00Z",
        updatedAt: "2026-05-01T00:00:00Z",
        targetLanguage: LANGUAGE.KRIOLU,
        dialect_preference: "general",
        fileExtension: "md",
        path: "drafts/microlearn/index.md",
      } as DocumentBundle["meta"] & { path: string },
      target: { text: "Texto" },
      reviewLog: [],
      versions: [],
      glossary: [],
    };

    await prototypeSaveByPath(adapter, bundle);

    const sidecarText = await adapter.readFile(
      "drafts/microlearn/index.papia.json"
    );
    const parsed = JSON.parse(sidecarText);
    expect(parsed).not.toHaveProperty("path");
    expect(JSON.stringify(parsed)).not.toContain("drafts/microlearn/index.md");
    // Sanity: the persisted fields are what we expect.
    expect(parsed.title).toBe("Custom Title");
    expect(parsed.sidecarVersion).toBe(SIDECAR_VERSION);
  });

  it("saves a brand-new nested file via mkdir -p semantics", async () => {
    const root = createNestedFakeDir();
    const adapter = new FilesystemStorageAdapter(root.handle);

    const bundle: DocumentBundle & { meta: { path?: string } } = {
      version: BUNDLE_VERSION,
      meta: {
        id: "intro",
        title: "intro",
        createdAt: "2026-05-01T00:00:00Z",
        updatedAt: "2026-05-01T00:00:00Z",
        targetLanguage: LANGUAGE.KRIOLU,
        dialect_preference: "general",
        fileExtension: "md",
        path: "lessons/01/intro.md",
      } as DocumentBundle["meta"] & { path: string },
      target: { text: "Apresentason" },
      reviewLog: [],
      versions: [],
      glossary: [],
    };

    await prototypeSaveByPath(adapter, bundle);

    expect(listAllFiles(root)).toContain("lessons/01/intro.md");
    // No sidecar — payload was empty and title === id.
    expect(listAllFiles(root)).not.toContain("lessons/01/intro.papia.json");
  });

  it("save does not leak meta.path into other files at depth", async () => {
    const root = createNestedFakeDir();
    const adapter = new FilesystemStorageAdapter(root.handle);

    const bundle: DocumentBundle & { meta: { path?: string } } = {
      version: BUNDLE_VERSION,
      meta: {
        id: "intro",
        title: "intro",
        createdAt: "2026-05-01T00:00:00Z",
        updatedAt: "2026-05-01T00:00:00Z",
        targetLanguage: LANGUAGE.KRIOLU,
        dialect_preference: "general",
        fileExtension: "md",
        path: "lessons/01/intro.md",
      } as DocumentBundle["meta"] & { path: string },
      target: { text: "Texto" },
      reviewLog: [],
      versions: [],
      glossary: [],
    };

    await prototypeSaveByPath(adapter, bundle);

    // The markdown file should not contain the path either.
    const md = await adapter.readFile("lessons/01/intro.md");
    expect(md).toBe("Texto");
    expect(md).not.toContain("lessons/01/intro.md");
  });
});
