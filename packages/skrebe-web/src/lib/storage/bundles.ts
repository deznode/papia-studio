import { nanoid } from "nanoid";
import type { DocumentBundle, ReviewEvent } from "@papia/text-core";
import type { BundlePreview, CreateBundleInput } from "./adapter";
import { defaultIndexedDBAdapter } from "./idb-adapter";

// Module-level wrappers around the default IndexedDB adapter.
// Preserved verbatim so existing call sites that haven't migrated to
// `useStorageAdapter()` keep working with no behavior change.

export async function createBundle(
  input: CreateBundleInput = {}
): Promise<DocumentBundle> {
  return defaultIndexedDBAdapter.create(input);
}

export async function saveBundle(bundle: DocumentBundle): Promise<void> {
  await defaultIndexedDBAdapter.save(bundle);
}

export async function loadBundle(
  id: string
): Promise<DocumentBundle | undefined> {
  return defaultIndexedDBAdapter.load(id);
}

// Legacy preview-less list. Returns id/title/updatedAt only, sorted desc.
// Kept for callers that don't need previews; new code should prefer
// `listBundlesWithPreview()` or `adapter.listWithPreview()`.
export async function listBundles(): Promise<
  Array<{
    id: string;
    title: string;
    updatedAt: string;
  }>
> {
  const bundles = await defaultIndexedDBAdapter.listWithPreview();
  return bundles.map(({ id, title, updatedAt }) => ({ id, title, updatedAt }));
}

export async function deleteBundle(id: string): Promise<void> {
  await defaultIndexedDBAdapter.delete(id);
}

export async function listBundlesWithPreview(): Promise<BundlePreview[]> {
  return defaultIndexedDBAdapter.listWithPreview();
}

/**
 * Pure helper: returns a new bundle with a review event appended.
 * Does NOT touch storage — callers that want load+modify+save should use
 * `adapter.addReviewEvent(id, event)` instead.
 */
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
