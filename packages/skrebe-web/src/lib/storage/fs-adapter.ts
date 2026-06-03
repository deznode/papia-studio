import { nanoid } from "nanoid";
import {
  BUNDLE_VERSION,
  LANGUAGE,
  migrateSidecar,
  sidecarSchema,
  slugifyTitle,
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
import { FileExistsError } from "./adapter";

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

type FileExtension = "md" | "mdx";

async function readMarkdown(
  dirHandle: FileSystemDirectoryHandle,
  id: string
): Promise<
  { text: string; lastModified: number; extension: FileExtension } | undefined
> {
  const candidates: { name: string; extension: FileExtension }[] = [
    { name: `${id}.md`, extension: "md" },
    { name: `${id}.mdx`, extension: "mdx" },
  ];
  for (const { name, extension } of candidates) {
    try {
      const handle = await dirHandle.getFileHandle(name);
      const file = await handle.getFile();
      return {
        text: await file.text(),
        lastModified: file.lastModified,
        extension,
      };
    } catch (err) {
      if (isNotFoundError(err)) continue;
      if (isPermissionError(err))
        throw new FilesystemPermissionError("readMarkdown", err);
      throw err;
    }
  }
  return undefined;
}

/**
 * Probe for an existing markdown file at `id` and return whichever extension
 * is present, or `undefined` when neither exists. Used by `rename()` to
 * preserve `.mdx` overrides without round-tripping through `readMarkdown()`
 * when we only need the extension byte (not the full content).
 */
async function detectMarkdownExtension(
  dirHandle: FileSystemDirectoryHandle,
  id: string
): Promise<FileExtension | undefined> {
  for (const ext of ["md", "mdx"] as const) {
    try {
      await dirHandle.getFileHandle(`${id}.${ext}`);
      return ext;
    } catch (err) {
      if (isNotFoundError(err)) continue;
      if (isPermissionError(err))
        throw new FilesystemPermissionError("detectMarkdownExtension", err);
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
 * sidecar payload. Bundle ID is derived from the filename; the sidecar
 * carries the human-readable title (when it differs from the id) and the
 * file extension (when it's `mdx`). Metadata defaults are applied when
 * the sidecar is absent.
 *
 * The on-disk `.md`/`.mdx` is treated as the canonical target (Kriolu)
 * side per ADR-0012 P1. Source-only bundles are flattened to target-only
 * on FS roundtrip — this is a documented trade-off (see spec 035 FR-3).
 */
function reconstructBundle(
  id: string,
  markdownText: string,
  lastModified: number,
  extension: FileExtension,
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
      title: sidecar?.title ?? id,
      createdAt,
      updatedAt,
      targetLanguage: LANGUAGE.KRIOLU,
      dialect_preference: "general",
      fileExtension: sidecar?.fileExtension ?? extension,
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
    return reconstructBundle(
      id,
      md.text,
      md.lastModified,
      md.extension,
      sidecar
    );
  }

  async loadByPath(path: string): Promise<DocumentBundle | undefined> {
    // Reject malformed paths early — same invariants as readFile/writeFile.
    const { parents, leaf } = splitRelativePath(path);

    // Resolve the parent directory; missing dir → return undefined (matches
    // the "markdown is missing" contract). Permission errors surface as
    // FilesystemPermissionError via the existing resolveDirectory wrapping.
    let dir: FileSystemDirectoryHandle;
    try {
      dir = await resolveDirectory(this.dirHandle, parents, {
        create: false,
      });
    } catch (err) {
      if (isNotFoundError(err)) return undefined;
      throw err;
    }

    // Derive basename + canonical id from the leaf. readMarkdown probes
    // .md then .mdx, so passing the basename without extension matches the
    // existing root-level contract.
    const basename = leaf.replace(MD_RE, "");

    const md = await readMarkdown(dir, basename);
    if (!md) return undefined;

    const sidecar = await readSidecar(dir, basename);
    const bundle = reconstructBundle(
      basename,
      md.text,
      md.lastModified,
      md.extension,
      sidecar
    );

    // Wave B in-memory marker — must NOT round-trip through sidecar. The
    // serializer is structurally path-blind (sidecar.test.ts locks this).
    return { ...bundle, meta: { ...bundle.meta, path } };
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
    const ext: FileExtension = updated.meta.fileExtension ?? "md";
    const id = updated.meta.id;

    if (updated.meta.path) {
      // Path-aware branch — resolve the parent directory once and write
      // markdown + sidecar at the nested location. The path's extension is
      // informational; meta.fileExtension is authoritative for the on-disk
      // filename (mirrors the root-level reconstructBundle contract).
      const { parents } = splitRelativePath(updated.meta.path);
      const dir = await resolveDirectory(this.dirHandle, parents, {
        create: true,
      });

      await writeFile(dir, `${id}.${ext}`, markdown);

      if (sidecar) {
        await writeFile(
          dir,
          `${id}.papia.json`,
          JSON.stringify(sidecar, null, 2)
        );
      } else {
        await removeIfExists(dir, `${id}.papia.json`);
      }

      // If meta.fileExtension differs from the path-derived extension, drop
      // the stale on-disk file at the other extension so the directory isn't
      // left with both .md and .mdx for the same id.
      const leaf = updated.meta.path.split("/").pop() ?? "";
      const pathExt: FileExtension = /\.mdx$/i.test(leaf) ? "mdx" : "md";
      if (pathExt !== ext) {
        await removeIfExists(dir, `${id}.${pathExt}`);
      }
      return;
    }

    await writeFile(this.dirHandle, `${id}.${ext}`, markdown);

    if (sidecar) {
      await writeFile(
        this.dirHandle,
        `${id}.papia.json`,
        JSON.stringify(sidecar, null, 2)
      );
    } else {
      // Lazy-create boundary: previous saves may have left a sidecar; a
      // bundle with empty payload should not keep it around (FR-5 / T-10).
      await removeIfExists(this.dirHandle, `${id}.papia.json`);
    }
  }

  async delete(id: string, opts?: { path?: string }): Promise<void> {
    let dir: FileSystemDirectoryHandle;
    if (opts?.path) {
      try {
        dir = await resolveDirectory(
          this.dirHandle,
          splitRelativePath(opts.path).parents,
          { create: false }
        );
      } catch (err) {
        // Parent dir gone → delete is idempotent at the nested location too.
        if (isNotFoundError(err)) return;
        throw err;
      }
    } else {
      dir = this.dirHandle;
    }
    await removeIfExists(dir, `${id}.md`);
    await removeIfExists(dir, `${id}.mdx`);
    await removeIfExists(dir, `${id}.papia.json`);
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
        // FS = monolingual by construction (ADR-0023). Bilingual creation is
        // rejected at create() so every bundle on disk is single-pane. The
        // .papia.json sidecar never carried bundle.source either, so even legacy
        // FS bundles (created before ADR-0023) reload as monolingual.
        mode: "monolingual",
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

    // ADR-0023: FS-mode is monolingual-only. Bilingual round-trip would
    // require sidecar source-text persistence (rejected — see spec
    // 2026-06-03-mode-convert-and-fs-monolingual-design.md). Reject at the
    // adapter boundary so the StartChooser, page-level create flows, and
    // any future caller all hit the same error.
    if (source !== undefined) {
      throw new Error(
        "Bilingual documents are not supported in folder mode. " +
          "Switch to browser storage (the K logo → Storage menu)."
      );
    }

    const now = new Date().toISOString();

    // Title-derived slug becomes the on-disk filename (and the bundle id).
    // When the title is missing, slug-empty, or collides past the sanity
    // bound, we fall back to a nanoid — guarantees a unique filename
    // without an unbounded probe.
    const bundleId = await this.resolveCreateId(title);

    const isZeroArg = source === undefined && target === undefined;
    const hasSource = source !== undefined;
    const hasTarget = isZeroArg || target !== undefined;

    // W7 §10b — same explicit-mode contract as the IDB adapter (see
    // `idb-adapter.ts::create`). FS-mode users can also create through
    // the StartChooser, so the empty-source bilingual sentinel has to
    // produce a `mode: "bilingual"` bundle here too.
    const mode: "monolingual" | "bilingual" | undefined = hasSource
      ? "bilingual"
      : undefined;

    const bundle: DocumentBundle = {
      version: BUNDLE_VERSION,
      ...(mode && { mode }),
      meta: {
        id: bundleId,
        title: title ?? bundleId,
        createdAt: now,
        updatedAt: now,
        ...(hasSource && { sourceLanguage: LANGUAGE.ENGLISH }),
        ...(hasTarget && { targetLanguage: LANGUAGE.KRIOLU }),
        ...(input.provenance && { source: input.provenance }),
        dialect_preference: "general",
        fileExtension: "md",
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

  /**
   * Pick the bundle id at create() time. With a non-empty slug we probe
   * `slug`, `slug-2`, `slug-3`, … up to 99 before giving up and falling
   * back to a nanoid. Without a usable slug (no title or unsalvageable
   * input) we return a nanoid directly.
   */
  private async resolveCreateId(title: string | undefined): Promise<string> {
    const slug = title ? slugifyTitle(title) : "";
    if (!slug) return nanoid();

    if (!(await this.idExists(slug))) return slug;
    for (let n = 2; n <= 99; n++) {
      const candidate = `${slug}-${n}`;
      if (!(await this.idExists(candidate))) return candidate;
    }
    return nanoid();
  }

  /**
   * Returns true when any markdown file (`.md` or `.mdx`) exists at this
   * id in the project root. Used by `create()`'s collision loop and
   * `rename()`'s pre-flight check.
   */
  private async idExists(id: string): Promise<boolean> {
    return (await detectMarkdownExtension(this.dirHandle, id)) !== undefined;
  }

  async rename(
    oldId: string,
    newTitle: string,
    opts?: { path?: string }
  ): Promise<{ newId: string; newPath: string | null }> {
    const newId = slugifyTitle(newTitle);
    if (!newId) {
      throw new Error("Title produces empty slug");
    }
    if (newTitle.includes("/")) {
      throw new Error("Cross-directory rename is not supported");
    }

    if (opts?.path) {
      const { parents } = splitRelativePath(opts.path);
      const dir = await resolveDirectory(this.dirHandle, parents, {
        create: false,
      });
      const ext = await detectMarkdownExtension(dir, oldId);
      if (ext === undefined) {
        throw new Error(`Cannot rename: no markdown file at "${opts.path}"`);
      }

      const bundle = await this.loadByPath(opts.path);
      if (!bundle) {
        throw new Error(`Cannot rename: bundle at "${opts.path}" not found`);
      }

      const parentDir = parents.join("/");
      const buildPath = (id: string, e: FileExtension): string =>
        parentDir ? `${parentDir}/${id}.${e}` : `${id}.${e}`;

      // Same-id at depth: pure title update via save() at the same path.
      if (newId === oldId) {
        const updated: DocumentBundle = {
          ...bundle,
          meta: {
            ...bundle.meta,
            title: newTitle,
            fileExtension: ext,
            path: buildPath(newId, ext),
          },
        };
        await this.save(updated);
        return { newId, newPath: buildPath(newId, ext) };
      }

      // Same-directory collision check only.
      if ((await detectMarkdownExtension(dir, newId)) !== undefined) {
        throw new FileExistsError(newId);
      }

      const newPath = buildPath(newId, ext);
      const renamed: DocumentBundle = {
        ...bundle,
        meta: {
          ...bundle.meta,
          id: newId,
          title: newTitle,
          fileExtension: ext,
          path: newPath,
        },
      };
      // Two-phase: save() writes new files at the nested location, then we
      // remove the old leaves in the same directory.
      await this.save(renamed);
      await removeIfExists(dir, `${oldId}.md`);
      await removeIfExists(dir, `${oldId}.mdx`);
      await removeIfExists(dir, `${oldId}.papia.json`);

      return { newId, newPath };
    }

    const ext = await detectMarkdownExtension(this.dirHandle, oldId);
    if (ext === undefined) {
      throw new Error(`Cannot rename: no markdown file for id "${oldId}"`);
    }

    const bundle = await this.load(oldId);
    if (!bundle) {
      throw new Error(`Cannot rename: bundle "${oldId}" not found`);
    }

    // Same-id rename is a pure title update — skip the move dance and
    // resave so the sidecar picks up the new title.
    if (newId === oldId) {
      const updated: DocumentBundle = {
        ...bundle,
        meta: { ...bundle.meta, title: newTitle, fileExtension: ext },
      };
      await this.save(updated);
      return { newId, newPath: `${newId}.${ext}` };
    }

    if (await this.idExists(newId)) {
      throw new FileExistsError(newId);
    }

    // Two-phase: write new, then delete old. An aborted rename leaves
    // the original files untouched rather than dropping content. The
    // sidecar lives inside the bundle's meta so save() handles it.
    const renamed: DocumentBundle = {
      ...bundle,
      meta: {
        ...bundle.meta,
        id: newId,
        title: newTitle,
        fileExtension: ext,
      },
    };
    await this.save(renamed);

    await removeIfExists(this.dirHandle, `${oldId}.md`);
    await removeIfExists(this.dirHandle, `${oldId}.mdx`);
    await removeIfExists(this.dirHandle, `${oldId}.papia.json`);

    return { newId, newPath: `${newId}.${ext}` };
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
