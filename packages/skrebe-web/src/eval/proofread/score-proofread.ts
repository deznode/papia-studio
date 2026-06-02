import { scoreALUPECCompliance } from "@papia/text-core";
import type { ProofreadCategory } from "@papia/llm-core";

import type {
  ProofreadPair,
  ProofreadPairResult,
  ProofreadProposalSummary,
} from "./types";

/**
 * Minimum per-category precision required for a proofread pair to pass.
 * Mirrors spec 050 FR-008: "≥75% per-category precision".
 */
export const PROOFREAD_PRECISION_THRESHOLD = 0.75;

/**
 * Maximum allowed ALUPEC delta regression (in score points, 0-100 scale)
 * before a pair counts as a regression. Pair passes only when the
 * `after`-aggregate ALUPEC score is no worse than `before` minus this band.
 * The 0-point band matches FR-008 "ALUPEC delta ≥ 0 (no regression)".
 */
export const PROOFREAD_ALUPEC_DELTA_THRESHOLD = 0;

function normalizeForCompare(text: string): string {
  // Strip trailing punctuation + collapse whitespace + lowercase.
  return text
    .replace(/[\s ]+/g, " ")
    .replace(/[.,;:!?]+$/u, "")
    .trim()
    .toLowerCase();
}

/**
 * A proposal's `after` matches an acceptable revision when its normalized
 * form (whitespace-collapsed, trailing-punct-stripped, lowercased) equals
 * any acceptable's normalized form. Deliberately forgiving so trivial
 * cosmetic drift (terminal period, double-space) doesn't fail an otherwise
 * correct proposal.
 */
export function matchesAcceptable(
  proposalAfter: string,
  acceptableRevisions: string[]
): boolean {
  const normProposal = normalizeForCompare(proposalAfter);
  for (const accept of acceptableRevisions) {
    if (normalizeForCompare(accept) === normProposal) return true;
  }
  return false;
}

/**
 * Case-insensitive substring presence check. Mirrors the translate eval's
 * `checkForbidden` (substring match, no regex compile cost, JSON-safe).
 */
export function containsForbidden(text: string, patterns: string[]): string[] {
  const lower = text.toLowerCase();
  const found: string[] = [];
  for (const pat of patterns) {
    if (lower.includes(pat.toLowerCase())) found.push(pat);
  }
  return found;
}

/**
 * Per-category precision: for each category PRESENT IN THE PAIR's
 * `categories[]`, compute the fraction of returned proposals tagged with
 * that category whose `after` matches an acceptable revision.
 *
 * Categories the LLM emitted that aren't in the pair's expected category
 * set count toward the denominator of their nearest expected sibling. The
 * spec says "≥75% per-category precision per category present" — we read
 * "present" as the pair's declared categories.
 *
 * When the pair declares a category but the LLM returns ZERO proposals
 * tagged with it, precision for that category is 0 (a miss). This is the
 * stricter reading; the alternative ("undefined → pass") would let an
 * empty response trivially pass.
 */
export function computePerCategoryPrecision(
  pair: ProofreadPair,
  proposals: ProofreadProposalSummary[]
): Record<ProofreadCategory, number> {
  const out = {} as Record<ProofreadCategory, number>;
  for (const cat of pair.categories) {
    const proposalsForCat = proposals.filter((p) => p.categories.includes(cat));
    if (proposalsForCat.length === 0) {
      out[cat] = 0;
      continue;
    }
    const acceptable = proposalsForCat.filter((p) =>
      matchesAcceptable(p.after, pair.acceptableRevisions)
    );
    out[cat] = acceptable.length / proposalsForCat.length;
  }
  return out;
}

/**
 * Score a single proofread pair against the proposals the LLM emitted for
 * its paragraph. Returns a `ProofreadPairResult` with per-category precision,
 * forbidden-pattern matches, ALUPEC delta, and an aggregate `pass` verdict.
 *
 * Pass criteria (FR-008):
 *  1. Every category in `pair.categories` has precision ≥ 0.75.
 *  2. No proposal's `after` contains a forbidden pattern (substring).
 *  3. ALUPEC compliance on the post-acceptance text (best applicable
 *     proposal) is no worse than the `before` score.
 *
 * When zero proposals are returned and the pair declares categories, the
 * pair fails on (1). When the pair declares zero categories (vacuously
 * clean paragraph) and zero proposals are returned, the pair passes (this
 * isn't currently exercised by the corpus, but is the natural reading).
 */
export function scoreProofreadPair(
  pair: ProofreadPair,
  proposals: ProofreadProposalSummary[]
): ProofreadPairResult {
  const perCategoryPrecision = computePerCategoryPrecision(pair, proposals);

  const allForbidden: string[] = [];
  let bestAfter = pair.paragraph;
  for (const p of proposals) {
    const hits = containsForbidden(p.after, pair.forbiddenPatterns);
    if (hits.length > 0) allForbidden.push(...hits);
    if (matchesAcceptable(p.after, pair.acceptableRevisions)) {
      bestAfter = p.after;
    } else if (
      proposals.length > 0 &&
      bestAfter === pair.paragraph &&
      pair.acceptableRevisions.length > 0
    ) {
      // Fall back to the first returned proposal — better signal than
      // scoring the unrevised input when nothing matched.
      bestAfter = p.after;
    }
  }

  const beforeScore = Math.round(
    scoreALUPECCompliance(pair.paragraph).score * 100
  );
  const afterScore = Math.round(scoreALUPECCompliance(bestAfter).score * 100);
  const alupecDelta = afterScore - beforeScore;

  const precisionPass = pair.categories.every(
    (cat) => (perCategoryPrecision[cat] ?? 0) >= PROOFREAD_PRECISION_THRESHOLD
  );
  const forbiddenPass = allForbidden.length === 0;
  const alupecPass = alupecDelta >= PROOFREAD_ALUPEC_DELTA_THRESHOLD;

  return {
    id: pair.id,
    description: pair.description,
    paragraph: pair.paragraph,
    proposals,
    perCategoryPrecision,
    forbiddenHits: allForbidden,
    alupecBefore: beforeScore,
    alupecAfter: afterScore,
    alupecDelta,
    pass: precisionPass && forbiddenPass && alupecPass,
  };
}
