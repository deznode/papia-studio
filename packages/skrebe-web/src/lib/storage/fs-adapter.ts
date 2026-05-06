import { nanoid } from "nanoid";
import {
  BUNDLE_VERSION,
  LANGUAGE,
  migrateSidecar,
  sidecarSchema,
  splitBundleSidecar,
  validateBundle,
  type DocumentBundle,
  type ReviewEvent,
  type Sidecar,
} from "@papia/text-core";
import type {
  BundlePreview,
  CreateBundleInput,
  FileNode,
  FileStat,
  StorageAdapter,
} from "./adapter";

/**
 * Permission failure on a File System Access API call. Surfaces a stable
 * domain error so the UI can prompt the user to re-grant directory access
 * without leaking the underlying `DOMException` name everywhere.
 */
export class FilesystemPermissionError extends Error {
  override readonly name = "FilesystemPermissionError";
  constructor(operation: string, cause?: unknown) {
    super(`Filesystem permission denied during ${operation}`);
    if (cause !== undefined) {
      this.cause = cause;
    }
  }
}

const MD_RE = /\.(md|mdx)$/i;

function bundleIdFromFilename(name: string): string {
  return name.replace(MD_RE, "");
}

function isNotFoundError(err: unknown): boolean {
  return err instanceof DOMException && err.name === "NotFoundError";
}

function isPermissionError(err: unknown): boolean {
  if (!(err instanceof DOMException)) return false;
  return (
    err.name === "NotAllowedError" ||
    err.name === "SecurityError" ||
    err.name === "AbortError"
  );
}

async function readSidecar(
  dirHandle: FileSystemDirectoryHandle,
  id: string
): Promise<Sidecar | undefined> {
  let handle: FileSystemFileHandle;
  try {
    handle = await dirHandle.getFileHandle(`${id}.papia.json`);
  } catch (err) {
    if (isNotFoundError(err)) return undefined;
    if (isPermissionError(err))
      throw new FilesystemPermissionError("readSidecar", err);
    throw err;
  }
  const file = await handle.getFile();
  const text = await file.text();
  if (!text.trim()) return undefined;
  const raw: unknown = JSON.parse(text);
  const migrated = migrateSidecar(raw);
  return sidecarSchema.parse(migrated);
}

async function readMarkdown(
  dirHandle: FileSystemDirectoryHandle,
  id: string
): Promise<{ text: string; lastModified: number } | undefined> {
  const candidates = [`${id}.md`, `${id}.mdx`];
  for (const name of candidates) {
    try {
      const handle = await dirHandle.getFileHandle(name);
      const file = await handle.getFile();
      return { text: await file.text(), lastModified: file.lastModified };
    } catch (err) {
      if (isNotFoundError(err)) continue;
      if (isPermissionError(err))
        throw new FilesystemPermissionError("readMarkdown", err);
      throw err;
    }
  }
  return undefined;
}

async function writeFile(
  dirHandle: FileSystemDirectoryHandle,
  name: string,
  contents: string
): Promise<void> {
  let handle: FileSystemFileHandle;
  let writable: FileSystemWritableFileStream;
  try {
    handle = await dirHandle.getFileHandle(name, { create: true });
    writable = await handle.createWritable();
  } catch (err) {
    if (isPermissionError(err))
      throw new FilesystemPermissionError("save", err);
    throw err;
  }

  try {
    await writable.write(contents);
    await writable.close();
  } catch (err) {
    // The original file is preserved by the swap-file mechanism until
    // close() commits, so the write itself is non-destructive. Calling
    // abort() releases the file lock and discards the staged .crswap
    // immediately rather than waiting for writer GC.
    try {
      await writable.abort();
    } catch {
      // Secondary error from abort() — surface the primary write error.
    }
    if (isPermissionError(err))
      throw new FilesystemPermissionError("save", err);
    throw err;
  }
}

/**
 * Recursively walk `dirHandle`, surfacing only `.md` / `.mdx` leaves. Empty
 * directories (no markdown anywhere in the subtree) are dropped so the
 * `<FileTree/>` consumer doesn't render headers for empty branches. Within
 * each directory, files come first (alphabetical), then subdirectories
 * (alphabetical) — consumers that want flat lists can ignore the order.
 */
async function walkDir(
  dirHandle: FileSystemDirectoryHandle,
  parentPath: string
): Promise<FileNode[]> {
  const entries: { name: string; handle: FileSystemHandle }[] = [];
  try {
    for await (const entry of dirHandle.values()) {
      entries.push({ name: entry.name, handle: entry });
    }
  } catch (err) {
    if (isPermissionError(err))
      throw new FilesystemPermissionError("listFiles", err);
    throw err;
  }

  entries.sort((a, b) => a.name.localeCompare(b.name));

  const fileNodes: FileNode[] = [];
  const dirNodes: FileNode[] = [];

  for (const { name, handle } of entries) {
    const path = parentPath ? `${parentPath}/${name}` : name;
    if (handle.kind === "file") {
      if (!MD_RE.test(name)) continue;
      fileNodes.push({ path, name, kind: "file" });
    } else if (handle.kind === "directory") {
      const children = await walkDir(handle as FileSystemDirectoryHandle, path);
      if (children.length === 0) continue;
      dirNodes.push({ path, name, kind: "directory", children });
    }
  }

  return [...fileNodes, ...dirNodes];
}

/**
 * Split a POSIX-style relative path into `[parentSegments, leafName]`. Throws
 * on absolute paths, parent traversal (`..`), and empty-segment edge cases —
 * autosave / linter call sites should never produce these, so a thrown error
 * surfaces a programming bug rather than silently mis-routing the write.
 */
function splitRelativePath(path: string): {
  parents: string[];
  leaf: string;
} {
  if (path.startsWith("/")) {
    throw new Error(`Path must be relative, got "${path}"`);
  }
  const segments = path.split("/").filter((s) => s.length > 0);
  if (segments.length === 0) {
    throw new Error(`Path must not be empty`);
  }
  for (const seg of segments) {
    if (seg === "." || seg === "..") {
      throw new Error(`Path must not contain "." or ".." segments: "${path}"`);
    }
  }
  const leaf = segments[segments.length - 1]!;
  const parents = segments.slice(0, -1);
  return { parents, leaf };
}

/**
 * Walk `parentSegments` from `root`. With `create: true`, intermediate
 * directories are created (`mkdir -p` semantics). Without it, missing dirs
 * surface as `NotFoundError` so callers can distinguish "file does not exist"
 * from "permission denied" upstream.
 */
async function resolveDirectory(
  root: FileSystemDirectoryHandle,
  parentSegments: string[],
  options: { create: boolean }
): Promise<FileSystemDirectoryHandle> {
  let cursor = root;
  for (const segment of parentSegments) {
    try {
      cursor = await cursor.getDirectoryHandle(segment, {
        create: options.create,
      });
    } catch (err) {
      if (isPermissionError(err)) {
        throw new FilesystemPermissionError(
          options.create ? "writeFile" : "readFile",
          err
        );
      }
      throw err;
    }
  }
  return cursor;
}

async function removeIfExists(
  dirHandle: FileSystemDirectoryHandle,
  name: string
): Promise<void> {
  try {
    await dirHandle.removeEntry(name);
  } catch (err) {
    if (isNotFoundError(err)) return;
    if (isPermissionError(err))
      throw new FilesystemPermissionError("delete", err);
    throw err;
  }
}

/**
 * Reconstruct a `DocumentBundle` from a markdown file plus an optional
 * sidecar payload. Bundle ID is derived from the filename; metadata
 * defaults are applied when the sidecar is absent.
 *
 * The on-disk `.md` is treated as the canonical target (Kriolu) side per
 * ADR-0012 P1. Source-only bundles are flattened to target-only on FS
 * roundtrip — this is a documented trade-off (see spec 035 FR-3).
 */
function reconstructBundle(
  id: string,
  markdownText: string,
  lastModified: number,
  sidecar: Sidecar | undefined
): DocumentBundle {
  const updatedAt = new Date(lastModified).toISOString();
  const reviewLog = (sidecar?.reviewLog ?? []) as ReviewEvent[];
  const createdAt =
    reviewLog.find((e) => e.type === "created")?.timestamp ?? updatedAt;
  const annotations = sidecar?.annotations as
    | DocumentBundle["annotations"]
    | undefined;

  const candidate: DocumentBundle = {
    version: BUNDLE_VERSION,
    meta: {
      id,
      title: id,
      createdAt,
      updatedAt,
      targetLanguage: LANGUAGE.KRIOLU,
      dialect_preference: "general",
    },
    target: { text: markdownText },
    reviewLog,
    versions: [],
    glossary: [],
    ...(annotations !== undefined && { annotations }),
  };

  return validateBundle(candidate);
}

/**
 * `StorageAdapter` backed by the File System Access API. Markdown content
 * lives in `<id>.md`; metadata (annotations, glossary refs, TM pointers,
 * review log) lives in an optional `<id>.papia.json` sidecar that is
 * lazily created (FR-5) — bundles with no sidecar payload write only `.md`.
 *
 * Construct one per granted `FileSystemDirectoryHandle`. The handle's
 * permission grant is per-folder and per-session; loss of permission
 * surfaces as `FilesystemPermissionError` so the UI can prompt re-grant.
 */
export class FilesystemStorageAdapter implements StorageAdapter {
  constructor(private readonly dirHandle: FileSystemDirectoryHandle) {}

  async list(): Promise<string[]> {
    const ids: string[] = [];
    try {
      for await (const entry of this.dirHandle.values()) {
        if (entry.kind !== "file") continue;
        if (!MD_RE.test(entry.name)) continue;
        ids.push(bundleIdFromFilename(entry.name));
      }
    } catch (err) {
      if (isPermissionError(err))
        throw new FilesystemPermissionError("list", err);
      throw err;
    }
    return ids;
  }

  async load(id: string): Promise<DocumentBundle | undefined> {
    const md = await readMarkdown(this.dirHandle, id);
    if (!md) return undefined;
    const sidecar = await readSidecar(this.dirHandle, id);
    return reconstructBundle(id, md.text, md.lastModified, sidecar);
  }

  async save(bundle: DocumentBundle): Promise<void> {
    const updated: DocumentBundle = {
      ...bundle,
      meta: {
        ...bundle.meta,
        updatedAt: new Date().toISOString(),
      },
    };
    const { markdown, sidecar } = splitBundleSidecar(updated);

    await writeFile(this.dirHandle, `${updated.meta.id}.md`, markdown);

    if (sidecar) {
      await writeFile(
        this.dirHandle,
        `${updated.meta.id}.papia.json`,
        JSON.stringify(sidecar, null, 2)
      );
    } else {
      // Lazy-create boundary: previous saves may have left a sidecar; a
      // bundle with empty payload should not keep it around (FR-5 / T-10).
      await removeIfExists(this.dirHandle, `${updated.meta.id}.papia.json`);
    }
  }

  async delete(id: string): Promise<void> {
    await removeIfExists(this.dirHandle, `${id}.md`);
    await removeIfExists(this.dirHandle, `${id}.mdx`);
    await removeIfExists(this.dirHandle, `${id}.papia.json`);
  }

  async listWithPreview(): Promise<BundlePreview[]> {
    const previews: BundlePreview[] = [];
    for (const id of await this.list()) {
      const md = await readMarkdown(this.dirHandle, id);
      if (!md) continue;
      const sourcePreview = md.text
        ? md.text.replace(/[#*`]/g, "").slice(0, 100)
        : undefined;
      previews.push({
        id,
        title: id,
        updatedAt: new Date(md.lastModified).toISOString(),
        ...(sourcePreview !== undefined && { sourcePreview }),
      });
    }
    return previews.sort((a, b) => {
      const diff =
        new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
      return diff !== 0 ? diff : a.id.localeCompare(b.id);
    });
  }

  async create(input: CreateBundleInput = {}): Promise<DocumentBundle> {
    const { source, target, title } = input;
    const now = new Date().toISOString();
    const bundleId = nanoid();

    const isZeroArg = source === undefined && target === undefined;
    const hasSource = source !== undefined;
    const hasTarget = isZeroArg || target !== undefined;

    const bundle: DocumentBundle = {
      version: BUNDLE_VERSION,
      meta: {
        id: bundleId,
        title: title ?? bundleId,
        createdAt: now,
        updatedAt: now,
        ...(hasSource && { sourceLanguage: LANGUAGE.ENGLISH }),
        ...(hasTarget && { targetLanguage: LANGUAGE.KRIOLU }),
        dialect_preference: "general",
      },
      ...(hasSource && { source: { text: source ?? "" } }),
      ...(hasTarget && { target: { text: target ?? "" } }),
      reviewLog: [
        {
          id: nanoid(),
          type: "created",
          timestamp: now,
        },
      ],
      versions: [],
      glossary: [],
    };

    await this.save(bundle);
    return bundle;
  }

  async addReviewEvent(
    id: string,
    event: Omit<ReviewEvent, "id" | "timestamp">
  ): Promise<void> {
    const bundle = await this.load(id);
    if (!bundle) {
      throw new Error(`Cannot add review event: bundle ${id} not found`);
    }
    const updated: DocumentBundle = {
      ...bundle,
      reviewLog: [
        ...bundle.reviewLog,
        {
          ...event,
          id: nanoid(),
          timestamp: new Date().toISOString(),
        },
      ],
    };
    await this.save(updated);
  }

  async listFiles(): Promise<FileNode[]> {
    return walkDir(this.dirHandle, "");
  }

  async readFile(path: string): Promise<string> {
    const { parents, leaf } = splitRelativePath(path);
    const dir = await resolveDirectory(this.dirHandle, parents, {
      create: false,
    });
    let handle: FileSystemFileHandle;
    try {
      handle = await dir.getFileHandle(leaf);
    } catch (err) {
      if (isPermissionError(err))
        throw new FilesystemPermissionError("readFile", err);
      throw err;
    }
    const file = await handle.getFile();
    return file.text();
  }

  async writeFile(path: string, contents: string): Promise<void> {
    const { parents, leaf } = splitRelativePath(path);
    const dir = await resolveDirectory(this.dirHandle, parents, {
      create: true,
    });
    await writeFile(dir, leaf, contents);
  }

  async statFile(path: string): Promise<FileStat> {
    const { parents, leaf } = splitRelativePath(path);
    const dir = await resolveDirectory(this.dirHandle, parents, {
      create: false,
    });
    let handle: FileSystemFileHandle;
    try {
      handle = await dir.getFileHandle(leaf);
    } catch (err) {
      if (isPermissionError(err))
        throw new FilesystemPermissionError("statFile", err);
      throw err;
    }
    const file = await handle.getFile();
    return { mtime: file.lastModified };
  }
}
