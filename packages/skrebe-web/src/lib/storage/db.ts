import Dexie, { type Table } from 'dexie';
import type { DocumentBundle, PartOfSpeech, Dialect } from '@papia/text-core';

export type BundleRecord = DocumentBundle;

/**
 * User-added word entry for the global word list.
 * Stored in IndexedDB and merged with bundled wordlist at runtime.
 */
export interface UserWord {
  /** Unique identifier (nanoid) */
  id: string;
  /** Kriolu word (normalized, primary lookup key) */
  word: string;
  /** English translation */
  english?: string;
  /** Part of speech */
  pos?: PartOfSpeech;
  /** Dialect variant (badiu, sanpajudu, common) */
  dialect?: Dialect;
  /** ISO timestamp of creation */
  createdAt: string;
  /** How this word was added */
  source: 'user' | 'imported';
  /** Optional notes about usage or meaning */
  notes?: string;
}

export class BundleDatabase extends Dexie {
  bundles!: Table<BundleRecord, string>;
  userWords!: Table<UserWord, string>;

  constructor() {
    super('skrebe');

    // v1: Initial schema with bundles only
    this.version(1).stores({
      // Index by meta.id (primary key) and meta.updatedAt for sorting
      bundles: 'meta.id, meta.updatedAt',
    });

    // v2: Add userWords table for global user word list
    this.version(2).stores({
      bundles: 'meta.id, meta.updatedAt',
      // Primary key: id, indexes: word, pos, dialect, createdAt
      userWords: 'id, word, pos, dialect, createdAt',
    });
  }
}

// Singleton instance
export const db = new BundleDatabase();
