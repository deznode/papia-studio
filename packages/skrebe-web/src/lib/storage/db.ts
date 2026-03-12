import Dexie, { type Table } from 'dexie';
import type { DocumentBundle, PartOfSpeech, Dialect, GlossaryEntry } from '@papia/text-core';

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

/**
 * Global glossary entry stored in IndexedDB.
 * Same shape as GlossaryEntry from text-core.
 * Merged with per-bundle glossary at runtime (per-bundle wins on conflict).
 */
export type GlobalGlossaryEntry = GlossaryEntry;

export class BundleDatabase extends Dexie {
  bundles!: Table<BundleRecord, string>;
  userWords!: Table<UserWord, string>;
  globalGlossary!: Table<GlobalGlossaryEntry, string>;

  constructor() {
    super('skrebe');

    // v1: Initial schema with bundles only
    this.version(1).stores({
      bundles: 'meta.id, meta.updatedAt',
    });

    // v2: Add userWords table for global user word list
    this.version(2).stores({
      bundles: 'meta.id, meta.updatedAt',
      userWords: 'id, word, pos, dialect, createdAt',
    });

    // v3: Add globalGlossary table for device-local glossary entries
    // CRITICAL: re-declare ALL existing tables — omission would delete them
    this.version(3).stores({
      bundles: 'meta.id, meta.updatedAt',
      userWords: 'id, word, pos, dialect, createdAt',
      globalGlossary: 'id, source, policy',
    });
  }
}

// Singleton instance
export const db = new BundleDatabase();
