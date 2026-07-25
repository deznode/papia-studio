/**
 * Unified review — the `ApprovalSink` side-effect seam (spec 058, T-05 / FR-005).
 *
 * One approval gesture, two side effects, chosen by mode at the page level:
 *  - `BilingualSink` = the pre-058 TM auto-write — `TranslationMemoryService`
 *    upsert (English-keyed, confidence 1.0, `approved: true`, segment-keyed
 *    dedup), preserving the alignment guard from `useTMIngestion.ts:149-171`.
 *    Unapprove deletes the entry by segment key.
 *  - `MonolingualSink` = append a structured `{paragraphId, before, after}`
 *    payload to a `ReviewEvent` (the `data` field that already exists and is
 *    unused). No glossary/dictionary write and no prompt/API effect — the
 *    recurrence-gated "save as rule?" consumer is S12 Step 3 (out of scope).
 *
 * The English-keyed-vs-Kriolu-keyed asymmetry is contained inside the sinks,
 * not smeared across the UI. NFR-1: llm-core/Dexie/Next-free (the TM service +
 * event emitter are injected).
 */

import { LANGUAGE, normalizeTMKey } from "@papia/text-core";
import type { ReviewEventType } from "@papia/text-core";

import type { TMServiceLike } from "../hooks/useTMIngestion";

/**
 * The paragraph being marked `reviewed`. `before`/`after` carry the text on the
 * `onReviewed` call. `segmentId` + `sourceText` are the bilingual TM keying
 * inputs (absent in monolingual mode); `bundleId` keys the TM entry.
 */
export interface ReviewedUnit {
  paragraphId: string;
  bundleId: string;
  /** Bilingual TM keying — stable segment id (the upsert/delete dedup key). */
  segmentId?: string;
  /** Bilingual TM keying — the aligned source-language paragraph. */
  sourceText?: string;
}

/**
 * The side-effect seam. `onReviewed` fires when a paragraph is approved;
 * `onUnreviewed` (optional) fires when an approval is revoked / demoted.
 */
export interface ApprovalSink {
  onReviewed(unit: ReviewedUnit, before: string, after: string): Promise<void>;
  onUnreviewed?(unit: ReviewedUnit): Promise<void>;
}

// ───────────────────────────────────────────────────────────────────────────
// BilingualSink
// ───────────────────────────────────────────────────────────────────────────

/**
 * Reproduces today's TM auto-write on approval. The alignment guard is
 * preserved as a keying precondition: without an aligned `sourceText` and a
 * stable `segmentId` there is no English key to write, so the upsert is
 * skipped (mirrors `useTMIngestion` returning early on `not-aligned` /
 * `segment-not-found`).
 */
export class BilingualSink implements ApprovalSink {
  constructor(private readonly tm: TMServiceLike) {}

  async onReviewed(
    unit: ReviewedUnit,
    _before: string,
    after: string
  ): Promise<void> {
    if (!unit.segmentId || !unit.sourceText) return;
    await this.tm.upsert({
      sourceText: unit.sourceText,
      targetText: after,
      sourceNormalized: normalizeTMKey(unit.sourceText),
      confidence: 1.0,
      approved: true,
      bundleId: unit.bundleId,
      segmentId: unit.segmentId,
      sourceLanguage: LANGUAGE.ENGLISH,
      targetLanguage: LANGUAGE.KRIOLU,
    });
  }

  async onUnreviewed(unit: ReviewedUnit): Promise<void> {
    if (!unit.segmentId) return;
    await this.tm.deleteBySegment(unit.bundleId, unit.segmentId);
  }
}

// ───────────────────────────────────────────────────────────────────────────
// MonolingualSink
// ───────────────────────────────────────────────────────────────────────────

/** A review event to append. Structural — no bundle/Dexie types leak in. */
export interface ReviewEventDraft {
  type: ReviewEventType;
  segmentId?: string;
  data?: Record<string, unknown>;
}

/** Injected emitter — the host appends the draft to `bundle.reviewLog`. */
export type ReviewEventEmitter = (event: ReviewEventDraft) => void;

/** Structured payload logged on each monolingual approval (S12 Step 3 seed). */
export interface ReviewCorrectionPayload {
  kind: "review-correction";
  paragraphId: string;
  before: string;
  after: string;
}

/**
 * Logs the before/after correction into a `ReviewEvent.data` entry. No
 * glossary/dictionary write, no prompt change, no LLM call → zero impact on the
 * ADR-0021 prompt-cache invariance contract.
 */
export class MonolingualSink implements ApprovalSink {
  constructor(private readonly emit: ReviewEventEmitter) {}

  async onReviewed(
    unit: ReviewedUnit,
    before: string,
    after: string
  ): Promise<void> {
    const payload: ReviewCorrectionPayload = {
      kind: "review-correction",
      paragraphId: unit.paragraphId,
      before,
      after,
    };
    this.emit({
      type: "approved",
      segmentId: unit.paragraphId,
      data: { ...payload },
    });
  }
}
