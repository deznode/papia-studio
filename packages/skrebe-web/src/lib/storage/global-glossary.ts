/**
 * GlobalGlossaryService - CRUD operations for device-local global glossary entries.
 *
 * Global glossary entries are shared across all documents on this device.
 * They are merged with per-bundle entries at runtime via useEffectiveGlossary.
 * Per-bundle entries take precedence on conflict.
 */

import { nanoid } from 'nanoid';
import { db } from './db';
import type { GlossaryEntry, GlossaryPolicy } from '@papia/text-core';

export interface CreateGlobalGlossaryInput {
  source: string;
  targets: string[];
  policy: GlossaryPolicy;
  context?: string;
  notes?: string;
}

export const GlobalGlossaryService = {
  async create(input: CreateGlobalGlossaryInput): Promise<GlossaryEntry> {
    const entry: GlossaryEntry = {
      id: nanoid(),
      source: input.source,
      targets: input.targets,
      policy: input.policy,
      context: input.context,
      notes: input.notes,
    };
    await db.globalGlossary.add(entry);
    return entry;
  },

  async getAll(): Promise<GlossaryEntry[]> {
    return db.globalGlossary.toArray();
  },

  async update(id: string, updates: Partial<Omit<GlossaryEntry, 'id'>>): Promise<void> {
    await db.globalGlossary.update(id, updates);
  },

  async delete(id: string): Promise<void> {
    await db.globalGlossary.delete(id);
  },

  async count(): Promise<number> {
    return db.globalGlossary.count();
  },
};
