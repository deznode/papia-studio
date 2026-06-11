"use client";

/**
 * useSkrebeController — open-document state for the embeddable editor (spec
 * 051, T-13). Controlled-only (v0.1): the host owns the bundle and persistence;
 * the controller is near-pure derivation over a host-owned bundle.
 *
 * See `useSkrebeController-design.md` (rev. 2). The load-bearing decisions:
 *  - The controlled/self-contained branch lives ONLY where `updateBundle` is
 *    produced. v0.1 implements the controlled branch; v0.2 plugs the
 *    self-contained branch in at the same seam without touching downstream.
 *  - `latestRef` makes `updateBundle` latest-wins so several mutations in one
 *    tick (an AI translate that also writes a review event) don't clobber
 *    (FR-002).
 *  - Glossary is host-resolved input — the controller never calls
 *    `useEffectiveGlossary` and imports no Dexie (FR-005).
 *  - The autosave loop stays in the host; `saveStatus` is a passthrough input
 *    (FR-007).
 */

import { useCallback, useEffect, useMemo, useRef } from "react";
import type {
  Annotation,
  CheckSummary,
  DocumentBundle,
  DialectPreference,
  GlossaryEntry,
  ReviewEvent,
  UserWordEntry,
} from "@papia/text-core";

import type {
  EditorAdapters,
  FeatureFlags,
  SaveStatus,
  SuggestAdapter,
  TranslateAdapter,
} from "../types";
import { useAnnotations } from "../hooks/useAnnotations";
import { useSegments, type SegmentWithPosition } from "../hooks/useSegments";
import { useReviewLog, type UseReviewLogResult } from "../hooks/useReviewLog";
import {
  useVersionHistory,
  type UseVersionHistoryResult,
} from "../hooks/useVersionHistory";
import {
  useTMIngestion,
  type TMServiceLike,
  type TMIngestionSkip,
} from "../hooks/useTMIngestion";

/** A review event before the controller stamps `id` + `timestamp`. */
export type ReviewEventInput = Omit<ReviewEvent, "id" | "timestamp">;

/** Linter options the host threads through (W4 wires these to settings/userWords). */
export interface ControllerLinterOptions {
  userWords?: UserWordEntry[];
  alupecEnabled?: boolean;
  glossaryEnabled?: boolean;
  strictSpec?: boolean;
}

export interface ControllerInput {
  // ── Controlled (v0.1) ──
  bundle: DocumentBundle;
  onBundleChange: (next: DocumentBundle) => void;

  /** Public dialect preference (text-core casing). */
  variant: DialectPreference;
  onVariantChange?: (v: DialectPreference) => void;

  /**
   * Host-resolved effective glossary; default `[]`. Typed `GlossaryEntry[]`
   * (the wider supertype) so the host can pass its `resolveEffectiveGlossary`
   * output (which is `GlossaryEntry[]` in FS mode after the project-file
   * override) directly; `EffectiveGlossaryEntry[]` is assignable to it.
   */
  glossary?: GlossaryEntry[];
  /** Host-reported save status; default `"host-managed"`. */
  saveStatus?: SaveStatus;

  adapters?: EditorAdapters;
  features?: FeatureFlags;

  /** Injected TM sink for segment-approval ingestion (presence-driven). */
  tmService?: TMServiceLike;
  /**
   * Notified when an approval did NOT produce a TM entry (e.g. paragraph
   * counts differ). The host wires this to a toast so approvals never fail
   * silently. Only fires when a `tmService` is present.
   */
  onTMIngestionSkipped?: (skip: TMIngestionSkip) => void;
  /** Linter settings passthrough (host settings / user words). */
  linterOptions?: ControllerLinterOptions;

  // ── v0.2 — guarded off in v0.1 (a dev-error if passed) ──
  store?: unknown;
  bundleId?: unknown;
}

export interface ControllerResult {
  bundle: DocumentBundle;
  updateBundle: (updater: (prev: DocumentBundle) => DocumentBundle) => void;

  /** Dialect preference (text-core casing). */
  variant: DialectPreference;
  setVariant: (v: DialectPreference) => void;

  annotations: Annotation[];
  /** Severity summary for the annotation list (drives IssuesPanel). */
  checkSummary: CheckSummary | null;
  /** Whether a lint/check run is currently in flight. */
  isChecking: boolean;
  /** Force a re-run of the checks (host wires this to its ⟳ control). */
  runChecks: () => void;
  segments: SegmentWithPosition[];
  approvedSegmentCount: number;
  totalSegmentCount: number;
  /** Find the segment covering a character offset (host keyboard approve). */
  getSegmentAtPosition: (pos: number) => SegmentWithPosition | null;
  reviewLog: UseReviewLogResult;
  versionHistory: UseVersionHistoryResult;
  glossary: GlossaryEntry[];
  /** False when source/target paragraph counts differ (TM alignment). */
  isTMAligned: boolean;

  saveStatus: SaveStatus; // passthrough in v0.1
  features: Required<FeatureFlags>;
  ai: {
    translate?: TranslateAdapter;
    suggest?: SuggestAdapter;
    /** True when AI is enabled by flag AND at least one adapter is present. */
    available: boolean;
  };

  actions: {
    approveSegment: (id: string) => void;
    unapproveSegment: (id: string) => void;
    dismissAnnotation: (id: string) => void;
    applyFix: (annotation: Annotation) => void;
    addToGlossary: (entry: Omit<GlossaryEntry, "id">) => void;
    onReviewEvent: (event: ReviewEventInput) => void;
  };
}

const EMPTY_GLOSSARY: GlossaryEntry[] = [];

/**
 * Resolve feature flags. `lint` defaults true; when `features` is omitted
 * entirely the full editor is enabled; when an object is provided, each omitted
 * flag defaults off (so `features={{ lint: true }}` renders lint only — FR-004).
 * `ai` additionally requires at least one adapter to be present (FR-006).
 */
export function normalizeFeatures(
  input: FeatureFlags | undefined,
  adapters: EditorAdapters | undefined
): Required<FeatureFlags> {
  const all = input === undefined;
  const hasAdapter = !!(adapters?.translate || adapters?.suggest);
  return {
    lint: input?.lint ?? true,
    glossary: input?.glossary ?? all,
    segments: input?.segments ?? all,
    reviewLog: input?.reviewLog ?? all,
    versionHistory: input?.versionHistory ?? all,
    ai: (input?.ai ?? all) && hasAdapter,
  };
}

/** Stamp a review event with id + timestamp. */
function withMeta(event: ReviewEventInput): ReviewEvent {
  return {
    ...event,
    id: `re_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`,
    timestamp: new Date().toISOString(),
  } as ReviewEvent;
}

export function useSkrebeController(input: ControllerInput): ControllerResult {
  const {
    bundle,
    onBundleChange,
    variant: variantProp,
    onVariantChange,
    glossary = EMPTY_GLOSSARY,
    saveStatus = "host-managed",
    adapters,
    features: featuresInput,
    tmService,
    onTMIngestionSkipped,
    linterOptions,
    store,
    bundleId,
  } = input;

  // ── v0.1 mode guard — mirror React's controlled/uncontrolled warnings. ──
  if (process.env.NODE_ENV !== "production") {
    if (store !== undefined || bundleId !== undefined) {
      console.error(
        "[SkrebeEditor] `store`/`bundleId` (self-contained mode) are v0.2 props and are not supported in v0.1. Use controlled mode (`bundle` + `onBundleChange`)."
      );
    }
    if (bundle === undefined || bundle === null) {
      console.error(
        "[SkrebeEditor] Controlled mode requires a `bundle`. Passing neither `bundle` nor `store` is unsupported."
      );
    }
  }

  // ── The normalized pair — the ONLY place mode will ever matter. ──
  //     v0.1: controlled only. v0.2 self-contained plugs in HERE.
  //
  // `latestRef` is the latest-wins accumulator across multi-mutation ticks.
  //
  // The design doc syncs it with a render-time write (`latestRef.current =
  // bundle`), but eslint's `react-hooks/refs` rule (error) forbids writing a
  // ref during render, so we sync in an effect instead. This is sound for the
  // FR-002 guarantee: every `updateBundle` caller — event handlers and passive
  // effects (segment debounce, AI translate, version actions) — runs *after*
  // commit, by which point the effect has synced the ref to the latest prop.
  // Within one tick the first call writes its result back into the ref, so the
  // second call reads it (no clobber).
  const latestRef = useRef(bundle);
  useEffect(() => {
    latestRef.current = bundle;
  }, [bundle]);

  const updateBundle = useCallback(
    (updater: (prev: DocumentBundle) => DocumentBundle) => {
      const next = updater(latestRef.current);
      latestRef.current = next; // so a sibling mutation this tick sees it
      onBundleChange(next); // host persists (IDB or FS)
      // v0.2 self-contained: else setInternalBundle(next)
    },
    [onBundleChange]
  );

  // ── Variant: controlled-by-prop (v0.1). ──
  // The prop is always the source of truth (the host owns the variant UI);
  // `onVariantChange` is an optional notifier. This is simpler and more correct
  // than the prior uncontrolled fallback, which froze an internal variant when
  // no `onVariantChange` was supplied — so a changing `variant` prop never
  // reached the linter's `dialect`.
  const variant = variantProp;
  const setVariant = useCallback(
    (v: DialectPreference) => {
      onVariantChange?.(v);
    },
    [onVariantChange]
  );

  // ── TM ingestion (injected sink; no-op when absent). ──
  const { handleApproval, handleUnapproval, isAligned } = useTMIngestion(
    bundle,
    tmService,
    onTMIngestionSkipped
  );

  // ── Review events are a specialized bundle mutation + TM side effects. ──
  const onReviewEvent = useCallback(
    (event: ReviewEventInput) => {
      updateBundle((prev) => ({
        ...prev,
        reviewLog: [...(prev.reviewLog ?? []), withMeta(event)],
      }));
      // Mirror the host page's TM ingestion wiring.
      if (event.type === "approved" && event.segmentId) {
        handleApproval(event.segmentId);
      }
      if (
        event.type === "edited" &&
        event.segmentId &&
        (event.data as Record<string, unknown> | undefined)?.from === "approved"
      ) {
        handleUnapproval(event.segmentId);
      }
    },
    [updateBundle, handleApproval, handleUnapproval]
  );

  // ── Sub-hooks consume the normalized pair, mode-blind. ──
  //     glossary is host-resolved input — NO useEffectiveGlossary here.
  const features = normalizeFeatures(featuresInput, adapters);

  const {
    annotations,
    summary: checkSummary,
    isChecking,
    runChecks,
  } = useAnnotations(bundle.source?.text ?? "", bundle.target?.text ?? "", {
    glossary,
    // `variant` is already a text-core DialectPreference — the linter's
    // `dialect` param is the same type, so pass it straight through.
    dialect: variant,
    userWords: linterOptions?.userWords,
    alupecEnabled: (linterOptions?.alupecEnabled ?? true) && features.lint,
    glossaryEnabled:
      (linterOptions?.glossaryEnabled ?? true) && features.glossary,
    strictSpec: linterOptions?.strictSpec ?? false,
  });

  const segmentsApi = useSegments({
    bundle,
    onBundleChange: updateBundle,
    onReviewEvent,
  });

  const reviewLog = useReviewLog({ reviewLog: bundle.reviewLog ?? [] });

  const versionHistory = useVersionHistory({
    bundle,
    // Pass the accumulator straight through — useVersionHistory now composes on
    // `prev`, so version actions respect the latestRef multi-mutation guard.
    onBundleChange: updateBundle,
  });

  // ── Actions ──────────────────────────────────────────────────────────
  const approveSegment = useCallback(
    (id: string) => segmentsApi.approveSegment(id),
    [segmentsApi]
  );
  const unapproveSegment = useCallback(
    (id: string) => {
      segmentsApi.unapproveSegment(id);
      // Unapproving a segment must also drop its TM pair — useSegments emits no
      // review event for unapprove, so the controller does the TM cleanup here
      // (the host page previously called handleTMUnapproval at this call site).
      handleUnapproval(id);
    },
    [segmentsApi, handleUnapproval]
  );

  const dismissAnnotation = useCallback(
    (id: string) => {
      // Annotations are derived (recomputed from text), so "dismiss" is
      // recorded as a review event rather than persisted on the annotation.
      onReviewEvent({ type: "rejected", data: { annotationId: id } });
    },
    [onReviewEvent]
  );

  const applyFix = useCallback(
    (annotation: Annotation) => {
      const expected = annotation.data?.expected;
      if (typeof expected !== "string") return;
      updateBundle((prev) => {
        const target = prev.target;
        if (!target) return prev;
        const text = target.text;
        const { start, end } = annotation.range;
        if (start < 0 || end > text.length || start > end) return prev;
        const nextText = text.slice(0, start) + expected + text.slice(end);
        return { ...prev, target: { ...target, text: nextText } };
      });
      onReviewEvent({ type: "accepted", data: { ruleId: annotation.rule_id } });
    },
    [updateBundle, onReviewEvent]
  );

  const addToGlossary = useCallback(
    (entry: Omit<GlossaryEntry, "id">) => {
      const full: GlossaryEntry = {
        ...entry,
        id: `gl_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`,
      } as GlossaryEntry;
      updateBundle((prev) => ({
        ...prev,
        glossary: [...(prev.glossary ?? []), full],
      }));
    },
    [updateBundle]
  );

  const actions = useMemo(
    () => ({
      approveSegment,
      unapproveSegment,
      dismissAnnotation,
      applyFix,
      addToGlossary,
      onReviewEvent,
    }),
    [
      approveSegment,
      unapproveSegment,
      dismissAnnotation,
      applyFix,
      addToGlossary,
      onReviewEvent,
    ]
  );

  const ai = useMemo(
    () => ({
      translate: adapters?.translate,
      suggest: adapters?.suggest,
      available: features.ai,
    }),
    [adapters?.translate, adapters?.suggest, features.ai]
  );

  return {
    bundle,
    updateBundle,
    variant,
    setVariant,
    annotations,
    checkSummary,
    isChecking,
    runChecks,
    getSegmentAtPosition: segmentsApi.getSegmentAtPosition,
    segments: segmentsApi.segments,
    approvedSegmentCount: segmentsApi.approvedCount,
    totalSegmentCount: segmentsApi.totalCount,
    reviewLog,
    versionHistory,
    glossary,
    isTMAligned: isAligned,
    saveStatus, // passthrough; host owns the loop in v0.1
    features,
    ai,
    actions,
  };
}
