/**
 * `@papia/skrebe-editor` — root entry (`.`).
 *
 * INVARIANT (NFR-1): this module and everything it imports MUST stay free of
 * `@papia/llm-core`, Dexie, and Next.js. The AI adapters live behind the `/ai`
 * subpath (`adapters/ai.ts`); the live glossary hook + storage stay in the host.
 *
 * v0.1 surface: public types + the pure glossary-merge functions. The
 * `SkrebeEditor` component and `useSkrebeController` land in W2–W3.
 */

// ── Public types (T-02) ──────────────────────────────────────────────
export type {
  SkrebeEditorProps,
  SkrebeEditorHandle,
  EditorViewState,
  PaneViewState,
  FeatureFlags,
  EditorAdapters,
  TranslateAdapter,
  SuggestAdapter,
  SaveStatus,
  BundleStore,
} from "./types";

// ── Pure glossary merge (T-03 / FR-005) ──────────────────────────────
export { mergeGlossaries, orderPresets } from "./glossary/merge";
export type { EffectiveGlossaryEntry, EntryOrigin } from "./glossary/merge";

// ── Component + controller (W3 / T-13, T-14, T-16) ───────────────────
export { SkrebeEditor } from "./SkrebeEditor";
export type { SkrebeEditorExtraProps } from "./SkrebeEditor";
export {
  useSkrebeController,
  normalizeFeatures,
} from "./controller/useSkrebeController";
export type {
  ControllerInput,
  ControllerResult,
  ControllerLinterOptions,
  ReviewEventInput,
} from "./controller/useSkrebeController";

// ── Open-document hooks — composable public surface (W3 / T-15). The host
//    (and external consumers) inject services into these directly. ────────
export { useAnnotations } from "./hooks/useAnnotations";
export type {
  UseAnnotationsOptions,
  UseAnnotationsResult,
} from "./hooks/useAnnotations";
export { useSegments } from "./hooks/useSegments";
export type {
  UseSegmentsOptions,
  UseSegmentsResult,
  SegmentWithPosition,
} from "./hooks/useSegments";
export { useReviewLog } from "./hooks/useReviewLog";
export type {
  UseReviewLogOptions,
  UseReviewLogResult,
  FilterValue,
  ReviewLogStats,
} from "./hooks/useReviewLog";
export { useVersionHistory } from "./hooks/useVersionHistory";
export type {
  UseVersionHistoryOptions,
  UseVersionHistoryResult,
  DiffSegment,
} from "./hooks/useVersionHistory";
export { useTMIngestion, tmIngestionSkipMessage } from "./hooks/useTMIngestion";
export type {
  TMServiceLike,
  TMUpsertEntry,
  UseTMIngestionResult,
  TMIngestionSkip,
  TMIngestionSkipReason,
} from "./hooks/useTMIngestion";
export {
  useSuggestions,
  extractStaticCandidates,
  deduplicateCandidates,
} from "./hooks/useSuggestions";
export type {
  UseSuggestionsOptions,
  UseSuggestionsResult,
  AISuggestFetcher,
  AISuggestRequest,
  AISuggestResult,
  SuggestionBridgeTarget,
} from "./hooks/useSuggestions";
export { useProofread, proofreadReducer } from "./hooks/useProofread";
export type {
  UseProofread,
  UseProofreadOptions,
  ProofreadRunResult,
} from "./hooks/useProofread";

// ── Pure version helpers (W3 / T-15) ─────────────────────────────────
export {
  createVersion,
  renameVersion,
  restoreVersion,
  deleteVersion,
  pruneVersions,
  hasContentChanged,
} from "./lib/versions";

// ── Proofread contract (W3 / T-15) — host injects the service ────────
export type {
  ProofreadServiceLike,
  ProofreadParagraphRequest,
  ProofreadOptions,
  ProofreadRunRequest,
  ProofreadResult,
} from "./proofread/service";
export {
  ProofreadCapError,
  ProofreadRateLimitError,
  ProofreadModelError,
} from "./proofread/service";
export type {
  ProofreadProposal,
  ProofreadCategory,
  ProofreadState,
  ProofreadAction,
  ProofreadError,
  ParagraphId,
} from "./proofread/types";

// ── Unified review seams (spec 058 — ADR-0029) ──────────────────────
//    `ProposalSource` (generator) + `ApprovalSink` (side-effect); both modes
//    are configurations of these. Services are host-injected (NFR-1).
export { ProofreadSource, TranslateSource } from "./review/source";
export type {
  ProposalSource,
  ReviewUnitInput,
  ProposalContext,
  TranslateServiceLike,
  TranslateUnitRequest,
  TranslateUnitResult,
} from "./review/source";
export { BilingualSink, MonolingualSink } from "./review/sink";
export type {
  ApprovalSink,
  ReviewedUnit,
  ReviewEventDraft,
  ReviewEventEmitter,
  ReviewCorrectionPayload,
} from "./review/sink";
