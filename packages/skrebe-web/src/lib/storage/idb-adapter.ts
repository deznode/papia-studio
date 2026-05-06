import { nanoid } from "nanoid";
import { BUNDLE_VERSION, LANGUAGE, migrateBundle } from "@papia/text-core";
import type { DocumentBundle, ReviewEvent } from "@papia/text-core";
import type {
  BundlePreview,
  CreateBundleInput,
  FileNode,
  FileStat,
  ListOptions,
  StorageAdapter,
} from "./adapter";
import { NotSupportedError } from "./adapter";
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

  async delete(id: string): Promise<void> {
    await this.db.bundles.delete(id);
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

    const bundle: DocumentBundle = {
      version: BUNDLE_VERSION,
      meta: {
        id: bundleId,
        title,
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

  // File-CRUD methods are unsupported in IDB mode. The UI mode-gates the
  // `<FileTree/>` consumer to FS mode only — reaching one of these is a
  // programming error, hence the named throw rather than a silent no-op.
  // Path / content are surfaced in the error message so a stray call site
  // shows up legibly in production logs.

  listFiles(): Promise<FileNode[]> {
    throw new NotSupportedError("listFiles", "idb");
  }

  readFile(path: string): Promise<string> {
    throw new NotSupportedError(`readFile(${JSON.stringify(path)})`, "idb");
  }

  writeFile(path: string, contents: string): Promise<void> {
    void contents;
    throw new NotSupportedError(`writeFile(${JSON.stringify(path)})`, "idb");
  }

  statFile(path: string): Promise<FileStat> {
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
