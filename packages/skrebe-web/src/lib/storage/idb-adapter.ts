import { nanoid } from "nanoid";
import {
  BUNDLE_VERSION,
  LANGUAGE,
  getBundleMode,
  migrateBundle,
  slugifyTitle,
} from "@papia/text-core";
import type { DocumentBundle, ReviewEvent } from "@papia/text-core";
import type {
  BundlePreview,
  CreateBundleInput,
  FileNode,
  FileStat,
  ListOptions,
  StorageAdapter,
} from "./adapter";
import { FileExistsError, NotSupportedError } from "./adapter";
import { db, type BundleDatabase, type BundleRecord } from "./db";

/**
 * Dexie-backed `StorageAdapter`. Wraps the existing `BundleDatabase`
 * singleton; behavior is byte-identical to the previous module-level
 * functions in `bundles.ts` (which now delegate here).
 */
export class IndexedDBStorageAdapter implements StorageAdapter {
  private readonly db: BundleDatabase;

  constructor(database: BundleDatabase = db) {
    this.db = database;
  }

  async list(opts?: ListOptions): Promise<string[]> {
    const records = await this.db.bundles.toArray();
    return records.filter((b) => isVisible(b, opts)).map((b) => b.meta.id);
  }

  async load(id: string): Promise<DocumentBundle | undefined> {
    const raw = await this.db.bundles.get(id);
    if (!raw) return undefined;
    const migrated = migrateBundle(raw) as DocumentBundle;
    if (migrated.version !== raw.version) {
      // Preserve adapter-only fields (e.g., `archived`) across version bumps.
      const archived = raw.archived;
      const record: BundleRecord =
        archived === undefined ? migrated : { ...migrated, archived };
      await this.db.bundles.put(record);
    }
    return migrated;
  }

  async loadByPath(_path: string): Promise<DocumentBundle | undefined> {
    throw new NotSupportedError("loadByPath", "idb");
  }

  async save(bundle: DocumentBundle): Promise<void> {
    const existing = await this.db.bundles.get(bundle.meta.id);
    const archived = existing?.archived;
    const updated: BundleRecord = {
      ...bundle,
      meta: {
        ...bundle.meta,
        updatedAt: new Date().toISOString(),
      },
      ...(archived !== undefined && { archived }),
    };
    await this.db.bundles.put(updated);
  }

  async delete(
    id: string,
    // IDB has no concept of paths; `opts.path` is silently ignored to keep
    // the call shape uniform with the FS adapter.
    _opts?: { path?: string }
  ): Promise<void> {
    await this.db.bundles.delete(id);
  }

  /**
   * Rename a bundle: update its `meta.id` (slug-derived from `newTitle`)
   * and `meta.title` atomically. The Dexie primary key is `meta.id` so a
   * "rename" is really a put-under-new-key plus a delete-of-old-key — both
   * inside a single read-write transaction so a crash mid-rename can't leave
   * two records or zero records.
   *
   * Note: TM entries reference the bundle by `bundleId` (see
   * `translation-memory.ts`). Updating those references is deferred to a
   * follow-up — IDB-mode users hit this path rarely (filesystem mode is
   * the common path for renames, and this method exists primarily for
   * adapter parity). FS mode does not have this dangling-reference issue.
   */
  async rename(
    oldId: string,
    newTitle: string,
    // IDB has no concept of paths; `opts.path` is silently ignored to keep
    // the call shape uniform with the FS adapter.
    _opts?: { path?: string }
  ): Promise<{ newId: string; newPath: string | null }> {
    const slug = slugifyTitle(newTitle);
    // Fall back to the existing id when the slug is unsalvageable rather
    // than rejecting — IDB has no on-disk filename so there's no UX
    // pressure to refuse, and keeping the title-update path working is
    // the more useful behavior.
    const newId = slug || oldId;

    if (newId === oldId) {
      const existing = await this.db.bundles.get(oldId);
      if (!existing) {
        throw new Error(`Cannot rename: bundle "${oldId}" not found`);
      }
      const updated = {
        ...existing,
        meta: { ...existing.meta, title: newTitle },
      };
      await this.db.bundles.put(updated);
      return { newId, newPath: null };
    }

    await this.db.transaction("rw", this.db.bundles, async () => {
      const existing = await this.db.bundles.get(oldId);
      if (!existing) {
        throw new Error(`Cannot rename: bundle "${oldId}" not found`);
      }
      const collision = await this.db.bundles.get(newId);
      if (collision) {
        throw new FileExistsError(newId);
      }
      const renamed = {
        ...existing,
        meta: { ...existing.meta, id: newId, title: newTitle },
      };
      await this.db.bundles.put(renamed);
      await this.db.bundles.delete(oldId);
    });

    return { newId, newPath: null };
  }

  async listWithPreview(opts?: ListOptions): Promise<BundlePreview[]> {
    const bundles = await this.db.bundles.toArray();
    return bundles
      .filter((b) => isVisible(b, opts))
      .map((b) => {
        const previewText = b.source?.text || b.target?.text;
        return {
          id: b.meta.id,
          title: b.meta.title,
          updatedAt: b.meta.updatedAt,
          sourcePreview: previewText
            ? previewText.replace(/[#*`]/g, "").slice(0, 100)
            : undefined,
          // W1 / audit-E5: surface mode so the home draft cards can chip
          // it without round-tripping through `adapter.load()` per card.
          mode: getBundleMode(b),
        };
      })
      .sort((a, b) => {
        const diff =
          new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
        return diff !== 0 ? diff : a.id.localeCompare(b.id);
      });
  }

  /**
   * Flip the `archived` flag on a bundle without mutating its content.
   * Used by the IDB→FS migration flow (FR-6 / AC-6.3): set `archived = true`
   * after a successful FS write so the IDB record stays as a backup but is
   * hidden from default list views.
   *
   * No-op if the bundle does not exist.
   */
  async setArchived(id: string, archived: boolean): Promise<void> {
    const existing = await this.db.bundles.get(id);
    if (!existing) return;
    await this.db.bundles.put({ ...existing, archived });
  }

  async create(input: CreateBundleInput = {}): Promise<DocumentBundle> {
    const { source, target, title = "Untitled Document" } = input;
    const now = new Date().toISOString();
    const bundleId = nanoid();

    const isZeroArg = source === undefined && target === undefined;
    const hasSource = source !== undefined;
    const hasTarget = isZeroArg || target !== undefined;

    // W7 §10b — the StartChooser creates bilingual bundles by passing
    // `source: ""`. The derivation in `getBundleMode()` treats an empty
    // string as monolingual (a blank source pane can't be meaningfully
    // proofread *against*), so persist an explicit `mode` on creation
    // — the explicit field wins, and the curator's intent is preserved
    // even before they've typed anything into the source pane.
    const mode: "monolingual" | "bilingual" | undefined = hasSource
      ? "bilingual"
      : undefined;

    const bundle: DocumentBundle = {
      version: BUNDLE_VERSION,
      ...(mode && { mode }),
      meta: {
        id: bundleId,
        title,
        createdAt: now,
        updatedAt: now,
        ...(hasSource && { sourceLanguage: LANGUAGE.ENGLISH }),
        ...(hasTarget && { targetLanguage: LANGUAGE.KRIOLU }),
        ...(input.provenance && { source: input.provenance }),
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

    await this.db.bundles.add(bundle);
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

  // File-CRUD methods are unsupported in IDB mode. Marked `async` so the
  // throw becomes a rejected promise — call sites that wrap the call in
  // `.catch()` (e.g. snapshot effect in editor/[id]/page.tsx) handle it as
  // a soft failure rather than a runtime crash. Path / content are
  // surfaced in the error message so stray call sites show up legibly.
  async listFiles(): Promise<FileNode[]> {
    throw new NotSupportedError("listFiles", "idb");
  }

  async readFile(path: string): Promise<string> {
    throw new NotSupportedError(`readFile(${JSON.stringify(path)})`, "idb");
  }

  async writeFile(path: string, contents: string): Promise<void> {
    void contents;
    throw new NotSupportedError(`writeFile(${JSON.stringify(path)})`, "idb");
  }

  async statFile(path: string): Promise<FileStat> {
    throw new NotSupportedError(`statFile(${JSON.stringify(path)})`, "idb");
  }
}

/** Default adapter instance backed by the shared `db` singleton. */
export const defaultIndexedDBAdapter: IndexedDBStorageAdapter =
  new IndexedDBStorageAdapter();

function isVisible(record: BundleRecord, opts?: ListOptions): boolean {
  if (opts?.includeArchived === true) return true;
  return record.archived !== true;
}
