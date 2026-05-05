import { nanoid } from "nanoid";
import { BUNDLE_VERSION, LANGUAGE, migrateBundle } from "@papia/text-core";
import type { DocumentBundle, ReviewEvent } from "@papia/text-core";
import type {
  BundlePreview,
  CreateBundleInput,
  StorageAdapter,
} from "./adapter";
import { db, type BundleDatabase } from "./db";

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

  async list(): Promise<string[]> {
    const records = await this.db.bundles.toArray();
    return records.map((b) => b.meta.id);
  }

  async load(id: string): Promise<DocumentBundle | undefined> {
    const raw = await this.db.bundles.get(id);
    if (!raw) return undefined;
    const migrated = migrateBundle(raw) as DocumentBundle;
    if (migrated.version !== raw.version) {
      await this.db.bundles.put(migrated);
    }
    return migrated;
  }

  async save(bundle: DocumentBundle): Promise<void> {
    const updated: DocumentBundle = {
      ...bundle,
      meta: {
        ...bundle.meta,
        updatedAt: new Date().toISOString(),
      },
    };
    await this.db.bundles.put(updated);
  }

  async delete(id: string): Promise<void> {
    await this.db.bundles.delete(id);
  }

  async listWithPreview(): Promise<BundlePreview[]> {
    const bundles = await this.db.bundles.toArray();
    return bundles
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
}

/** Default adapter instance backed by the shared `db` singleton. */
export const defaultIndexedDBAdapter: StorageAdapter =
  new IndexedDBStorageAdapter();
