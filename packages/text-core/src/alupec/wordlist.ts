/**
 * ALUPEC Word List Utilities
 *
 * Provides lookup functions for validating Kriolu words against
 * the extracted Peace Corps Dictionary word list.
 *
 * Used by word-list-aware rules (digraphs, etc.) to validate matches
 * and reduce false positives.
 */

import wordlistData from './alupec-wordlist.json';

/**
 * Part of speech categories
 */
export type PartOfSpeech =
  | 'noun'
  | 'verb'
  | 'adj'
  | 'adv'
  | 'prep'
  | 'conj'
  | 'pron'
  | 'intj'
  | 'art'
  | 'other'
  | 'unknown';

/**
 * Dialect variants
 */
export type Dialect = 'badiu' | 'sanpajudu' | 'common';

/**
 * A single word entry from the dictionary
 */
export interface WordEntry {
  /** Kriolu word in ALUPEC spelling */
  word: string;
  /** English translation */
  english: string;
  /** Alternative spellings (non-ALUPEC variants) */
  variants: string[];
  /** Part of speech */
  pos?: PartOfSpeech | null;
  /** Dialect origin */
  dialect: Dialect;
  /** Whether spelling is verified ALUPEC */
  alupec_verified: boolean;
  /** Extraction confidence 0-1 */
  confidence: number;
}

/**
 * Word list statistics
 */
export interface WordListStats {
  total_entries: number;
  with_variants: number;
  by_pos: Record<string, number>;
  unique_words: number;
}

/**
 * Complete word list with metadata
 */
export interface WordList {
  version: string;
  source: string;
  generated_at: string;
  stats: WordListStats;
  entries: WordEntry[];
}

// Type-assert the imported JSON
const wordlist = wordlistData as WordList;

// Pre-compute lookup sets for O(1) access
const wordSet = new Set<string>(wordlist.entries.map((e) => e.word.toLowerCase()));
const variantToWord = new Map<string, string>();
const wordToEntry = new Map<string, WordEntry>();

// Build variant lookup and word-to-entry map
for (const entry of wordlist.entries) {
  const lowerWord = entry.word.toLowerCase();
  wordToEntry.set(lowerWord, entry);

  for (const variant of entry.variants) {
    const lowerVariant = variant.toLowerCase();
    variantToWord.set(lowerVariant, lowerWord);
  }
}

// Build digraph-specific sets for fast lookup
const djWords = new Set<string>();
const lhWords = new Set<string>();
const nhWords = new Set<string>();
const txWords = new Set<string>();

for (const entry of wordlist.entries) {
  const word = entry.word.toLowerCase();
  if (word.includes('dj')) djWords.add(word);
  if (word.includes('lh')) lhWords.add(word);
  if (word.includes('nh')) nhWords.add(word);
  if (word.includes('tx')) txWords.add(word);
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

/**
 * Check if a string is a known variant of a word
 */
export function isVariant(text: string): boolean {
  return variantToWord.has(text.toLowerCase());
}

/**
 * Get the correct ALUPEC spelling for a variant
 * Returns undefined if not a known variant
 */
export function getCorrectSpelling(variant: string): string | undefined {
  return variantToWord.get(variant.toLowerCase());
}

/**
 * Get all variants for a word
 */
export function getVariants(word: string): string[] {
  const entry = getEntry(word);
  return entry?.variants ?? [];
}

/**
 * Check if a word contains a specific digraph
 */
export function hasDigraph(
  word: string,
  digraph: 'dj' | 'lh' | 'nh' | 'tx'
): boolean {
  const lowerWord = word.toLowerCase();
  switch (digraph) {
    case 'dj':
      return djWords.has(lowerWord);
    case 'lh':
      return lhWords.has(lowerWord);
    case 'nh':
      return nhWords.has(lowerWord);
    case 'tx':
      return txWords.has(lowerWord);
  }
}

/**
 * Get all words containing a specific digraph
 */
export function getWordsWithDigraph(
  digraph: 'dj' | 'lh' | 'nh' | 'tx'
): string[] {
  switch (digraph) {
    case 'dj':
      return Array.from(djWords);
    case 'lh':
      return Array.from(lhWords);
    case 'nh':
      return Array.from(nhWords);
    case 'tx':
      return Array.from(txWords);
  }
}

/**
 * Check if a word is a verb
 */
export function isVerb(word: string): boolean {
  const entry = getEntry(word);
  return entry?.pos === 'verb';
}

/**
 * Check if a word is a noun
 */
export function isNoun(word: string): boolean {
  const entry = getEntry(word);
  return entry?.pos === 'noun';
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
const MIN_SUGGESTION_CONFIDENCE = 0.5;

/** Known false positives for digraph suggestions */
const DJ_EXCEPTIONS = new Set(['ja', 'ju', 'je']);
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
  if (lowerWord.startsWith('j')) {
    const djForm = 'dj' + lowerWord.slice(1);
    if (hasWord(djForm) && meetsConfidence(djForm)) {
      return djForm;
    }
  }

  // Check if the word itself is in variants pointing to a dj-word
  const correct = getCorrectSpelling(lowerWord);
  if (correct && correct.includes('dj') && meetsConfidence(correct)) {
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
  const liIndex = lowerWord.indexOf('li');
  if (liIndex !== -1) {
    const lhForm = lowerWord.slice(0, liIndex) + 'lh' + lowerWord.slice(liIndex + 2);
    if (hasWord(lhForm) && meetsConfidence(lhForm)) {
      return lhForm;
    }
  }

  // Try replacing 'ly' with 'lh'
  const lyIndex = lowerWord.indexOf('ly');
  if (lyIndex !== -1) {
    const lhForm = lowerWord.slice(0, lyIndex) + 'lh' + lowerWord.slice(lyIndex + 2);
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
  const niIndex = lowerWord.indexOf('ni');
  if (niIndex !== -1) {
    const nhForm = lowerWord.slice(0, niIndex) + 'nh' + lowerWord.slice(niIndex + 2);
    if (hasWord(nhForm) && meetsConfidence(nhForm)) {
      return nhForm;
    }
  }

  // Try replacing 'ny' with 'nh'
  const nyIndex = lowerWord.indexOf('ny');
  if (nyIndex !== -1) {
    const nhForm = lowerWord.slice(0, nyIndex) + 'nh' + lowerWord.slice(nyIndex + 2);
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
      if (entry.pos === 'verb') {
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
      if (entry.pos && entry.pos !== 'verb' && entry.pos !== 'unknown') {
        _nonVerbSet.add(entry.word.toLowerCase());
      }
    }
  }
  return _nonVerbSet;
}

export function getStats(): WordListStats {
  return wordlist.stats;
}
