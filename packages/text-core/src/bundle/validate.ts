/**
 * Bundle validation utilities
 */

import type { DocumentBundle } from './types';

/**
 * Validate that imported data is a valid v0.2 DocumentBundle
 *
 * @param data - Raw data to validate
 * @returns Validated DocumentBundle
 * @throws Error if data is invalid or wrong version
 */
export function validateBundle(data: unknown): DocumentBundle {
  if (!data || typeof data !== 'object') {
    throw new Error('Invalid bundle: expected object');
  }

  const raw = data as Record<string, unknown>;

  // Require v0.2 format
  if (raw.version !== '0.2') {
    throw new Error(`Unsupported bundle version: ${raw.version}. Expected 0.2`);
  }

  if (!raw.meta || !raw.source || !raw.target) {
    throw new Error('Invalid bundle: missing required fields (meta, source, target)');
  }

  const meta = raw.meta as Record<string, unknown>;
  if (typeof meta.id !== 'string' || !meta.id) {
    throw new Error('Invalid bundle: meta.id must be a non-empty string');
  }
  if (typeof meta.sourceLanguage !== 'string') {
    throw new Error('Invalid bundle: meta.sourceLanguage must be a string');
  }
  if (typeof meta.targetLanguage !== 'string') {
    throw new Error('Invalid bundle: meta.targetLanguage must be a string');
  }

  const source = raw.source as Record<string, unknown>;
  if (typeof source.text !== 'string') {
    throw new Error('Invalid bundle: source.text must be a string');
  }

  const target = raw.target as Record<string, unknown>;
  if (typeof target.text !== 'string') {
    throw new Error('Invalid bundle: target.text must be a string');
  }

  return data as DocumentBundle;
}
