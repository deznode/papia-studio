/**
 * Document Bundle types for .papia.json format (v0.3)
 */

import type { Annotation } from "../annotations.js";
import type { GlossaryEntry } from "../glossary.js";
import type { TMEntry } from "../tm/types.js";

/**
 * DocumentBundle v0.3 — bilingual or single-language documents.
 *
 * At least one of `source` or `target` must be present. v0.2 bundles
 * (which always carried both) are silently upgraded on read via
 * `migrateBundle()` before validation.
 */
export interface DocumentBundle {
  /** Bundle format version */
  version: string;

  /** Bundle metadata */
  meta: BundleMeta;

  /** Source document content (e.g., English). Optional in v0.3+. */
  source?: DocumentContent;

  /** Target document content (e.g., Kriolu). Optional in v0.3+. */
  target?: DocumentContent;

  /** Review event log for approval workflow */
  reviewLog: ReviewEvent[];

  /** Saved versions/snapshots */
  versions: Version[];

  /** Annotations attached to the document */
  annotations?: Annotation[];

  /** Glossary entries for this bundle */
  glossary?: GlossaryEntry[];

  /** Translation memory snapshot (entries used in this bundle, for portability) */
  translationMemory?: TMEntry[];

  /**
   * Editor mode (spec 050 — proofread mode).
   *
   * `"monolingual"` → render the editor as a single Kriolu pane (the
   * `[Proofread ▾]` surface lives here). `"bilingual"` → the existing
   * source-left / target-right `SplitView`. When absent, `getBundleMode()`
   * derives the value from `source` emptiness (additive, no migration).
   */
  mode?: "monolingual" | "bilingual";

  /**
   * Persisted proofread review state (spec 050 follow-up). Lets the editor
   * surface "last run X ago" on reopen and resume an in-flight review without
   * re-spending tokens on the LLM call. `applied` proposals are NOT persisted
   * here — the accepted text edit is already durable in `target.text`.
   * Additive field; absent on every bundle that hasn't been proofread yet.
   */
  proofread?: PersistedProofread;
}

/**
 * Proofread review state persisted on the bundle. Mirrors the wire
 * `ProofreadProposal` shape from `@papia/llm-core` so text-core has no
 * downstream dependency, but the fields are kept structurally identical.
 */
export type PersistedProofreadCategory =
  | "orthography"
  | "glossary"
  | "style"
  | "register";

export interface PersistedProofreadProposal {
  paragraphId: string;
  before: string;
  after: string;
  rationale: string;
  categories: PersistedProofreadCategory[];
  ruleIds: string[];
}

export interface PersistedProofread {
  /** ISO 8601 timestamp of the most recent proofread run. */
  lastRunAt: string;
  /** Proposals still pending review (not applied, ignored, or outdated). */
  proposals: PersistedProofreadProposal[];
  /** Paragraph IDs the user explicitly dismissed in the rail. */
  ignored: string[];
}

export interface BundleMeta {
  /** Unique bundle identifier */
  id: string;

  /** Human-readable title */
  title: string;

  /** Creation timestamp (ISO 8601) */
  createdAt: string;

  /** Last modification timestamp (ISO 8601) */
  updatedAt: string;

  /** Source of the content (e.g., "asr", "manual") */
  source?: string;

  /** Source language code (e.g., "en") */
  sourceLanguage?: string;

  /** Target language code (e.g., "kea") */
  targetLanguage?: string;

  /** Kriolu dialect preference for linting (sotavento, barlavento, or general) */
  dialect_preference?: "sotavento" | "barlavento" | "general";

  /**
   * On-disk file extension (FS mode only). Defaults to "md" when undefined.
   * Persisted via the sidecar so `.mdx` files round-trip without being
   * silently rewritten as `.md` (see fs-adapter `save()` and `rename()`).
   */
  fileExtension?: "md" | "mdx";

  /**
   * Workspace-relative POSIX path (FS mode only). Set by
   * `StorageAdapter.loadByPath()` to mark a bundle that was loaded from a
   * nested location. **In-memory only — must NOT be persisted in the
   * sidecar.** The serializer (`splitBundleSidecar`) is structurally
   * `path`-blind: it reads a fixed field whitelist that excludes this
   * field, so the in-memory-only guarantee is enforced by the existing
   * serializer's shape. When present, `save()`/`delete()`/`rename()`
   * operate at the nested location; when absent, they operate at the
   * workspace root (legacy behavior).
   */
  path?: string;
}

export interface DocumentContent {
  /** Plain text content */
  text: string;

  /** Optional structured segments (for ASR output or sentence-level editing) */
  segments?: Segment[];
}

export interface Segment {
  /** Unique segment identifier (required for tracking changes) */
  id: string;

  /** Segment text */
  text: string;

  /** Start time in seconds (for audio-aligned content) */
  start?: number;

  /** End time in seconds */
  end?: number;

  /** Confidence score (0-1) */
  confidence?: number;

  /** Approval status for review workflow */
  status?: SegmentStatus;
}

/** Segment approval status */
export type SegmentStatus = "draft" | "edited" | "approved";

/**
 * Review event for tracking changes and approvals
 */
export interface ReviewEvent {
  /** Unique event identifier */
  id: string;

  /** Event type */
  type: ReviewEventType;

  /** Event timestamp (ISO 8601) */
  timestamp: string;

  /** Related segment ID (if applicable) */
  segmentId?: string;

  /** Additional event data */
  data?: Record<string, unknown>;
}

/** Review event types */
export type ReviewEventType =
  | "created"
  | "generated"
  | "edited"
  | "accepted"
  | "rejected"
  | "approved";

/**
 * Saved version/snapshot
 */
export interface Version {
  /** Unique version identifier */
  id: string;

  /** Version timestamp (ISO 8601) */
  timestamp: string;

  /** Snapshot of source and target text at this version */
  snapshot: {
    source: string;
    target: string;
  };

  /** Optional version message */
  message?: string;
}
