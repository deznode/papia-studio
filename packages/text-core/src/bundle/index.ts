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
} from './types';

// Constants
export { BUNDLE_VERSION, LANGUAGE } from './constants';

// Validation
export { validateBundle } from './validate';

// Migration
export { migrateBundle } from './migrate';

// Segment utilities
export type { ParagraphInfo, SegmentTransition, ReconcileResult } from './segments';
export { deriveSegments, reconcileSegments } from './segments';
