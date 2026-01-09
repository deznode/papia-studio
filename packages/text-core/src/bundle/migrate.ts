/**
 * Bundle migration utilities
 */

import type { DocumentBundle } from './types';
import { BUNDLE_VERSION } from './constants';

/**
 * Legacy v0.1 bundle format (flat content field)
 */
interface BundleV01 {
  version?: string;
  meta: {
    id: string;
    title: string;
    createdAt: string;
    updatedAt: string;
    source?: string;
    language?: string;
  };
  content: {
    text: string;
    segments?: Array<{
      text: string;
      start?: number;
      end?: number;
      confidence?: number;
    }>;
  };
  annotations?: unknown[];
  glossary?: unknown[];
}

/**
 * Migrate a bundle from any version to the current schema (v0.2)
 *
 * @param bundle - Raw bundle object to migrate
 * @returns Migrated DocumentBundle v0.2
 * @throws Error if bundle format is invalid or unsupported
 */
export function migrateBundle(bundle: unknown): DocumentBundle {
  if (!bundle || typeof bundle !== 'object') {
    throw new Error('Invalid bundle: expected object');
  }

  const raw = bundle as Record<string, unknown>;

  // Check version
  const version = raw.version as string | undefined;

  // Handle v0.1 or missing version (assume v0.1)
  if (!version || version === '1.0.0' || version.startsWith('0.1')) {
    return migrateFromV01(raw as unknown as BundleV01);
  }

  // Handle v0.2 (current version, no migration needed)
  if (version === '0.2') {
    return bundle as DocumentBundle;
  }

  throw new Error(`Unsupported bundle version: ${version}`);
}

/**
 * Migrate from v0.1 (flat content) to v0.2 (source/target split)
 */
function migrateFromV01(bundle: BundleV01): DocumentBundle {
  const { meta, content, annotations, glossary } = bundle;

  if (!meta || !content) {
    throw new Error('Invalid v0.1 bundle: missing meta or content');
  }

  // Determine language from meta (legacy used single "language" field)
  const isKriolu = meta.language === 'kea';

  // Add segment IDs if segments exist
  const segments = content.segments?.map((seg, i) => ({
    ...seg,
    id: `seg-${i}`,
  }));

  // Create source and target content
  const sourceContent = {
    text: isKriolu ? '' : content.text,
    segments: isKriolu ? undefined : segments,
  };

  const targetContent = {
    text: isKriolu ? content.text : '',
    segments: isKriolu ? segments : undefined,
  };

  return {
    version: BUNDLE_VERSION,
    meta: {
      ...meta,
      sourceLanguage: isKriolu ? undefined : meta.language,
      targetLanguage: isKriolu ? meta.language : undefined,
    },
    source: sourceContent,
    target: targetContent,
    reviewLog: [],
    versions: [],
    annotations: annotations as DocumentBundle['annotations'],
    glossary: glossary as DocumentBundle['glossary'],
  };
}
