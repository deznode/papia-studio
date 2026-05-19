/**
 * UserPreferencesService — typed key/value store over `db.userPreferences`
 * (spec-043 T-16). Used by `services/settingsService` to back marketplace
 * settings that need Dexie-observable mutations (so `useLiveQuery` consumers
 * such as `useEffectiveGlossary` re-fire on write).
 *
 * Generic JSON-serialisable payloads. Callers are responsible for typing
 * the result at the call-site — keep parsing to a thin per-key wrapper in
 * `settingsService` rather than here.
 */

import { db } from "@/lib/storage/db";
import type { UserPreference } from "@/lib/storage/db";

export const userPreferencesService = {
  async get<T>(key: string): Promise<T | undefined> {
    const row = await db.userPreferences.get(key);
    return row?.value as T | undefined;
  },

  async set<T>(key: string, value: T): Promise<void> {
    const row: UserPreference = {
      key,
      value,
      updatedAt: Date.now(),
    };
    await db.userPreferences.put(row);
  },

  async delete(key: string): Promise<void> {
    await db.userPreferences.delete(key);
  },
};
