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

  // Basic shape validation
  if (!raw.meta || !raw.source || !raw.target) {
    throw new Error('Invalid bundle: missing required fields (meta, source, target)');
  }

  return data as DocumentBundle;
}
