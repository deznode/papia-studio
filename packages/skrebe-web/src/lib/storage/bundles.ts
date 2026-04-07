import { nanoid } from "nanoid";
import { db } from "./db";
import { BUNDLE_VERSION, LANGUAGE } from "@papia/text-core";
import type { DocumentBundle, ReviewEvent } from "@papia/text-core";

// Create a new bundle with generated ID
export async function createBundle(title: string): Promise<DocumentBundle> {
  const now = new Date().toISOString();
  const bundleId = nanoid();

  const bundle: DocumentBundle = {
    version: BUNDLE_VERSION,
    meta: {
      id: bundleId,
      title,
      createdAt: now,
      updatedAt: now,
      sourceLanguage: LANGUAGE.ENGLISH,
      targetLanguage: LANGUAGE.KRIOLU,
      dialect_preference: "general",
    },
    source: { text: "" },
    target: { text: "" },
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

// Load bundle by ID
export async function loadBundle(
  id: string
): Promise<DocumentBundle | undefined> {
  return await db.bundles.get(id);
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

// List all bundles with source preview for card display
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
    .map((b) => ({
      id: b.meta.id,
      title: b.meta.title,
      updatedAt: b.meta.updatedAt,
      sourcePreview: b.source.text
        ? b.source.text.replace(/[#*`]/g, "").slice(0, 100)
        : undefined,
    }))
    .sort(
      (a, b) =>
        new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
    );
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
