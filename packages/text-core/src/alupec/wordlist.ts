/**
 * ALUPEC Word List Utilities
 *
 * Provides lookup functions for validating Kriolu words against
 * the extracted Peace Corps Dictionary word list.
 *
 * Schema v2 (per ADR-0011): variants are typed into three buckets —
 * dialect_variants (per-dialect), orthographic_variants, and synonyms.
 */

import wordlistData from "./alupec-wordlist.json" with { type: "json" };

/**
 * Part of speech categories
 */
export type PartOfSpeech =
  | "noun"
  | "verb"
  | "adj"
  | "adv"
  | "prep"
  | "conj"
  | "pron"
  | "intj"
  | "art"
  | "other"
  | "unknown";

/**
 * Dialect variants
 */
export type Dialect = "badiu" | "sanpajudu" | "common";

/**
 * Per-dialect variant buckets. Always present on every WordEntry (may be empty).
 * Per ADR-0011: keyed exclusively by 'badiu' and 'sanpajudu' (no 'common' bucket).
 */
export interface DialectVariants {
  badiu: string[];
  sanpajudu: string[];
}

/**
 * A single word entry from the dictionary (schema v2)
 */
export interface WordEntry {
  /** Kriolu word in ALUPEC spelling */
  word: string;
  /** English translation */
  english: string;
  /** Part of speech */
  pos?: PartOfSpeech | null;
  /** Dialect origin */
  dialect: Dialect;
  /** Whether spelling is verified ALUPEC */
  alupec_verified: boolean;
  /** Extraction confidence 0-1 */
  confidence: number;
  /** Per-dialect variant spellings (badiu / sanpajudu buckets) */
  dialect_variants: DialectVariants;
  /** Spelling-only variants (typo/orthographic differences of the same word) */
  orthographic_variants: string[];
  /** Distinct words with overlapping meaning (no reverse lookup map) */
  synonyms: string[];
}

/**
 * Word list statistics (schema v2)
 */
export interface WordListStats {
  total_entries: number;
  with_dialect_variants: number;
  with_orthographic_variants: number;
  with_synonyms: number;
  by_pos: Record<string, number>;
  unique_words: number;
}

/**
 * Complete word list with metadata
 */
export interface WordList {
  version: string;
  schema_version: number;
  source: string;
  generated_at: string;
  stats: WordListStats;
  entries: WordEntry[];
}

// Type-assert the imported JSON
const wordlist = wordlistData as WordList;

// Pre-compute lookup sets for O(1) access
const wordSet = new Set<string>(
  wordlist.entries.map((e) => e.word.toLowerCase())
);
const wordToEntry = new Map<string, WordEntry>();

/**
 * Reverse lookup: orthographic-variant spelling → canonical word.
 * Built from each entry's `orthographic_variants[]`.
 */
const orthographicToWord = new Map<string, string>();

/**
 * Reverse lookup: dialect-variant spelling → canonical word + originating dialect bucket.
 * Built from each entry's `dialect_variants.badiu` and `dialect_variants.sanpajudu`.
 *
 * NOTE: Synonyms intentionally have no reverse map (per ADR-0011 §Decision —
 * synonyms are discoverable only via parent entry).
 */
const dialectVariantToWord = new Map<
  string,
  { word: string; dialect: Dialect }
>();

// Build word-to-entry, orthographic, and dialect variant lookup maps.
for (const entry of wordlist.entries) {
  const lowerWord = entry.word.toLowerCase();
  wordToEntry.set(lowerWord, entry);

  for (const variant of entry.orthographic_variants) {
    orthographicToWord.set(variant.toLowerCase(), lowerWord);
  }

  for (const variant of entry.dialect_variants.badiu) {
    dialectVariantToWord.set(variant.toLowerCase(), {
      word: lowerWord,
      dialect: "badiu",
    });
  }
  for (const variant of entry.dialect_variants.sanpajudu) {
    dialectVariantToWord.set(variant.toLowerCase(), {
      word: lowerWord,
      dialect: "sanpajudu",
    });
  }
}

// Build digraph-specific sets for fast lookup
type Digraph = "dj" | "lh" | "nh" | "tx";
const DIGRAPHS: Digraph[] = ["dj", "lh", "nh", "tx"];
const digraphSets = new Map<Digraph, Set<string>>(
  DIGRAPHS.map((d) => [d, new Set<string>()])
);

for (const entry of wordlist.entries) {
  const word = entry.word.toLowerCase();
  for (const digraph of DIGRAPHS) {
    if (word.includes(digraph)) {
      digraphSets.get(digraph)!.add(word);
    }
  }
}

/**
 * Get the complete word list
 */
export function getWordList(): WordList {
  return wordlist;
}

/**
 * Get all word entries
 */
export function getEntries(): readonly WordEntry[] {
  return wordlist.entries;
}

/**
 * Check if a word exists in the word list
 */
export function hasWord(word: string): boolean {
  return wordSet.has(word.toLowerCase());
}

/**
 * Get entry for a word
 */
export function getEntry(word: string): WordEntry | undefined {
  return wordToEntry.get(word.toLowerCase());
}

// ---------------------------------------------------------------------------
// Typed variant APIs (schema v2 — per ADR-0011)
// ---------------------------------------------------------------------------

/**
 * Check if a string is a known orthographic variant (spelling-only) of a word.
 */
export function isOrthographicVariant(text: string): boolean {
  return orthographicToWord.has(text.toLowerCase());
}

/**
 * Get the canonical ALUPEC spelling for an orthographic variant.
 * Returns undefined if not a known orthographic variant.
 */
export function getOrthographicCorrection(variant: string): string | undefined {
  return orthographicToWord.get(variant.toLowerCase());
}

/**
 * Check if a string is a known dialect variant. If yes, returns the canonical
 * word along with the dialect bucket the variant came from. Returns undefined
 * if not a known dialect variant.
 */
export function isDialectVariant(
  text: string
): { word: string; dialect: Dialect } | undefined {
  return dialectVariantToWord.get(text.toLowerCase());
}

/**
 * Get dialect variants for a word. Without a `dialect` argument, returns
 * the flattened union of badiu + sanpajudu. With a dialect, returns only
 * that bucket. Returns [] if the word is unknown or has no dialect variants.
 */
export function getDialectVariants(word: string, dialect?: Dialect): string[] {
  const entry = getEntry(word);
  if (!entry) return [];
  if (dialect === "badiu") return [...entry.dialect_variants.badiu];
  if (dialect === "sanpajudu") return [...entry.dialect_variants.sanpajudu];
  if (dialect === "common") return [];
  return [...entry.dialect_variants.badiu, ...entry.dialect_variants.sanpajudu];
}

/**
 * Get orthographic variants for a word. Returns [] if word is unknown or has none.
 */
export function getOrthographicVariants(word: string): string[] {
  const entry = getEntry(word);
  return entry ? [...entry.orthographic_variants] : [];
}

/**
 * Get synonyms for a word. Returns [] if word is unknown or has none.
 */
export function getSynonyms(word: string): string[] {
  const entry = getEntry(word);
  return entry ? [...entry.synonyms] : [];
}

// ---------------------------------------------------------------------------
// Digraph + POS utilities
// ---------------------------------------------------------------------------

/**
 * Check if a word contains a specific digraph
 */
export function hasDigraph(word: string, digraph: Digraph): boolean {
  return digraphSets.get(digraph)!.has(word.toLowerCase());
}

/**
 * Get all words containing a specific digraph
 */
export function getWordsWithDigraph(digraph: Digraph): string[] {
  return Array.from(digraphSets.get(digraph)!);
}

/**
 * Check if a word is a verb
 */
export function isVerb(word: string): boolean {
  const entry = getEntry(word);
  return entry?.pos === "verb";
}

/**
 * Check if a word is a noun
 */
export function isNoun(word: string): boolean {
  const entry = getEntry(word);
  return entry?.pos === "noun";
}

/**
 * Get words by part of speech
 */
export function getWordsByPos(pos: PartOfSpeech): WordEntry[] {
  return wordlist.entries.filter((e) => e.pos === pos);
}

/**
 * Search words by prefix
 */
export function searchByPrefix(prefix: string): WordEntry[] {
  const lowerPrefix = prefix.toLowerCase();
  return wordlist.entries.filter((e) =>
    e.word.toLowerCase().startsWith(lowerPrefix)
  );
}

/** Minimum confidence to use an entry as a suggestion */
export const MIN_SUGGESTION_CONFIDENCE = 0.5;

/** Known false positives for digraph suggestions */
const DJ_EXCEPTIONS = new Set(["ja", "ju", "je"]);
const LH_EXCEPTIONS = new Set<string>();
const NH_EXCEPTIONS = new Set<string>();

/**
 * Check if an entry meets the confidence threshold for suggestions
 */
function meetsConfidence(word: string): boolean {
  const entry = getEntry(word);
  return entry !== undefined && entry.confidence >= MIN_SUGGESTION_CONFIDENCE;
}

/**
 * Find the DJ-form of a word if it exists
 * e.g., "janta" -> "djanta" if "djanta" is in word list
 *
 * Skips known exceptions and low-confidence entries.
 */
export function findDjForm(word: string): string | undefined {
  const lowerWord = word.toLowerCase();

  // Skip known exceptions
  if (DJ_EXCEPTIONS.has(lowerWord)) return undefined;

  // If word starts with 'j', try replacing with 'dj'
  if (lowerWord.startsWith("j")) {
    const djForm = "dj" + lowerWord.slice(1);
    if (hasWord(djForm) && meetsConfidence(djForm)) {
      return djForm;
    }
  }

  // Check if the word itself is a known orthographic variant pointing to a dj-word
  const correct = getOrthographicCorrection(lowerWord);
  if (correct && correct.includes("dj") && meetsConfidence(correct)) {
    return correct;
  }

  return undefined;
}

/**
 * Find the LH-form of a word if it exists
 * e.g., "familia" -> "familha" if "familha" is in word list
 *
 * Skips known exceptions and low-confidence entries.
 */
export function findLhForm(word: string): string | undefined {
  const lowerWord = word.toLowerCase();

  if (LH_EXCEPTIONS.has(lowerWord)) return undefined;

  // Try replacing 'li' with 'lh' at various positions
  const liIndex = lowerWord.indexOf("li");
  if (liIndex !== -1) {
    const lhForm =
      lowerWord.slice(0, liIndex) + "lh" + lowerWord.slice(liIndex + 2);
    if (hasWord(lhForm) && meetsConfidence(lhForm)) {
      return lhForm;
    }
  }

  // Try replacing 'ly' with 'lh'
  const lyIndex = lowerWord.indexOf("ly");
  if (lyIndex !== -1) {
    const lhForm =
      lowerWord.slice(0, lyIndex) + "lh" + lowerWord.slice(lyIndex + 2);
    if (hasWord(lhForm) && meetsConfidence(lhForm)) {
      return lhForm;
    }
  }

  return undefined;
}

/**
 * Find the NH-form of a word if it exists
 * e.g., "nino" -> "ninho" if patterns suggest it
 *
 * Skips known exceptions and low-confidence entries.
 */
export function findNhForm(word: string): string | undefined {
  const lowerWord = word.toLowerCase();

  if (NH_EXCEPTIONS.has(lowerWord)) return undefined;

  // Try replacing 'ni' with 'nh' at various positions
  const niIndex = lowerWord.indexOf("ni");
  if (niIndex !== -1) {
    const nhForm =
      lowerWord.slice(0, niIndex) + "nh" + lowerWord.slice(niIndex + 2);
    if (hasWord(nhForm) && meetsConfidence(nhForm)) {
      return nhForm;
    }
  }

  // Try replacing 'ny' with 'nh'
  const nyIndex = lowerWord.indexOf("ny");
  if (nyIndex !== -1) {
    const nhForm =
      lowerWord.slice(0, nyIndex) + "nh" + lowerWord.slice(nyIndex + 2);
    if (hasWord(nhForm) && meetsConfidence(nhForm)) {
      return nhForm;
    }
  }

  return undefined;
}

// Lazy-initialized POS sets for O(1) lookup
let _verbSet: Set<string> | null = null;
let _nonVerbSet: Set<string> | null = null;

export function getVerbSet(): Set<string> {
  if (!_verbSet) {
    _verbSet = new Set<string>();
    for (const entry of wordlist.entries) {
      if (entry.pos === "verb") {
        _verbSet.add(entry.word.toLowerCase());
      }
    }
  }
  return _verbSet;
}

/** Includes nouns, adjectives, adverbs, etc. Excludes 'unknown' and null POS. */
export function getNonVerbSet(): Set<string> {
  if (!_nonVerbSet) {
    _nonVerbSet = new Set<string>();
    for (const entry of wordlist.entries) {
      if (entry.pos && entry.pos !== "verb" && entry.pos !== "unknown") {
        _nonVerbSet.add(entry.word.toLowerCase());
      }
    }
  }
  return _nonVerbSet;
}

export function getStats(): WordListStats {
  return wordlist.stats;
}
