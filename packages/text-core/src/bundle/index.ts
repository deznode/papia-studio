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
  PersistedProofread,
  PersistedProofreadProposal,
  PersistedProofreadCategory,
} from "./types.js";

// Constants
export { BUNDLE_VERSION, LANGUAGE } from "./constants.js";

// Validation
export { validateBundle } from "./validate.js";

// Migration
export { migrateBundle } from "./migrate.js";

// Segment utilities
export type {
  ParagraphInfo,
  SegmentTransition,
  ReconcileResult,
} from "./segments.js";
export { deriveSegments, reconcileSegments } from "./segments.js";

// Editor mode (spec 050 — proofread mode)
export type { BundleMode } from "./mode.js";
export { getBundleMode, isMonolingualBundle } from "./mode.js";

// Sidecar (ADR-0012 P1 — filesystem mode metadata companion)
export type { Sidecar } from "./sidecar.js";
export {
  SIDECAR_VERSION,
  migrateSidecar,
  sidecarSchema,
  splitBundleSidecar,
} from "./sidecar.js";
