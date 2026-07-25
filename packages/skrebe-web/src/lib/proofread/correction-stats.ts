/**
 * Spec 059 (S12 Step 3, FR-003/FR-004) - recurrence aggregation over
 * accepted/rejected proofread corrections, with permanent reject-suppression.
 *
 * Two-stage design: `computeCorrectionStats` is a pure aggregator (raw
 * counts, no filtering) so Phase 1's debug readout can show the full
 * distribution; `selectReadyCandidates` is the shared "is this ready to
 * save?" decision a future Phase 2 (manual confirm) and Phase 3 (auto-write)
 * would both call - only the write trigger differs between those, not this
 * gating logic.
 */
import type { ReviewEvent } from "@papia/text-core";

import { buildHunks } from "@/lib/editor/proofread-overlay";
import { toTokenSwap } from "@/lib/proofread/token-swap";

export const DEFAULT_SUGGEST_TO_SAVE_THRESHOLD = 3;
export const MIN_DISTINCT_PARAGRAPHS = 2;

export interface CorrectionStat {
  /** Same dedup key as `TokenSwapCandidate.key`. */
  key: string;
  normBefore: string;
  normAfter: string;
  /** Count of "approved" occurrences of this swap. */
  count: number;
  /** Distinct paragraphIds this swap was accepted in (not a raw event count). */
  paragraphIds: string[];
  /** Distinct document IDs this swap was seen in, when `opts.docId` is passed. */
  docIds: string[];
  firstSeen: string;
  lastSeen: string;
  /** Count of "rejected" occurrences - any value > 0 permanently suppresses. */
  rejectedCount: number;
  /** Phase 2+ only - always `undefined` in Phase 1 (no persistence wired yet). */
  suppressedAt?: string;
  /** Phase 2+ only - always `undefined` in Phase 1 (no persistence wired yet). */
  savedAsRuleAt?: string;
}

interface ReviewCorrectionEventData {
  kind: "review-correction";
  paragraphId: string;
  before: string;
  after: string;
}

function asReviewCorrectionData(
  event: ReviewEvent
): ReviewCorrectionEventData | null {
  if (event.type !== "approved" && event.type !== "rejected") return null;
  const data = event.data;
  if (!data || typeof data !== "object") return null;
  if ((data as { kind?: unknown }).kind !== "review-correction") return null;
  const { paragraphId, before, after } = data as Record<string, unknown>;
  if (
    typeof paragraphId !== "string" ||
    typeof before !== "string" ||
    typeof after !== "string"
  ) {
    return null;
  }
  return { kind: "review-correction", paragraphId, before, after };
}

/**
 * Pure reducer over a project's accumulated `reviewLog`. Re-derives hunks via
 * `buildHunks` and reduces each through `toTokenSwap` (dropping non-candidate
 * hunks), then aggregates by the token-swap key. Never dedupes on raw
 * `paragraphId` alone - `paragraphId = hash:offset` changes on every edit, so
 * `paragraphIds.length` is a distinct-paragraph count, not an event count.
 */
export function computeCorrectionStats(
  reviewLog: ReviewEvent[],
  opts?: { docId?: string }
): CorrectionStat[] {
  const stats = new Map<string, CorrectionStat>();

  for (const event of reviewLog) {
    const data = asReviewCorrectionData(event);
    if (!data) continue;

    const hunks = buildHunks(data.before, data.after);
    for (const hunk of hunks) {
      const swap = toTokenSwap(hunk, data.before);
      if (!swap) continue;

      let stat = stats.get(swap.key);
      if (!stat) {
        stat = {
          key: swap.key,
          normBefore: swap.normBefore,
          normAfter: swap.normAfter,
          count: 0,
          paragraphIds: [],
          docIds: [],
          firstSeen: event.timestamp,
          lastSeen: event.timestamp,
          rejectedCount: 0,
        };
        stats.set(swap.key, stat);
      }

      if (event.type === "approved") {
        stat.count += 1;
        if (!stat.paragraphIds.includes(data.paragraphId)) {
          stat.paragraphIds.push(data.paragraphId);
        }
        if (opts?.docId && !stat.docIds.includes(opts.docId)) {
          stat.docIds.push(opts.docId);
        }
      } else {
        stat.rejectedCount += 1;
      }

      if (event.timestamp < stat.firstSeen) stat.firstSeen = event.timestamp;
      if (event.timestamp > stat.lastSeen) stat.lastSeen = event.timestamp;
    }
  }

  return Array.from(stats.values());
}

/**
 * The shared "ready to save?" decision core (FR-003). A candidate is ready
 * when it has never been rejected (permanent suppression - `rejectedCount`
 * can never "heal"), has cleared the recurrence threshold, spans enough
 * distinct paragraphs to rule out repeated edits to one paragraph, and
 * hasn't already been dismissed or saved.
 */
export function selectReadyCandidates(
  stats: CorrectionStat[],
  opts?: { threshold?: number }
): CorrectionStat[] {
  const threshold = opts?.threshold ?? DEFAULT_SUGGEST_TO_SAVE_THRESHOLD;
  return stats.filter(
    (s) =>
      s.rejectedCount === 0 &&
      s.count >= threshold &&
      s.paragraphIds.length >= MIN_DISTINCT_PARAGRAPHS &&
      !s.suppressedAt &&
      !s.savedAsRuleAt
  );
}
