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
  // Unified review model (spec 058)
  ReviewStatus,
  ProposalCategory,
  ProposalHunk,
  Proposal,
  ReviewRecord,
} from "./types.js";

// Constants
export { BUNDLE_VERSION, LANGUAGE } from "./constants.js";

// Validation
export { validateBundle } from "./validate.js";

// Migration
export { migrateBundle } from "./migrate.js";

// Segment / review-unit utilities (spec 058 — review axis keyed by paragraphId)
export type {
  ParagraphInfo,
  ReviewUnit,
  ReviewUnitState,
  ReviewTransition,
  ReconcileReviewResult,
  // Legacy `Segment.status` axis — removed when `useSegments` migrates to
  // `review.units` (spec 058 T-09).
  SegmentTransition,
  ReconcileResult,
} from "./segments.js";
export {
  deriveSegments,
  deriveReviewUnits,
  reconcileReview,
  reconcileSegments,
} from "./segments.js";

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
