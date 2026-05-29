/**
 * UserWordService - CRUD operations for user-added words
 *
 * Provides persistent storage for user-added word entries in IndexedDB.
 * These words are merged with the bundled word list at runtime to extend
 * vocabulary recognition and suppress false positive linter warnings.
 */

import { nanoid } from "nanoid";
import { db, type CorrectionFlag, type UserWord } from "./db";
import type { PartOfSpeech, Dialect } from "@papia/text-core";

/**
 * Input for creating a new user word entry.
 * ID and timestamps are generated automatically.
 */
export interface CreateUserWordInput {
  word: string;
  english?: string;
  pos?: PartOfSpeech;
  dialect?: Dialect;
  notes?: string;
  source?: "user" | "imported";
}

/**
 * Input for updating an existing user word entry.
 */
export interface UpdateUserWordInput {
  word?: string;
  english?: string;
  pos?: PartOfSpeech;
  dialect?: Dialect;
  notes?: string;
}

/**
 * Service for managing user-added word entries in IndexedDB.
 */
export const UserWordService = {
  /**
   * Create a new user word entry.
   * @returns The created word entry with generated ID and timestamp.
   */
  async create(input: CreateUserWordInput): Promise<UserWord> {
    const entry: UserWord = {
      id: nanoid(),
      word: normalizeWord(input.word),
      english: input.english,
      pos: input.pos,
      dialect: input.dialect,
      notes: input.notes,
      source: input.source ?? "user",
      createdAt: new Date().toISOString(),
    };

    await db.userWords.add(entry);
    return entry;
  },

  /**
   * Get a user word entry by ID.
   */
  async getById(id: string): Promise<UserWord | undefined> {
    return db.userWords.get(id);
  },

  /**
   * Get all user word entries.
   * @returns Array of all user words, sorted by creation date (newest first).
   */
  async getAll(): Promise<UserWord[]> {
    return db.userWords.orderBy("createdAt").reverse().toArray();
  },

  /**
   * Search for user words by word text (case-insensitive prefix match).
   */
  async searchByWord(query: string): Promise<UserWord[]> {
    const normalized = normalizeWord(query);
    return db.userWords
      .where("word")
      .startsWithIgnoreCase(normalized)
      .toArray();
  },

  /**
   * Get user words by dialect.
   */
  async getByDialect(dialect: Dialect): Promise<UserWord[]> {
    return db.userWords.where("dialect").equals(dialect).toArray();
  },

  /**
   * Check if a word exists in user word list.
   */
  async hasWord(word: string): Promise<boolean> {
    const normalized = normalizeWord(word);
    const count = await db.userWords.where("word").equals(normalized).count();
    return count > 0;
  },

  /**
   * Update an existing user word entry.
   */
  async update(
    id: string,
    input: UpdateUserWordInput
  ): Promise<UserWord | undefined> {
    const existing = await db.userWords.get(id);
    if (!existing) {
      return undefined;
    }

    const updates: Partial<UserWord> = {
      ...(input.word !== undefined && { word: normalizeWord(input.word) }),
      ...(input.english !== undefined && { english: input.english }),
      ...(input.pos !== undefined && { pos: input.pos }),
      ...(input.dialect !== undefined && { dialect: input.dialect }),
      ...(input.notes !== undefined && { notes: input.notes }),
    };

    await db.userWords.update(id, updates);
    return { ...existing, ...updates };
  },

  /**
   * Delete a user word entry by ID.
   */
  async delete(id: string): Promise<boolean> {
    const existing = await db.userWords.get(id);
    if (!existing) {
      return false;
    }
    await db.userWords.delete(id);
    return true;
  },

  /**
   * Delete all user words.
   */
  async deleteAll(): Promise<number> {
    const count = await db.userWords.count();
    await db.userWords.clear();
    return count;
  },

  /**
   * Export all user words as JSON.
   */
  async exportJSON(): Promise<string> {
    const words = await db.userWords.toArray();
    return JSON.stringify(words, null, 2);
  },

  /**
   * Import user words from JSON.
   * Existing words with the same ID will be overwritten.
   *
   * Spec 048 / T-28 (FR-015): every imported row receives
   * `flags: ["needs-review"]` so the editor's word panel triages new
   * arrivals exactly like `db.collectionEntries` writes in the dictionary
   * workbench. Existing flags on the import payload are preserved and
   * merged via a `Set` so re-importing a previously-curated dump doesn't
   * lose user state.
   *
   * @returns Number of words imported.
   */
  async importJSON(json: string): Promise<number> {
    const words: UserWord[] = JSON.parse(json);

    // Validate and normalize imported words
    const validWords = words
      .filter((w) => w.word && typeof w.word === "string")
      .map((w) => {
        const merged = new Set<CorrectionFlag>(w.flags ?? []);
        merged.add("needs-review");
        return {
          ...w,
          id: w.id || nanoid(),
          word: normalizeWord(w.word),
          source: "imported" as const,
          createdAt: w.createdAt || new Date().toISOString(),
          flags: Array.from(merged),
        };
      });

    await db.userWords.bulkPut(validWords);
    return validWords.length;
  },

  /**
   * Get count of user words.
   */
  async count(): Promise<number> {
    return db.userWords.count();
  },
};

/**
 * Normalize a word for consistent storage and lookup.
 * - Trims whitespace
 * - Converts to lowercase
 */
function normalizeWord(word: string): string {
  return word.trim().toLowerCase();
}
