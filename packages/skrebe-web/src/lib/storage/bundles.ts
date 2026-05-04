import { nanoid } from "nanoid";
import { db } from "./db";
import { BUNDLE_VERSION, LANGUAGE, migrateBundle } from "@papia/text-core";
import type { DocumentBundle, ReviewEvent } from "@papia/text-core";

interface CreateBundleInput {
  source?: string;
  target?: string;
  title?: string;
}

// Create a new bundle with generated ID.
// Zero-arg defaults to a Kriolu-only single-pane bundle (the dominant
// "greenfield Kriolu writing" case). Pass explicit `source`/`target` to opt
// into bilingual or English-only. Sides not requested are omitted entirely so
// validation can distinguish absent from empty.
export async function createBundle(
  input: CreateBundleInput = {}
): Promise<DocumentBundle> {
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

  await db.bundles.add(bundle);
  return bundle;
}

// Save bundle to IndexedDB (updates updatedAt)
export async function saveBundle(bundle: DocumentBundle): Promise<void> {
  const updated = {
    ...bundle,
    meta: {
      ...bundle.meta,
      updatedAt: new Date().toISOString(),
    },
  };
  await db.bundles.put(updated);
}

// Load bundle by ID. Migrates pre-v0.3 records to the current bundle version
// and writes the upgraded record back to Dexie so on-disk state stays in sync
// (the schema-bump path doesn't run because v0.2 → v0.3 is a record-shape
// change, not a Dexie-store change).
export async function loadBundle(
  id: string
): Promise<DocumentBundle | undefined> {
  const raw = await db.bundles.get(id);
  if (!raw) return undefined;
  const migrated = migrateBundle(raw) as DocumentBundle;
  if (migrated.version !== raw.version) {
    await db.bundles.put(migrated);
  }
  return migrated;
}

// List all bundles (id, title, updatedAt) sorted by most recent
export async function listBundles(): Promise<
  Array<{
    id: string;
    title: string;
    updatedAt: string;
  }>
> {
  const bundles = await db.bundles.toArray();
  return bundles
    .map((b) => ({
      id: b.meta.id,
      title: b.meta.title,
      updatedAt: b.meta.updatedAt,
    }))
    .sort(
      (a, b) =>
        new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
    );
}

// Delete bundle by ID
export async function deleteBundle(id: string): Promise<void> {
  await db.bundles.delete(id);
}

// List all bundles with content preview for card display.
// Prefers source text (English) when present; falls back to target text (Kriolu)
// so target-only bundles still get a preview snippet and remain searchable by body.
export async function listBundlesWithPreview(): Promise<
  Array<{
    id: string;
    title: string;
    updatedAt: string;
    sourcePreview?: string;
  }>
> {
  const bundles = await db.bundles.toArray();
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

// Helper to add a review event immutably
export function addReviewEvent(
  bundle: DocumentBundle,
  event: Omit<ReviewEvent, "id" | "timestamp">
): DocumentBundle {
  return {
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
}
