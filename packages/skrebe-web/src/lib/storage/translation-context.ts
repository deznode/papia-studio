/**
 * translationContextService — opt-in user-collection IDs the editor sends
 * through to the translation API as the `<dictionary_context>` prompt section
 * (spec-049 FR-005 / FR-006). Keyed at
 * `db.userPreferences["translationContextCollections"]: string[]`.
 *
 * Mutations are wrapped in a single `rw` Dexie transaction so concurrent
 * add/remove calls don't race on the shared row; without that, two parallel
 * read-modify-writes would each see the same snapshot and the later `put`
 * would clobber the earlier one.
 */

import { db } from "@/lib/storage/db";

const KEY = "translationContextCollections";

async function readArray(): Promise<string[]> {
  const row = await db.userPreferences.get(KEY);
  return Array.isArray(row?.value) ? (row.value as string[]) : [];
}

async function writeArray(value: string[]): Promise<void> {
  await db.userPreferences.put({
    key: KEY,
    value,
    updatedAt: Date.now(),
  });
}

export const translationContextService = {
  /**
   * Returns the enabled collection IDs in insertion order. Empty array
   * when the key is absent or stores a non-array value.
   */
  async getEnabledIds(): Promise<string[]> {
    return readArray();
  },

  /**
   * Idempotent add. Already-enabled IDs are left untouched (order preserved).
   */
  async add(id: string): Promise<void> {
    await db.transaction("rw", db.userPreferences, async () => {
      const current = await readArray();
      if (current.includes(id)) return;
      await writeArray([...current, id]);
    });
  },

  /**
   * No-op when the ID is absent. Preserves order of remaining IDs.
   */
  async remove(id: string): Promise<void> {
    await db.transaction("rw", db.userPreferences, async () => {
      const current = await readArray();
      if (!current.includes(id)) return;
      await writeArray(current.filter((existing) => existing !== id));
    });
  },

  /**
   * Drop orphan IDs that no longer match a live collection. Called by the
   * registry-reconciliation hook so stale toggles can't accumulate after a
   * collection delete that bypassed the explicit FR-005 reconciliation
   * (deletion via legacy import path or a future bulk-delete).
   *
   * Idempotent: running prune() twice with the same `currentIds` yields the
   * same stored state.
   */
  async prune(currentIds: string[]): Promise<void> {
    const allowed = new Set(currentIds);
    await db.transaction("rw", db.userPreferences, async () => {
      const current = await readArray();
      const next = current.filter((id) => allowed.has(id));
      if (next.length === current.length) return;
      await writeArray(next);
    });
  },
};
