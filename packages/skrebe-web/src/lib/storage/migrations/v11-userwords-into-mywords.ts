import type { Transaction } from "dexie";
import { nanoid } from "nanoid";
import type { Collection, CollectionEntry, UserWord } from "../db";
import { DEFAULT_COLLECTION_ID, DEFAULT_COLLECTION_NAME } from "../db";

/**
 * Dexie v11 upgrade callback — finalize the userWords → collectionEntries
 * migration (Spec 052 FR-004 / T-15).
 *
 * Context: Spec 048's v10 upgrade already bulk-copied every existing
 * `userWords` row into the default "My words" collection at the time of
 * upgrade. Until Spec 052 W3 T-18 ships, the editor's `+ Add to dictionary`
 * still writes new rows directly to `userWords` — so v11 must:
 *
 *  1. Find or create the "My words" collection (idempotent — uses the
 *     `metadata.migratedFromUserWords: true` sentinel).
 *  2. Copy any post-v10 stragglers (rows whose headword isn't already in
 *     the target collection), tagged `flags: ['migrated-from-userwords']`.
 *  3. On same-headword conflict, leave the existing entry untouched and add
 *     a `'needs-review'` flag so the curator can reconcile.
 *  4. Caller's `.stores({ userWords: null })` then drops the table.
 *
 * Note: the runtime `Collection` interface defined in `db.ts` does not
 * carry a `metadata` field, so the sentinel is read/written via a
 * `Record<string, unknown>` widening. The Dexie store schema is open
 * (only indexed fields are declared), so extra payload survives the
 * roundtrip.
 */
export async function migrateUserWordsIntoMyWords(
  tx: Transaction
): Promise<void> {
  const collections = tx.table<Collection, string>("collections");
  const entries = tx.table<CollectionEntry, string>("collectionEntries");
  const userWords = tx.table<UserWord, string>("userWords");

  let allUserWords: UserWord[];
  try {
    allUserWords = await userWords.toArray();
  } catch {
    // userWords store has already been dropped (fresh-install path, or a
    // prior v11 run completed and the caller's `.stores({ userWords: null })`
    // already removed the table). This catch is the real re-run guard — not
    // the `migratedFromUserWords` sentinel, which is intentionally already
    // `true` here on v10→v11 transitions (set by spec-048's v10 migration)
    // and must NOT short-circuit the straggler copy below.
    return;
  }

  // 1. Find or create the "My words" collection.
  const myWordsId = DEFAULT_COLLECTION_ID;
  let myWords = (await collections.get(myWordsId)) as
    | (Collection & { metadata?: Record<string, unknown> })
    | undefined;

  if (!myWords) {
    // No default collection (e.g., user deleted it before v11). Seed one
    // with the canonical id so the curator-facing "My words" sidebar entry
    // is restored at upgrade time.
    const now = Date.now();
    const seeded: Collection & { metadata?: Record<string, unknown> } = {
      id: myWordsId,
      name: DEFAULT_COLLECTION_NAME,
      createdAt: now,
      updatedAt: now,
      metadata: { migratedFromUserWords: true },
    };
    await collections.put(seeded);
    myWords = seeded;
  } else if (
    !myWords.metadata ||
    myWords.metadata.migratedFromUserWords !== true
  ) {
    // Stamp the idempotency sentinel on the existing collection.
    const stamped = {
      ...myWords,
      metadata: { ...(myWords.metadata ?? {}), migratedFromUserWords: true },
      updatedAt: Date.now(),
    };
    await collections.put(stamped);
    myWords = stamped;
  }

  if (allUserWords.length === 0) return;

  // 2. Copy stragglers. Same-headword (case-insensitive) is a conflict.
  const existingByHeadword = new Map<string, CollectionEntry>();
  const existingForCollection = await entries
    .where("collectionId")
    .equals(myWordsId)
    .toArray();
  for (const e of existingForCollection) {
    existingByHeadword.set(e.word.toLowerCase(), e);
  }

  const conflicts: string[] = [];
  const toAdd: CollectionEntry[] = [];
  const toFlag: CollectionEntry[] = [];

  for (const uw of allUserWords) {
    const key = uw.word.toLowerCase();
    const conflict = existingByHeadword.get(key);
    if (conflict) {
      conflicts.push(uw.word);
      // Merge a `needs-review` flag into the existing entry once. Tests will
      // assert the flag presence on the existing row.
      const flags = new Set(conflict.flags ?? []);
      if (!flags.has("needs-review")) {
        flags.add("needs-review");
        toFlag.push({ ...conflict, flags: Array.from(flags) });
      }
      continue;
    }

    toAdd.push({
      id: nanoid(),
      collectionId: myWordsId,
      word: uw.word,
      english: uw.english,
      pos: uw.pos,
      dialect: uw.dialect,
      example: uw.example,
      notes: uw.notes,
      flags: [...(uw.flags ?? []), "migrated-from-userwords"],
      createdAt: toEpochMs(uw.createdAt, Date.now()),
    });
  }

  if (toAdd.length > 0) {
    await entries.bulkAdd(toAdd);
  }
  if (toFlag.length > 0) {
    await entries.bulkPut(toFlag);
  }

  if (conflicts.length > 0) {
    // Log so QA / a future support flow can surface the count.
    console.warn(
      `[v11 migration] ${conflicts.length} userWords conflicted with existing entries:`,
      conflicts
    );
  }
}

function toEpochMs(value: unknown, fallback: number): number {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string") {
    const parsed = Date.parse(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return fallback;
}
