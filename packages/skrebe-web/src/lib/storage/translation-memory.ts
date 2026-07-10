/**
 * TranslationMemoryService - CRUD operations for translation memory entries
 *
 * Stores source-target translation pairs from approved segments in IndexedDB.
 * Follows the UserWordService pattern: stateless CRUD wrapper over Dexie.
 */

import { nanoid } from "nanoid";
import { db } from "./db";
import type { TMEntry } from "@papia/text-core";

/** Input for creating/upserting a TM entry. ID and timestamps are generated. */
export interface UpsertTMInput {
  sourceText: string;
  targetText: string;
  sourceNormalized: string;
  confidence: number;
  approved: boolean;
  bundleId: string;
  segmentId?: string;
  /** 0-based sentence index within the source paragraph (G2); omit for paragraph-level. */
  sentenceIndex?: number;
  sourceLanguage: string;
  targetLanguage: string;
}

export const TranslationMemoryService = {
  /**
   * Create or update a TM entry.
   * Dedup key: sourceNormalized + bundleId (same source in different bundles = separate entries).
   */
  async upsert(input: UpsertTMInput): Promise<TMEntry> {
    const now = new Date().toISOString();

    // Check for existing entry with same sourceNormalized + bundleId
    const existing = await db.translationMemory
      .where("sourceNormalized")
      .equals(input.sourceNormalized)
      .and((entry) => entry.bundleId === input.bundleId)
      .first();

    if (existing) {
      const updates: Partial<TMEntry> = {
        targetText: input.targetText,
        confidence: input.confidence,
        approved: input.approved,
        segmentId: input.segmentId,
        sentenceIndex: input.sentenceIndex,
        updatedAt: now,
      };
      await db.translationMemory.update(existing.id, updates);
      return { ...existing, ...updates };
    }

    const entry: TMEntry = {
      id: nanoid(),
      ...input,
      createdAt: now,
      updatedAt: now,
    };
    await db.translationMemory.add(entry);
    return entry;
  },

  /**
   * Find entries by exact sourceNormalized match.
   * Returns sorted by updatedAt descending (most recent first).
   */
  async findExact(sourceNormalized: string): Promise<TMEntry[]> {
    const entries = await db.translationMemory
      .where("sourceNormalized")
      .equals(sourceNormalized)
      .toArray();
    return entries.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  },

  /**
   * Find a single entry by bundleId + segmentId compound key.
   * Used for unapproval lookup.
   */
  async findBySegment(
    bundleId: string,
    segmentId: string
  ): Promise<TMEntry | undefined> {
    return db.translationMemory
      .where("[bundleId+segmentId]")
      .equals([bundleId, segmentId])
      .first();
  },

  /** Get all entries for a specific bundle (for export snapshot). */
  async getByBundle(bundleId: string): Promise<TMEntry[]> {
    return db.translationMemory.where("bundleId").equals(bundleId).toArray();
  },

  /** Get all TM entries (for fuzzy search — loads into memory). */
  async getAll(): Promise<TMEntry[]> {
    return db.translationMemory.toArray();
  },

  /** Delete a TM entry by ID. */
  async delete(id: string): Promise<boolean> {
    const existing = await db.translationMemory.get(id);
    if (!existing) return false;
    await db.translationMemory.delete(id);
    return true;
  },

  /** Delete ALL TM rows for a paragraph (bundleId + segmentId) — used for unapproval.
   * A paragraph maps to N sentence entries sharing its segmentId (G2), so this
   * clears every one. Returns true if anything was deleted. */
  async deleteBySegment(bundleId: string, segmentId: string): Promise<boolean> {
    const deleted = await db.translationMemory
      .where("[bundleId+segmentId]")
      .equals([bundleId, segmentId])
      .delete();
    return deleted > 0;
  },

  /** Import TM entries in bulk (for bundle import merge). */
  async bulkImport(entries: TMEntry[]): Promise<number> {
    await db.translationMemory.bulkPut(entries);
    return entries.length;
  },

  /** Delete all TM entries. */
  async clearAll(): Promise<void> {
    await db.translationMemory.clear();
  },

  /** Count total TM entries. */
  async count(): Promise<number> {
    return db.translationMemory.count();
  },
};
