import { nanoid } from 'nanoid';
import type { Segment, SegmentStatus } from './types.js';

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

/** Record of a segment status transition during reconciliation */
export interface SegmentTransition {
  segmentId: string;
  from: SegmentStatus;
  to: SegmentStatus;
}

/** Result of reconciling paragraphs with stored segments */
export interface ReconcileResult {
  segments: Segment[];
  transitions: SegmentTransition[];
}

/** Normalize text for comparison: trim and lowercase */
function normalize(text: string): string {
  return text.trim().toLowerCase();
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
 * Match current paragraphs to stored segments by content, preserving
 * approval status across edits.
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

  // Build lookup from normalized text → stored segment
  const storedByText = new Map<string, Segment>();
  for (const seg of storedSegments) {
    const key = normalize(seg.text);
    // First match wins (if duplicates exist)
    if (!storedByText.has(key)) {
      storedByText.set(key, seg);
    }
  }

  // Track which stored segments were matched (to avoid double-matching)
  const matched = new Set<string>();

  const segments: Segment[] = paragraphs.map((para) => {
    const key = normalize(para.text);
    const existing = storedByText.get(key);

    if (existing && !matched.has(existing.id)) {
      // Exact match — retain status
      matched.add(existing.id);
      return {
        id: existing.id,
        text: para.text,
        status: existing.status ?? 'draft',
      };
    }

    // No exact match — new paragraph gets draft status
    return {
      id: nanoid(),
      text: para.text,
      status: 'draft' as SegmentStatus,
    };
  });

  // Check for stored segments that were approved but not matched
  // (content changed → transition to edited)
  // We do a second pass: for each unmatched stored segment that was approved,
  // try to find a new segment at a similar position that might be its edit
  const unmatchedStored = storedSegments.filter((s) => !matched.has(s.id));
  const unmatchedNew = segments.filter(
    (s) => s.status === 'draft' && !storedSegments.some((st) => st.id === s.id)
  );

  // Simple positional matching for unmatched pairs
  // If an approved/edited segment was at position N and a new draft is also at position N,
  // assume it's an edit of that segment
  for (const stored of unmatchedStored) {
    if (stored.status !== 'approved' && stored.status !== 'edited') continue;

    const storedIdx = storedSegments.indexOf(stored);
    if (storedIdx < unmatchedNew.length) {
      const newSeg = unmatchedNew[storedIdx];
      if (newSeg && newSeg.status === 'draft') {
        // Inherit the segment ID and transition to edited
        newSeg.id = stored.id;
        newSeg.status = 'edited';
        transitions.push({
          segmentId: stored.id,
          from: stored.status,
          to: 'edited',
        });
      }
    }
  }

  return { segments, transitions };
}
