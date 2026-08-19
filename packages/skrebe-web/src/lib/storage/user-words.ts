/**
 * UserWordService — CRUD operations for user-added words.
 *
 * **Spec 052 W3/T-18:** the `db.userWords` table was dropped in Dexie v11.
 * This service now thunks every operation to `db.collectionEntries`
 * filtered to the default "My words" collection (per ADR-0020 / FR-004).
 * The public API surface — taking and returning `UserWord` shapes — is
 * preserved so existing callers (editor page, word list panel, eval
 * harness) don't need to migrate atomically.
 *
 * Field mapping (UserWord ↔ CollectionEntry):
 * - `id` ↔ `id` (nanoid)
 * - `word` ↔ `word`
 * - `english`/`pos`/`dialect`/`notes`/`example`/`flags` map 1:1
 * - `createdAt` (ISO string) ↔ `createdAt` (epoch ms) — converted at boundary
 * - `source` (UserWord-only) — synthesized as `"user"` on read; not persisted
 */

import { nanoid } from "nanoid";
import {
  DEFAULT_COLLECTION_ID,
  DEFAULT_COLLECTION_NAME,
  db,
  type Collection,
  type CollectionEntry,
  type CorrectionFlag,
  type UserWord,
} from "./db";
import type { PartOfSpeech, Dialect } from "@papia/text-core";

export interface CreateUserWordInput {
  word: string;
  english?: string;
  pos?: PartOfSpeech;
  dialect?: Dialect;
  notes?: string;
  source?: "user" | "imported";
}

export interface UpdateUserWordInput {
  word?: string;
  english?: string;
  pos?: PartOfSpeech;
  dialect?: Dialect;
  notes?: string;
}

/**
 * Ensure the default "My words" collection exists. Fresh installs don't
 * run the v10/v11 upgrade callbacks (Dexie creates the latest schema
 * directly), so this lazy seed keeps the editor's write path resilient.
 */
export async function ensureDefaultCollection(): Promise<void> {
  const existing = await db.collections.get(DEFAULT_COLLECTION_ID);
  if (existing) return;
  const now = Date.now();
  await db.collections.put({
    id: DEFAULT_COLLECTION_ID,
    name: DEFAULT_COLLECTION_NAME,
    createdAt: now,
    updatedAt: now,
  } as Collection);
}

function toUserWord(entry: CollectionEntry): UserWord {
  return {
    id: entry.id,
    word: entry.word,
    english: entry.english,
    pos: entry.pos,
    dialect: entry.dialect,
    notes: entry.notes,
    example: entry.example,
    flags: entry.flags,
    source: "user",
    createdAt: new Date(entry.createdAt).toISOString(),
  };
}

function toCollectionEntry(word: UserWord): CollectionEntry {
  return {
    id: word.id,
    collectionId: DEFAULT_COLLECTION_ID,
    word: word.word,
    english: word.english,
    pos: word.pos,
    dialect: word.dialect,
    example: word.example,
    notes: word.notes,
    flags: word.flags,
    createdAt: toEpochMs(word.createdAt, Date.now()),
  };
}

function toEpochMs(value: unknown, fallback: number): number {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string") {
    const parsed = Date.parse(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return fallback;
}

export const UserWordService = {
  async create(input: CreateUserWordInput): Promise<UserWord> {
    await ensureDefaultCollection();
    const entry: CollectionEntry = {
      id: nanoid(),
      collectionId: DEFAULT_COLLECTION_ID,
      word: normalizeWord(input.word),
      english: input.english,
      pos: input.pos,
      dialect: input.dialect,
      notes: input.notes,
      createdAt: Date.now(),
    };
    await db.collectionEntries.add(entry);
    return {
      ...toUserWord(entry),
      source: input.source ?? "user",
    };
  },

  async getById(id: string): Promise<UserWord | undefined> {
    const entry = await db.collectionEntries.get(id);
    if (!entry || entry.collectionId !== DEFAULT_COLLECTION_ID)
      return undefined;
    return toUserWord(entry);
  },

  async getAll(): Promise<UserWord[]> {
    const entries = await db.collectionEntries
      .where("collectionId")
      .equals(DEFAULT_COLLECTION_ID)
      .toArray();
    // Sort newest-first by createdAt to match the legacy ordering.
    entries.sort((a, b) => b.createdAt - a.createdAt);
    return entries.map(toUserWord);
  },

  async searchByWord(query: string): Promise<UserWord[]> {
    const normalized = normalizeWord(query);
    const matches = await db.collectionEntries
      .where("[collectionId+word]")
      .between(
        [DEFAULT_COLLECTION_ID, normalized],
        [DEFAULT_COLLECTION_ID, normalized + "￿"]
      )
      .toArray();
    return matches.map(toUserWord);
  },

  async getByDialect(dialect: Dialect): Promise<UserWord[]> {
    const matches = await db.collectionEntries
      .where("dialect")
      .equals(dialect)
      .filter((e) => e.collectionId === DEFAULT_COLLECTION_ID)
      .toArray();
    return matches.map(toUserWord);
  },

  async hasWord(word: string): Promise<boolean> {
    const normalized = normalizeWord(word);
    const count = await db.collectionEntries
      .where("[collectionId+word]")
      .equals([DEFAULT_COLLECTION_ID, normalized])
      .count();
    return count > 0;
  },

  async update(
    id: string,
    input: UpdateUserWordInput
  ): Promise<UserWord | undefined> {
    const existing = await db.collectionEntries.get(id);
    if (!existing || existing.collectionId !== DEFAULT_COLLECTION_ID) {
      return undefined;
    }
    const updates: Partial<CollectionEntry> = {
      ...(input.word !== undefined && { word: normalizeWord(input.word) }),
      ...(input.english !== undefined && { english: input.english }),
      ...(input.pos !== undefined && { pos: input.pos }),
      ...(input.dialect !== undefined && { dialect: input.dialect }),
      ...(input.notes !== undefined && { notes: input.notes }),
    };
    await db.collectionEntries.update(id, updates);
    return toUserWord({ ...existing, ...updates });
  },

  async delete(id: string): Promise<boolean> {
    const existing = await db.collectionEntries.get(id);
    if (!existing || existing.collectionId !== DEFAULT_COLLECTION_ID) {
      return false;
    }
    await db.collectionEntries.delete(id);
    return true;
  },

  async deleteAll(): Promise<number> {
    const matching = db.collectionEntries
      .where("collectionId")
      .equals(DEFAULT_COLLECTION_ID);
    const count = await matching.count();
    await matching.delete();
    return count;
  },

  async exportJSON(): Promise<string> {
    const entries = await db.collectionEntries
      .where("collectionId")
      .equals(DEFAULT_COLLECTION_ID)
      .toArray();
    return JSON.stringify(entries.map(toUserWord), null, 2);
  },

  /**
   * Bulk-import UserWord records. Every imported row is forced into the
   * default "My words" collection and receives `flags: ["needs-review"]`
   * (Spec 048 / T-28 FR-015) so the curator triages new arrivals.
   */
  async importJSON(json: string): Promise<number> {
    const words: UserWord[] = JSON.parse(json);
    await ensureDefaultCollection();

    const valid = words
      .filter((w) => w.word && typeof w.word === "string")
      .map((w) => {
        const merged = new Set<CorrectionFlag>(w.flags ?? []);
        merged.add("needs-review");
        const entry = toCollectionEntry({
          ...w,
          id: w.id || nanoid(),
          word: normalizeWord(w.word),
          createdAt: w.createdAt || new Date().toISOString(),
          source: "imported",
          flags: Array.from(merged),
        });
        return entry;
      });

    await db.collectionEntries.bulkPut(valid);
    return valid.length;
  },

  async count(): Promise<number> {
    return db.collectionEntries
      .where("collectionId")
      .equals(DEFAULT_COLLECTION_ID)
      .count();
  },
};

function normalizeWord(word: string): string {
  return word.trim().toLowerCase();
}
