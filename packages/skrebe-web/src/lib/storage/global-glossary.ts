/**
 * GlobalGlossaryService - CRUD operations for device-local global glossary entries.
 *
 * Global glossary entries are shared across all documents on this device.
 * They are merged with per-bundle entries at runtime via useEffectiveGlossary.
 * Per-bundle entries take precedence on conflict.
 */

import { db } from "./db";
import type { GlossaryEntry } from "@papia/text-core";

export const GlobalGlossaryService = {
  async create(entry: GlossaryEntry): Promise<GlossaryEntry> {
    await db.globalGlossary.put(entry);
    return entry;
  },

  async getAll(): Promise<GlossaryEntry[]> {
    return db.globalGlossary.toArray();
  },

  async update(
    id: string,
    updates: Partial<Omit<GlossaryEntry, "id">>
  ): Promise<void> {
    await db.globalGlossary.update(id, updates);
  },

  async delete(id: string): Promise<void> {
    await db.globalGlossary.delete(id);
  },

  async bulkCreate(entries: GlossaryEntry[]): Promise<void> {
    await db.globalGlossary.bulkPut(entries);
  },

  async count(): Promise<number> {
    return db.globalGlossary.count();
  },
};
