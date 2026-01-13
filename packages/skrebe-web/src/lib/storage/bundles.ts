import { nanoid } from 'nanoid';
import { db } from './db';
import { BUNDLE_VERSION, LANGUAGE } from '@papia-asr/text-core';
import type { DocumentBundle, GlossaryEntry, ReviewEvent } from '@papia-asr/text-core';

/**
 * Sample glossary for testing and demonstration purposes.
 *
 * This glossary is included in new bundles to demonstrate the glossary
 * enforcement feature (Phase 7 - User Story 5). It shows how the three
 * glossary policies work:
 *
 * - `must`: Error if required translation is missing (hello → oi)
 * - `should`: Warning if non-preferred translation used (but → ma preferred over mas)
 * - `avoid`: Error if forbidden term appears in target (proibido)
 *
 * TODO: Replace with user-managed glossary when Glossary Management UI is built.
 * See: specs/001-trust-guards/spec.md (User Story 5)
 */
const SAMPLE_GLOSSARY: GlossaryEntry[] = [
  {
    id: 'sample-must-hello',
    source: 'hello',
    targets: ['oi'],
    policy: 'must',
    notes: 'Standard greeting - must use "oi" in Kriolu',
  },
  {
    id: 'sample-should-but',
    source: 'but',
    targets: ['ma', 'mas'],
    policy: 'should',
    notes: 'Prefer "ma" (Sotavento) over "mas" (Portuguese influence)',
  },
  {
    id: 'sample-avoid-proibido',
    source: '',
    targets: ['proibido'],
    policy: 'avoid',
    notes: 'Avoid Portuguese "proibido", use Kriolu alternatives',
  },
];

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
    },
    source: { text: '' },
    target: { text: '' },
    reviewLog: [
      {
        id: nanoid(),
        type: 'created',
        timestamp: now,
      },
    ],
    versions: [],
    // Include sample glossary for testing glossary enforcement feature
    // See SAMPLE_GLOSSARY definition above for policy explanations
    glossary: SAMPLE_GLOSSARY,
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
export async function loadBundle(id: string): Promise<DocumentBundle | undefined> {
  return await db.bundles.get(id);
}

// List all bundles (id, title, updatedAt) sorted by most recent
export async function listBundles(): Promise<Array<{
  id: string;
  title: string;
  updatedAt: string;
}>> {
  const bundles = await db.bundles.toArray();
  return bundles
    .map(b => ({
      id: b.meta.id,
      title: b.meta.title,
      updatedAt: b.meta.updatedAt,
    }))
    .sort((a, b) =>
      new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
    );
}

// Delete bundle by ID
export async function deleteBundle(id: string): Promise<void> {
  await db.bundles.delete(id);
}

// List all bundles with source preview for card display
export async function listBundlesWithPreview(): Promise<Array<{
  id: string;
  title: string;
  updatedAt: string;
  sourcePreview?: string;
}>> {
  const bundles = await db.bundles.toArray();
  return bundles
    .map(b => ({
      id: b.meta.id,
      title: b.meta.title,
      updatedAt: b.meta.updatedAt,
      sourcePreview: b.source.text
        ? b.source.text.replace(/[#*`]/g, '').slice(0, 100)
        : undefined,
    }))
    .sort((a, b) =>
      new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
    );
}

// Helper to add a review event immutably
export function addReviewEvent(
  bundle: DocumentBundle,
  event: Omit<ReviewEvent, 'id' | 'timestamp'>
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
