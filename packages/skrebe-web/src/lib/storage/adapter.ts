import type { DocumentBundle, ReviewEvent } from "@papia/text-core";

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
}

/**
 * Input for creating a new bundle.
 * Zero-arg defaults to a Kriolu-only single-pane bundle (matches `createBundle()`).
 */
export interface CreateBundleInput {
  source?: string;
  target?: string;
  title?: string;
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
   * Persist a bundle. Bumps `meta.updatedAt` to now (ISO 8601).
   * Overwrites any existing record with the same ID.
   */
  save(bundle: DocumentBundle): Promise<void>;

  /**
   * Delete a bundle by ID. No-op if the bundle does not exist.
   * Implementations also remove any sibling sidecar files where applicable.
   */
  delete(id: string): Promise<void>;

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
}
