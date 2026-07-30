import { FENCE_RE, bodyLines } from "@/lib/docs/markdown-scan";

const WORDS_PER_MINUTE = 200;

/**
 * Whole minutes to read an article's prose, for the meta row.
 *
 * Front-matter and fenced code are excluded — a long sample command is not
 * reading time. Floored at 1 so a short how-to never renders "0 min read".
 * Called server-side, so the rendered value cannot hydrate-mismatch.
 */
export function estimateReadingTime(rawMdx: string): number {
  let words = 0;
  let inFence = false;

  for (const line of bodyLines(rawMdx)) {
    if (FENCE_RE.test(line)) {
      inFence = !inFence;
      continue;
    }
    if (inFence) continue;

    for (const token of line.split(/\s+/)) {
      if (token) words++;
    }
  }

  return Math.max(1, Math.round(words / WORDS_PER_MINUTE));
}
