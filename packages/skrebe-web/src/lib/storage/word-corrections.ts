/**
 * WordCorrectionService - CRUD operations for dictionary entry corrections
 *
 * Provides persistent storage for user corrections to bundled dictionary entries.
 * Corrections are overlaid on bundled entries at runtime, affecting both display
 * and ALUPEC linting. Supports patch export for developer review.
 */

import { nanoid } from "nanoid";
import {
  db,
  type WordCorrection,
  type CorrectionFields,
  type CorrectionFlag,
} from "./db";

/**
 * Input for creating a new word correction.
 * ID and timestamps are generated automatically.
 */
export interface CreateCorrectionInput {
  sourceId: string;
  originalWord: string;
  corrections: CorrectionFields;
  flags?: CorrectionFlag[];
  notes?: string;
  reviewedAt?: string;
}

/**
 * Input for updating an existing correction.
 */
export interface UpdateCorrectionInput {
  corrections?: CorrectionFields;
  flags?: CorrectionFlag[];
  notes?: string;
  reviewedAt?: string;
}

/**
 * Exported patch format for developer review.
 */
export interface CorrectionPatch {
  version: 1;
  sourceId: string;
  exportedAt: string;
  corrections: Array<{
    originalWord: string;
    fields: CorrectionFields;
  }>;
  flags: Array<{
    originalWord: string;
    flags: CorrectionFlag[];
  }>;
  stats: {
    totalCorrections: number;
    totalFlagged: number;
  };
}

/**
 * Service for managing word corrections in IndexedDB.
 */
export const WordCorrectionService = {
  /**
   * Create a new word correction.
   */
  async create(input: CreateCorrectionInput): Promise<WordCorrection> {
    const now = new Date().toISOString();
    const entry: WordCorrection = {
      id: nanoid(),
      sourceId: input.sourceId,
      originalWord: normalizeWord(input.originalWord),
      corrections: input.corrections,
      flags: input.flags ?? [],
      notes: input.notes,
      reviewedAt: input.reviewedAt,
      createdAt: now,
      updatedAt: now,
    };

    await db.wordCorrections.add(entry);
    return entry;
  },

  /**
   * Get a correction by sourceId + originalWord compound key.
   */
  async getByWord(
    sourceId: string,
    originalWord: string
  ): Promise<WordCorrection | undefined> {
    return db.wordCorrections
      .where("[sourceId+originalWord]")
      .equals([sourceId, normalizeWord(originalWord)])
      .first();
  },

  /**
   * Get all corrections, sorted by most recent first.
   */
  async getAll(): Promise<WordCorrection[]> {
    return db.wordCorrections.orderBy("createdAt").reverse().toArray();
  },

  /**
   * Get all corrections for a specific source.
   */
  async getBySource(sourceId: string): Promise<WordCorrection[]> {
    return db.wordCorrections.where("sourceId").equals(sourceId).toArray();
  },

  /**
   * Get all corrections that have any flags set.
   */
  async getAllFlagged(): Promise<WordCorrection[]> {
    const all = await db.wordCorrections.toArray();
    return all.filter((c) => c.flags.length > 0);
  },

  /**
   * Update an existing correction.
   */
  async update(
    id: string,
    input: UpdateCorrectionInput
  ): Promise<WordCorrection | undefined> {
    const existing = await db.wordCorrections.get(id);
    if (!existing) {
      return undefined;
    }

    const updates: Partial<WordCorrection> = {
      updatedAt: new Date().toISOString(),
      ...(input.corrections !== undefined && {
        corrections: input.corrections,
      }),
      ...(input.flags !== undefined && { flags: input.flags }),
      ...(input.notes !== undefined && { notes: input.notes }),
      ...(input.reviewedAt !== undefined && { reviewedAt: input.reviewedAt }),
    };

    await db.wordCorrections.update(id, updates);
    return { ...existing, ...updates };
  },

  /**
   * Delete a correction by ID.
   */
  async delete(id: string): Promise<boolean> {
    const existing = await db.wordCorrections.get(id);
    if (!existing) {
      return false;
    }
    await db.wordCorrections.delete(id);
    return true;
  },

  /**
   * Export corrections for a source as a JSON patch.
   */
  async exportPatch(sourceId: string): Promise<CorrectionPatch> {
    const corrections = await db.wordCorrections
      .where("sourceId")
      .equals(sourceId)
      .toArray();

    const withCorrections = corrections.filter(
      (c) => Object.keys(c.corrections).length > 0
    );
    const withFlags = corrections.filter((c) => c.flags.length > 0);

    return {
      version: 1,
      sourceId,
      exportedAt: new Date().toISOString(),
      corrections: withCorrections.map((c) => ({
        originalWord: c.originalWord,
        fields: c.corrections,
      })),
      flags: withFlags.map((c) => ({
        originalWord: c.originalWord,
        flags: c.flags,
      })),
      stats: {
        totalCorrections: withCorrections.length,
        totalFlagged: withFlags.length,
      },
    };
  },

  /**
   * Import a correction patch. Creates new corrections for each entry.
   * Existing corrections for the same word are overwritten.
   */
  async importPatch(patch: CorrectionPatch): Promise<number> {
    const now = new Date().toISOString();
    let imported = 0;

    // Build a map of flags by word for merging
    const flagsByWord = new Map<string, CorrectionFlag[]>();
    for (const f of patch.flags) {
      flagsByWord.set(normalizeWord(f.originalWord), f.flags);
    }

    for (const c of patch.corrections) {
      const normalized = normalizeWord(c.originalWord);
      const existing = await db.wordCorrections
        .where("[sourceId+originalWord]")
        .equals([patch.sourceId, normalized])
        .first();

      const entry: WordCorrection = {
        id: existing?.id ?? nanoid(),
        sourceId: patch.sourceId,
        originalWord: normalized,
        corrections: c.fields,
        flags: flagsByWord.get(normalized) ?? existing?.flags ?? [],
        createdAt: existing?.createdAt ?? now,
        updatedAt: now,
      };

      await db.wordCorrections.put(entry);
      imported++;
    }

    // Import flag-only entries (no corrections)
    for (const f of patch.flags) {
      const normalized = normalizeWord(f.originalWord);
      const alreadyHandled = patch.corrections.some(
        (c) => normalizeWord(c.originalWord) === normalized
      );
      if (alreadyHandled) continue;

      const existing = await db.wordCorrections
        .where("[sourceId+originalWord]")
        .equals([patch.sourceId, normalized])
        .first();

      const entry: WordCorrection = {
        id: existing?.id ?? nanoid(),
        sourceId: patch.sourceId,
        originalWord: normalized,
        corrections: existing?.corrections ?? {},
        flags: f.flags,
        createdAt: existing?.createdAt ?? now,
        updatedAt: now,
      };

      await db.wordCorrections.put(entry);
      imported++;
    }

    return imported;
  },

  /**
   * Get total correction count.
   */
  async count(): Promise<number> {
    return db.wordCorrections.count();
  },
};

function normalizeWord(word: string): string {
  return word.trim().toLowerCase();
}
