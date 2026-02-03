/**
 * MergedWordList - Combined bundled and user word lists
 *
 * Provides O(1) lookup for words from both the bundled Peace Corps Dictionary
 * and user-added words. User words take precedence when there are conflicts.
 *
 * Usage:
 *   const merged = new MergedWordList(userWords);
 *   merged.hasWord('djanta');  // true if in bundled or user list
 */

import type { DialectPreference } from './types';
import type { Dialect } from '../dialect/mapping';
import { isDialectCompatible } from '../dialect/mapping';
import {
  type WordEntry,
  type PartOfSpeech,
  hasWord as bundledHasWord,
  getEntry as bundledGetEntry,
  getEntries as bundledGetEntries,
} from './wordlist';

/**
 * User word entry structure (matches IndexedDB schema)
 */
export interface UserWordEntry {
  id: string;
  word: string;
  english?: string;
  pos?: PartOfSpeech;
  dialect?: Dialect;
  createdAt: string;
  source: 'user' | 'imported';
  notes?: string;
}

/**
 * Unified word entry for merged results
 */
export interface MergedWordEntry {
  word: string;
  english?: string;
  pos?: PartOfSpeech | null;
  dialect: Dialect;
  source: 'bundled' | 'user' | 'imported';
  /** Original user entry if from user list */
  userEntry?: UserWordEntry;
  /** Original bundled entry if from bundled list */
  bundledEntry?: WordEntry;
}

/**
 * MergedWordList combines bundled dictionary entries with user-added words.
 *
 * Features:
 * - O(1) word lookup via Map/Set
 * - User words override bundled words on conflict
 * - Dialect filtering support
 * - Compatible with existing wordlist API
 */
export class MergedWordList {
  private userWordSet: Set<string>;
  private userWordMap: Map<string, UserWordEntry>;
  private allWords: Set<string>;

  /**
   * Create a new merged word list.
   * @param userWords Array of user-added word entries
   */
  constructor(userWords: UserWordEntry[] = []) {
    this.userWordSet = new Set<string>();
    this.userWordMap = new Map<string, UserWordEntry>();
    this.allWords = new Set<string>();

    // Index user words
    for (const entry of userWords) {
      const normalized = entry.word.toLowerCase();
      this.userWordSet.add(normalized);
      this.userWordMap.set(normalized, entry);
      this.allWords.add(normalized);
    }

    // Add bundled words to allWords set
    for (const entry of bundledGetEntries()) {
      this.allWords.add(entry.word.toLowerCase());
    }
  }

  /**
   * Check if a word exists in either bundled or user word list.
   */
  hasWord(word: string): boolean {
    const normalized = word.toLowerCase();
    return this.allWords.has(normalized);
  }

  /**
   * Check if a word is a user-added word.
   */
  isUserWord(word: string): boolean {
    return this.userWordSet.has(word.toLowerCase());
  }

  /**
   * Check if a word is from the bundled dictionary.
   */
  isBundledWord(word: string): boolean {
    return bundledHasWord(word);
  }

  /**
   * Get the merged entry for a word.
   * User entries take precedence over bundled entries.
   */
  getEntry(word: string): MergedWordEntry | undefined {
    const normalized = word.toLowerCase();

    // Check user words first (higher priority)
    const userEntry = this.userWordMap.get(normalized);
    if (userEntry) {
      return this.userEntryToMerged(userEntry);
    }

    // Fall back to bundled
    const bundledEntry = bundledGetEntry(normalized);
    if (bundledEntry) {
      return this.bundledEntryToMerged(bundledEntry);
    }

    return undefined;
  }

  /**
   * Get all user word entries.
   */
  getUserWords(): UserWordEntry[] {
    return Array.from(this.userWordMap.values());
  }

  /**
   * Get count of user words.
   */
  getUserWordCount(): number {
    return this.userWordSet.size;
  }

  /**
   * Get total word count (bundled + user, deduplicated).
   */
  getTotalWordCount(): number {
    return this.allWords.size;
  }

  /**
   * Check if a word is compatible with a dialect preference.
   */
  isDialectCompatible(word: string, preference: DialectPreference): boolean {
    const entry = this.getEntry(word);
    if (!entry) return false;
    if (preference === 'general') return true;
    return isDialectCompatible(entry.dialect, preference);
  }

  /**
   * Filter all words by dialect preference.
   * Returns merged entries that match the dialect.
   */
  filterByDialect(preference: DialectPreference): MergedWordEntry[] {
    const results: MergedWordEntry[] = [];

    // Add matching user words
    for (const entry of this.userWordMap.values()) {
      const dialect = entry.dialect ?? 'common';
      if (isDialectCompatible(dialect, preference)) {
        results.push(this.userEntryToMerged(entry));
      }
    }

    // Add matching bundled words (skip if user word exists)
    for (const entry of bundledGetEntries()) {
      const normalized = entry.word.toLowerCase();
      if (!this.userWordSet.has(normalized) && isDialectCompatible(entry.dialect, preference)) {
        results.push(this.bundledEntryToMerged(entry));
      }
    }

    return results;
  }

  /** Convert a user entry to merged format */
  private userEntryToMerged(entry: UserWordEntry): MergedWordEntry {
    return {
      word: entry.word,
      english: entry.english,
      pos: entry.pos,
      dialect: entry.dialect ?? 'common',
      source: entry.source,
      userEntry: entry,
    };
  }

  /** Convert a bundled entry to merged format */
  private bundledEntryToMerged(entry: WordEntry): MergedWordEntry {
    return {
      word: entry.word,
      english: entry.english,
      pos: entry.pos,
      dialect: entry.dialect,
      source: 'bundled',
      bundledEntry: entry,
    };
  }

  /**
   * Search words by prefix.
   * Returns merged entries matching the prefix.
   */
  searchByPrefix(prefix: string, limit = 50): MergedWordEntry[] {
    const normalizedPrefix = prefix.toLowerCase();
    const results: MergedWordEntry[] = [];
    const seen = new Set<string>();

    // Search user words first (higher priority)
    for (const entry of this.userWordMap.values()) {
      if (entry.word.toLowerCase().startsWith(normalizedPrefix)) {
        seen.add(entry.word.toLowerCase());
        results.push(this.userEntryToMerged(entry));
        if (results.length >= limit) return results;
      }
    }

    // Search bundled words (skip if already seen)
    for (const entry of bundledGetEntries()) {
      const normalized = entry.word.toLowerCase();
      if (normalized.startsWith(normalizedPrefix) && !seen.has(normalized)) {
        results.push(this.bundledEntryToMerged(entry));
        if (results.length >= limit) return results;
      }
    }

    return results;
  }
}

/**
 * Create a new merged word list instance.
 */
export function createMergedWordList(userWords: UserWordEntry[] = []): MergedWordList {
  return new MergedWordList(userWords);
}
