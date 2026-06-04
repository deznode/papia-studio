import type { DocumentBundle, ReviewEvent } from "@papia/text-core";

/**
 * Thrown by `StorageAdapter` methods that are not implemented for the active
 * storage backend (e.g. file CRUD on the IDB adapter). The UI mode-gates these
 * call sites, so reaching one is a programming error — the message names the
 * method and the offending mode so the violation is easy to spot in logs.
 */
export class NotSupportedError extends Error {
  override readonly name = "NotSupportedError";
  constructor(method: string, mode: string) {
    super(`StorageAdapter.${method}() is not supported in ${mode} mode`);
  }
}

/**
 * Thrown by `StorageAdapter.rename()` when the target id is already in
 * use (FS mode: a file with the new slug exists; IDB mode: a bundle
 * with that id is already in the store). The UI surfaces this as an
 * inline error and reverts the title input to its previous value.
 */
export class FileExistsError extends Error {
  override readonly name = "FileExistsError";
  constructor(public readonly id: string) {
    super(`A file with id "${id}" already exists`);
  }
}

/**
 * Single entry in a project file listing.
 *
 * Paths are POSIX-style and relative to the project root (the granted
 * `FileSystemDirectoryHandle`). Directories carry a `children` array; files
 * leave it undefined. Only `.md` / `.mdx` leaves are surfaced — see
 * `StorageAdapter.listFiles()`.
 */
export interface FileNode {
  /** POSIX-style relative path from the project root, e.g. `drafts/lesson-01.md`. */
  path: string;
  /** Last path segment, e.g. `lesson-01.md`. */
  name: string;
  /** `"file"` for `.md`/`.mdx` leaves; `"directory"` for non-empty parents. */
  kind: "file" | "directory";
  /** Sorted directory contents. Files have `children: undefined`. */
  children?: FileNode[];
}

/**
 * Lightweight bundle preview for list views (cards, search).
 * Mirrors the return shape of the existing `listBundlesWithPreview()` function.
 */
export interface BundlePreview {
  id: string;
  title: string;
  updatedAt: string;
  /** First ~100 chars of source (preferred) or target text, with markdown stripped. */
  sourcePreview?: string;
  /**
   * Spec 050 refactor / W1 — drives the draft-card mode chip on the
   * Skrebe home (audit E5). Adapters populate this so the home doesn't
   * need to load each bundle to detect mode. IDB derives via
   * `getBundleMode()`; FS defaults to `monolingual` (single `.md` file).
   */
  mode?: import("@papia/text-core").BundleMode;
}

/**
 * Input for creating a new bundle.
 * Zero-arg defaults to a Kriolu-only single-pane bundle (matches `createBundle()`).
 */
export interface CreateBundleInput {
  source?: string;
  target?: string;
  title?: string;
  /**
   * Optional provenance written through to `meta.source`. Currently the only
   * value is `"asr"` (set by the Papia transcript handoff). Widen the union
   * if more provenance kinds emerge.
   */
  provenance?: "asr";
}

/**
 * Optional list filter. `includeArchived: true` returns archived bundles too.
 * Only meaningful for `IndexedDBStorageAdapter`; the FS adapter has no
 * archive concept and ignores the option.
 */
export interface ListOptions {
  includeArchived?: boolean;
}

/**
 * Storage seam for `DocumentBundle` CRUD.
 *
 * Two implementations are interchangeable at runtime via `StorageModeProvider`:
 * - `IndexedDBStorageAdapter` — Dexie-backed, browser-storage default
 * - `FilesystemStorageAdapter` — File System Access API, Chromium-only
 *
 * All methods are async to keep the interface uniform across both backends.
 */
export interface StorageAdapter {
  /**
   * List all bundle IDs known to this adapter.
   * Order is unspecified; callers that need sorted results should use
   * `listWithPreview()` instead. Archived bundles are excluded by default
   * (IDB-mode only — see `ListOptions`).
   */
  list(opts?: ListOptions): Promise<string[]>;

  /**
   * Load a bundle by ID. Resolves to `undefined` when the bundle is not found.
   * Implementations apply `migrateBundle()` so older versions are upgraded
   * transparently and (for stateful backends) persisted back.
   */
  load(id: string): Promise<DocumentBundle | undefined>;

  /**
   * Load a bundle by workspace-relative POSIX path. Resolves the markdown
   * file at `path` and the colocated `<dir>/<basename>.papia.json` sidecar
   * (if any), and reconstructs a `DocumentBundle` with `meta.id` set to the
   * basename without extension and `meta.path` set to the input path.
   *
   * The presence of `meta.path` on the returned bundle is the in-memory
   * marker that downstream `save()` / `delete()` / `rename()` calls branch
   * on to operate at the nested location.
   *
   * Returns `undefined` when the markdown file does not exist. Throws
   * `FilesystemPermissionError` on permission failures at any directory
   * level. Rejects absolute paths and `..` segments via the existing
   * `splitRelativePath` invariants (surfaced as `Error`).
   *
   * IDB-mode adapters throw `NotSupportedError`.
   */
  loadByPath(path: string): Promise<DocumentBundle | undefined>;

  /**
   * Persist a bundle. Bumps `meta.updatedAt` to now (ISO 8601).
   * Overwrites any existing record with the same ID.
   */
  save(bundle: DocumentBundle): Promise<void>;

  /**
   * Delete a bundle by ID. No-op if the bundle does not exist.
   * Implementations also remove any sibling sidecar files where applicable.
   *
   * In FS mode, when `opts.path` is set, the markdown + sidecar are removed
   * from that path's parent directory. When `opts.path` is absent, the
   * operation targets the workspace root (legacy behavior). IDB mode
   * ignores `opts.path`.
   */
  delete(id: string, opts?: { path?: string }): Promise<void>;

  /**
   * Rename a bundle's stable id and human-readable title atomically.
   *
   * In FS mode this moves `<oldId>.<ext>` and any sibling
   * `<oldId>.papia.json` to `<newId>.<ext>` / `<newId>.papia.json`,
   * preserving the original extension (`md` or `mdx`). In IDB mode this
   * is a metadata-only update — the new id replaces the old key in the
   * Dexie store. Returns the new id (slug-derived from `newTitle`) and,
   * in FS mode, the new on-disk relative path so callers can update the
   * `?file=` URL param. `newPath` is `null` in IDB mode.
   *
   * Throws `FileExistsError` when the target id already exists. Throws
   * a generic `Error` when `newTitle` produces an empty slug. Original
   * files are untouched on either failure path so the UI can revert
   * cleanly.
   *
   * In FS mode, when `opts.path` is set, the rename happens within the
   * containing directory; the new id slot is checked for collisions in
   * the same directory only. `newPath` reflects the new POSIX path at
   * the same depth. Cross-directory renames are rejected (titles
   * containing `/`).
   */
  rename(
    oldId: string,
    newTitle: string,
    opts?: { path?: string }
  ): Promise<{ newId: string; newPath: string | null }>;

  /**
   * List all bundles with a short content preview, sorted by `updatedAt` desc.
   * Used by the home page card grid. Archived bundles are excluded by default
   * (IDB-mode only — see `ListOptions`).
   */
  listWithPreview(opts?: ListOptions): Promise<BundlePreview[]>;

  /**
   * Create a new bundle with a generated ID and persist it.
   * Returns the freshly created bundle.
   */
  create(input?: CreateBundleInput): Promise<DocumentBundle>;

  /**
   * Append a review event to a bundle's `reviewLog` and persist.
   * Throws if the bundle does not exist. The pure helper
   * `addReviewEvent(bundle, event)` exported from `bundles.ts` remains the
   * preferred path for in-memory React state mutation; this method is for
   * adapters/callers that want load-modify-save in one step.
   */
  addReviewEvent(
    id: string,
    event: Omit<ReviewEvent, "id" | "timestamp">
  ): Promise<void>;

  /**
   * Recursively enumerate `.md` / `.mdx` files within the project root.
   *
   * Returns a nested tree where directories carry sorted `children`; files are
   * leaves. Non-markdown entries are filtered out (image assets, configs, dot
   * directories). Empty directories are omitted from the result.
   *
   * IDB-mode adapters throw `NotSupportedError` — the UI mode-gates the
   * `<FileTree/>` consumer.
   */
  listFiles(): Promise<FileNode[]>;

  /**
   * Read raw text from a file, addressed by POSIX-style relative path.
   *
   * Path is resolved against the project root. Throws `NotFoundError` (or its
   * platform equivalent wrapped in `FilesystemPermissionError` / similar)
   * when the file does not exist; callers should treat absence as a domain
   * error, not as empty content.
   *
   * IDB-mode adapters throw `NotSupportedError`.
   */
  readFile(path: string): Promise<string>;

  /**
   * Write raw text to a file, addressed by POSIX-style relative path.
   *
   * Intermediate directories are created on demand (`mkdir -p` semantics) so
   * autosave call sites can write `drafts/lesson-01.md` without first ensuring
   * the `drafts/` parent exists. Existing content is overwritten atomically
   * via the platform's swap-file mechanism.
   *
   * IDB-mode adapters throw `NotSupportedError`.
   */
  writeFile(path: string, contents: string): Promise<void>;

  /**
   * Stat a file, returning its last-modified time as a millisecond timestamp.
   *
   * Used by external-edit conflict detection (spec 036 §Read-on-load + write-back):
   * the editor snapshots `mtime` on initial read, re-stats on autosave flush,
   * and surfaces a non-blocking toast when the value changes mid-session.
   * Throws `NotFoundError` (or its FS-adapter equivalent) when the file does
   * not exist; callers treat that as "no conflict possible yet".
   *
   * IDB-mode adapters throw `NotSupportedError`.
   */
  statFile(path: string): Promise<FileStat>;
}

/**
 * Filesystem stat result. Currently only carries `mtime` (in ms since epoch);
 * size / kind / etc. can be added later if a use case appears.
 */
export interface FileStat {
  /** Last-modified time as a millisecond Unix timestamp. */
  mtime: number;
}
