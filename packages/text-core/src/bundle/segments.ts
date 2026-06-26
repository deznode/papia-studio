import { nanoid } from "nanoid";
import type { ReviewStatus, Segment, SegmentStatus } from "./types.js";
import { paragraphHash, paragraphId } from "../tokenizer/paragraph-hash.js";

/** Paragraph info derived from text splitting */
export interface ParagraphInfo {
  /** Zero-based paragraph index */
  index: number;
  /** Paragraph text (trimmed) */
  text: string;
  /** Start character offset in the original text */
  start: number;
  /** End character offset in the original text (exclusive) */
  end: number;
}

/**
 * A current paragraph carrying its content-hash identity (`paragraphId`).
 * This is the unit of review (spec 058) — the review axis is keyed by
 * `paragraphId`, not the opaque `Segment.id`.
 */
export interface ReviewUnit extends ParagraphInfo {
  /** `hash:offset` identity (`tokenizer/paragraph-hash.ts`). */
  paragraphId: string;
}

/** Prior review state for one paragraph, in document order. */
export interface ReviewUnitState {
  paragraphId: string;
  /** Zero-based position the unit held in the previous reconciliation. */
  index: number;
  status: ReviewStatus;
  ignored?: boolean;
}

/** Record of a review-status transition during reconciliation. */
export interface ReviewTransition {
  paragraphId: string;
  from: ReviewStatus;
  to: ReviewStatus;
}

/** Result of reconciling current paragraphs against prior review state. */
export interface ReconcileReviewResult {
  /** New `review.units` map keyed by `paragraphId`. */
  units: Record<string, { status: ReviewStatus; ignored?: boolean }>;
  transitions: ReviewTransition[];
}

/**
 * Split text into paragraphs on blank-line boundaries (`\n\n`).
 *
 * Skips empty/whitespace-only paragraphs. Returns character offsets
 * relative to the original text.
 */
export function deriveSegments(text: string): ParagraphInfo[] {
  if (!text || !text.trim()) return [];

  const paragraphs: ParagraphInfo[] = [];
  // Split on one or more blank lines (two+ consecutive newlines)
  const regex = /\S[^]*?(?=\n\s*\n|$)/g;
  let match: RegExpExecArray | null;
  let index = 0;

  while ((match = regex.exec(text)) !== null) {
    const paraText = match[0];
    if (paraText.trim()) {
      paragraphs.push({
        index,
        text: paraText,
        start: match.index,
        end: match.index + paraText.length,
      });
      index++;
    }
  }

  return paragraphs;
}

/**
 * Derive review units (paragraph + `paragraphId`) from text. Async because the
 * canonical `paragraphId` is a SHA-1 short-hash of the normalized paragraph.
 */
export async function deriveReviewUnits(text: string): Promise<ReviewUnit[]> {
  const paragraphs = deriveSegments(text);
  return Promise.all(
    paragraphs.map(async (p) => ({
      ...p,
      paragraphId: paragraphId({
        hash: await paragraphHash(p.text),
        startOffset: p.start,
      }),
    }))
  );
}

/**
 * Reconcile current paragraphs against the prior review state, preserving
 * durable `ReviewStatus` across edits — re-keyed onto `review.units[paragraphId]`
 * (spec 058; replaces the old `Segment.status` reconciliation).
 *
 * - **New paragraph** → `draft`.
 * - **Content match** (same hash component, offset-independent) → retains prior
 *   status (and `ignored`). Whitespace-only edits normalize to the same hash, and
 *   an edit to an *earlier* paragraph that merely shifts a later paragraph's
 *   offset still matches by content — so a `reviewed` paragraph stays reviewed.
 * - **Positional content change** of a prior `edited`/`reviewed` unit → `edited`
 *   (downgrades `reviewed` → `edited` on edit), emitting a transition.
 *
 * `prior` is the previous reconciliation's ordered units; callers reconstruct it
 * from the stored `review.units` + the previous paragraph order.
 */
export function reconcileReview(
  current: ReviewUnit[],
  prior: ReviewUnitState[]
): ReconcileReviewResult {
  const transitions: ReviewTransition[] = [];

  // Match by the content-hash component of `paragraphId` (`hash:offset`), NOT the
  // full id — offsets shift when any earlier paragraph is edited, but content
  // identity should survive that. Duplicate identical paragraphs are matched in
  // document order via a per-hash queue.
  const hashOf = (paragraphId: string): string => {
    const colon = paragraphId.lastIndexOf(":");
    return colon === -1 ? paragraphId : paragraphId.slice(0, colon);
  };

  const priorByHash = new Map<string, ReviewUnitState[]>();
  for (const p of prior) {
    const key = hashOf(p.paragraphId);
    const bucket = priorByHash.get(key);
    if (bucket) bucket.push(p);
    else priorByHash.set(key, [p]);
  }

  const matchedPrior = new Set<ReviewUnitState>();
  const units: Record<string, { status: ReviewStatus; ignored?: boolean }> = {};

  // First pass: content match retains status; otherwise provisional draft.
  const isNew: boolean[] = current.map((unit) => {
    const bucket = priorByHash.get(hashOf(unit.paragraphId));
    const existing = bucket?.shift();
    if (existing) {
      matchedPrior.add(existing);
      units[unit.paragraphId] = existing.ignored
        ? { status: existing.status, ignored: true }
        : { status: existing.status };
      return false;
    }
    units[unit.paragraphId] = { status: "draft" };
    return true;
  });

  // Second pass: positional inheritance. A prior reviewed/edited unit whose
  // content no longer matches, paired with a new draft at the same index, is
  // treated as an edit of that unit → `edited` (downgrade on content change).
  for (const stored of prior) {
    if (matchedPrior.has(stored)) continue;
    if (stored.status !== "reviewed" && stored.status !== "edited") continue;
    const candidate = current[stored.index];
    if (!candidate || !isNew[stored.index]) continue;
    units[candidate.paragraphId] = { status: "edited" };
    isNew[stored.index] = false;
    transitions.push({
      paragraphId: candidate.paragraphId,
      from: stored.status,
      to: "edited",
    });
  }

  return { units, transitions };
}

// ───────────────────────────────────────────────────────────────────────────
// Segment identity reconciliation (id stability for the TM auto-write).
//
// Spec 058 retired the durable review-STATUS axis onto `review.units`
// (`reconcileReview` above). This reconciliation is retained — repurposed — for
// a different concern: assigning each current paragraph a stable `Segment.id`.
// The bilingual TM auto-write (`useTMIngestion`) keys its entries by
// `Segment.id`, so ids must survive edits. The returned `status` is no longer
// consulted as the review axis (that comes from `review.units`); only `id` is.
// ───────────────────────────────────────────────────────────────────────────

/** Record of a segment status transition during reconciliation (legacy). */
export interface SegmentTransition {
  segmentId: string;
  from: SegmentStatus;
  to: SegmentStatus;
}

/** Result of reconciling paragraphs with stored segments (legacy). */
export interface ReconcileResult {
  segments: Segment[];
  transitions: SegmentTransition[];
}

/** Normalize text for comparison: trim and lowercase (legacy). */
function normalizeSegmentText(text: string): string {
  return text.trim().toLowerCase();
}

/**
 * Match current paragraphs to stored segments by content, preserving approval
 * status across edits (legacy `Segment.status` axis — see block comment above).
 *
 * - Unchanged paragraphs retain their status
 * - Approved paragraphs with changed content transition to `edited`
 * - New paragraphs get `draft` status
 * - Deleted paragraphs (in stored but not in current) are dropped
 */
export function reconcileSegments(
  paragraphs: ParagraphInfo[],
  storedSegments: Segment[]
): ReconcileResult {
  const transitions: SegmentTransition[] = [];

  // Build lookup from normalized text → stored segment.
  const storedByText = new Map<string, Segment>();
  for (const seg of storedSegments) {
    const key = normalizeSegmentText(seg.text);
    if (!storedByText.has(key)) storedByText.set(key, seg);
  }

  const matched = new Set<string>();

  const segments: Segment[] = paragraphs.map((para) => {
    const key = normalizeSegmentText(para.text);
    const existing = storedByText.get(key);
    if (existing && !matched.has(existing.id)) {
      matched.add(existing.id);
      return {
        id: existing.id,
        text: para.text,
        status: existing.status ?? "draft",
      };
    }
    return { id: nanoid(), text: para.text, status: "draft" as SegmentStatus };
  });

  // Positional second pass: an unmatched approved/edited stored segment paired
  // with a new draft at the same index is treated as an edit → `edited`.
  const unmatchedNew = segments.filter(
    (s) => s.status === "draft" && !storedSegments.some((st) => st.id === s.id)
  );
  for (const stored of storedSegments) {
    if (matched.has(stored.id)) continue;
    if (stored.status !== "approved" && stored.status !== "edited") continue;
    const storedIdx = storedSegments.indexOf(stored);
    if (storedIdx < unmatchedNew.length) {
      const newSeg = unmatchedNew[storedIdx];
      if (newSeg && newSeg.status === "draft") {
        newSeg.id = stored.id;
        newSeg.status = "edited";
        transitions.push({
          segmentId: stored.id,
          from: stored.status,
          to: "edited",
        });
      }
    }
  }

  return { segments, transitions };
}
