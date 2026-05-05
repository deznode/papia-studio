/**
 * Document Bundle module
 *
 * Re-exports all bundle types, constants, and utilities
 */

// Types
export type {
  DocumentBundle,
  BundleMeta,
  DocumentContent,
  Segment,
  SegmentStatus,
  ReviewEvent,
  ReviewEventType,
  Version,
} from './types.js';

// Constants
export { BUNDLE_VERSION, LANGUAGE } from './constants.js';

// Validation
export { validateBundle } from './validate.js';

// Migration
export { migrateBundle } from './migrate.js';

// Segment utilities
export type { ParagraphInfo, SegmentTransition, ReconcileResult } from './segments.js';
export { deriveSegments, reconcileSegments } from './segments.js';
