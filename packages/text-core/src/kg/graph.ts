/**
 * Knowledge Graph Phase 1 — Word-node graph over the static ALUPEC wordlist.
 *
 * A thin facade that builds a variant → canonical reverse index at module load.
 * No IndexedDB, no data duplication: pure functions over `wordlist.ts`.
 */

import {
  getEntries,
  getOrthographicVariants,
  getDialectVariants,
  getSynonyms,
  type Dialect,
  type WordEntry,
} from "../alupec/wordlist.js";
import type { CanonicalMatch } from "./types.js";

/** Build the variant → canonical reverse index from wordlist entries. Pure. */
export function buildReverseIndex(
  entries: readonly WordEntry[]
): Map<string, CanonicalMatch[]> {
  const index = new Map<string, CanonicalMatch[]>();
  const push = (variant: string, match: CanonicalMatch): void => {
    const key = variant.toLowerCase();
    const list = index.get(key);
    if (list) list.push(match);
    else index.set(key, [match]);
  };

  for (const entry of entries) {
    const word = entry.word.toLowerCase();
    const base = {
      word,
      confidence: entry.confidence,
      alupecVerified: entry.alupec_verified,
    };
    for (const v of entry.orthographic_variants) {
      push(v, { ...base, relation: "orthographicVariantOf" });
    }
    for (const v of entry.dialect_variants.badiu) {
      push(v, { ...base, relation: "dialectVariantOf", dialect: "badiu" });
    }
    for (const v of entry.dialect_variants.sanpajudu) {
      push(v, { ...base, relation: "dialectVariantOf", dialect: "sanpajudu" });
    }
    for (const s of entry.synonyms) {
      push(s, { ...base, relation: "synonymOf" });
    }
  }
  return index;
}

/** Rank matches: alupec-verified first, then confidence desc, then word asc. Pure. */
export function rankCanonicalMatches(
  matches: CanonicalMatch[]
): CanonicalMatch[] {
  return [...matches].sort((a, b) => {
    if (a.alupecVerified !== b.alupecVerified) return a.alupecVerified ? -1 : 1;
    if (a.confidence !== b.confidence) return b.confidence - a.confidence;
    return a.word.localeCompare(b.word);
  });
}

// Module-level index built once from the static wordlist.
const reverseIndex = buildReverseIndex(getEntries());

/** All canonicals a variant maps to, ranked best-first. `[]` if unknown. */
export function getCanonical(variant: string): CanonicalMatch[] {
  const matches = reverseIndex.get(variant.toLowerCase());
  return matches ? rankCanonicalMatches(matches) : [];
}

export interface WordVariants {
  orthographic: string[];
  dialect: string[];
  synonym: string[];
}

/** Forward edges for a headword. Empty arrays if unknown. */
export function getVariants(word: string): WordVariants {
  // Reuse the wordlist's existing forward accessors (each returns [] if unknown)
  // rather than re-deriving the edges from the raw entry shape.
  return {
    orthographic: getOrthographicVariants(word),
    dialect: getDialectVariants(word),
    synonym: getSynonyms(word),
  };
}

// Distinct orthographic variant strings, longest-first (for the linter scan).
const orthographicVariantStrings: readonly string[] = (() => {
  const set = new Set<string>();
  for (const [variant, matches] of reverseIndex) {
    if (matches.some((m) => m.relation === "orthographicVariantOf"))
      set.add(variant);
  }
  return [...set].sort((a, b) => b.length - a.length || a.localeCompare(b));
})();

/** Distinct orthographic variant strings, longest-first. */
export function getOrthographicVariantStrings(): readonly string[] {
  return orthographicVariantStrings;
}

/** One insertable alternative for a queried word, with provenance for grouping. */
export interface WordAlternative {
  word: string;
  kind: "canonical" | "synonym" | "dialect";
  dialect?: Dialect;
}

/** A queried word's alternatives: synonyms + dialect variants (+ canonical). */
export interface WordAlternatives {
  word: string;
  alternatives: WordAlternative[];
}

const ALT_KIND_RANK: Record<WordAlternative["kind"], number> = {
  canonical: 0,
  synonym: 1,
  dialect: 2,
};

/**
 * Assemble the insertable "word family" for a caret word: its synonyms and
 * dialect variants, plus the canonical headword when the query is itself a
 * variant. Orthographic variants are omitted (the linter corrects those the
 * other way) and the query word never appears in its own family.
 *
 * This is the first consumer of the graph's non-correction edges. Pure.
 */
export function getAlternatives(word: string): WordAlternatives {
  const key = word.toLowerCase();
  const seen = new Map<string, WordAlternative>();

  const add = (alt: WordAlternative): void => {
    const k = alt.word.toLowerCase();
    if (k === key || seen.has(k)) return;
    seen.set(k, alt);
  };

  const addFamilyOf = (headword: string, includeCanonical: boolean): void => {
    const hw = headword.toLowerCase();
    if (includeCanonical) add({ word: headword, kind: "canonical" });
    for (const s of getSynonyms(hw)) add({ word: s, kind: "synonym" });
    for (const d of getDialectVariants(hw, "badiu"))
      add({ word: d, kind: "dialect", dialect: "badiu" });
    for (const d of getDialectVariants(hw, "sanpajudu"))
      add({ word: d, kind: "dialect", dialect: "sanpajudu" });
  };

  // Query as headword: its own synonyms + dialect variants.
  addFamilyOf(key, false);

  // Query as variant: resolve to canonical(s) and pull their families in.
  for (const match of getCanonical(key)) {
    if (match.relation === "orthographicVariantOf") continue;
    addFamilyOf(match.word, true);
  }

  const alternatives = [...seen.values()].sort(
    (a, b) =>
      ALT_KIND_RANK[a.kind] - ALT_KIND_RANK[b.kind] ||
      a.word.localeCompare(b.word)
  );
  return { word: key, alternatives };
}
