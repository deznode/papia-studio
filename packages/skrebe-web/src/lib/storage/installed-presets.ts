/**
 * InstalledPresetService — CRUD over the `installedPresets` Dexie table
 * (spec-043 T-06).
 *
 * Mirrors the shape of `WordCorrectionService`: a const-object service
 * with bound async methods, no class instantiation, no shared mutable
 * state. Each installed record is the full self-contained payload
 * (manifest + adopted entries) so that the marketplace can be offline
 * after the initial install (FR-006).
 *
 * Errors at this layer surface as `MarketplaceError` subclasses so the
 * UI's error-handling sites can `instanceof`-discriminate without
 * caring whether the failure came from the cache, the network, or the
 * IndexedDB layer.
 */

import { MarketplaceError, type InstalledPreset } from "@papia/text-core";
import { db } from "./db";
import { settingsService } from "@/services/settingsService";

/**
 * Service for managing installed glossary presets in IndexedDB.
 *
 * All methods are async. Failures wrap the underlying Dexie/IDB error
 * in a `MarketplaceError` (with the cause attached) so the UI funnels
 * everything through the same typed-error family it uses for catalog
 * fetch + validation failures.
 */
export const InstalledPresetService = {
  /**
   * Upsert an installed preset by `id`. Used by both the initial install
   * flow (T-14) and the update flow (T-19) — the latter re-runs install
   * with the new version, which overwrites the prior record.
   *
   * When the preset is *new* to the store AND the user has already set
   * an explicit `presetPriorityOrder` (T-23), append the new id to the
   * bottom of that array so the install does not silently outrank
   * already-ordered presets. If the order is empty we leave it empty;
   * the merge falls back to last-installed-wins.
   */
  async install(record: InstalledPreset): Promise<InstalledPreset> {
    try {
      const wasNew = !(await db.installedPresets.get(record.id));
      await db.installedPresets.put(record);

      if (wasNew) {
        const order = await settingsService.getPresetPriorityOrder();
        if (order.length > 0 && !order.includes(record.id)) {
          await settingsService.setPresetPriorityOrder([...order, record.id]);
        }
      }
      return record;
    } catch (cause) {
      throw new MarketplaceError(
        `failed to install preset ${JSON.stringify(record.id)}`,
        { cause }
      );
    }
  },

  /**
   * Delete by id. Returns `true` if a record was removed, `false` if no
   * record matched. The marketplace UI uses the boolean to decide
   * between "uninstalled" and "no-op" toast copy.
   *
   * Also strips the id from `presetPriorityOrder` (T-23) so an
   * uninstalled preset doesn't sit in the explicit order array as a
   * dangling reference.
   */
  async uninstall(id: string): Promise<boolean> {
    try {
      const existing = await db.installedPresets.get(id);
      if (!existing) return false;
      await db.installedPresets.delete(id);

      const order = await settingsService.getPresetPriorityOrder();
      if (order.includes(id)) {
        await settingsService.setPresetPriorityOrder(
          order.filter((x) => x !== id)
        );
      }
      return true;
    } catch (cause) {
      throw new MarketplaceError(
        `failed to uninstall preset ${JSON.stringify(id)}`,
        { cause }
      );
    }
  },

  /**
   * All installed presets, ordered by `installedAt` ascending (oldest
   * first). The dexie index on `installedAt` makes this an O(n) scan
   * over the index rather than a full table sort.
   */
  async getAll(): Promise<InstalledPreset[]> {
    try {
      return await db.installedPresets.orderBy("installedAt").toArray();
    } catch (cause) {
      throw new MarketplaceError(`failed to list installed presets`, { cause });
    }
  },

  /** Single fetch by id. Returns `undefined` when the id is unknown. */
  async getById(id: string): Promise<InstalledPreset | undefined> {
    try {
      return await db.installedPresets.get(id);
    } catch (cause) {
      throw new MarketplaceError(
        `failed to read installed preset ${JSON.stringify(id)}`,
        { cause }
      );
    }
  },

  /**
   * Partial update. Returns the merged record when the id exists, or
   * `undefined` when no record matched. Patches with no recognized
   * fields still bump nothing — Dexie's `update()` is a shallow merge.
   *
   * Patching `id` is silently ignored (Dexie won't change the primary
   * key via `update`); callers needing to rename must `install()` with
   * the new id and `uninstall()` the old one.
   */
  async update(
    id: string,
    patch: Partial<InstalledPreset>
  ): Promise<InstalledPreset | undefined> {
    try {
      const existing = await db.installedPresets.get(id);
      if (!existing) return undefined;
      await db.installedPresets.update(id, patch);
      return { ...existing, ...patch, id: existing.id };
    } catch (cause) {
      throw new MarketplaceError(
        `failed to update installed preset ${JSON.stringify(id)}`,
        { cause }
      );
    }
  },

  /** Total count of installed presets. */
  async count(): Promise<number> {
    try {
      return await db.installedPresets.count();
    } catch (cause) {
      throw new MarketplaceError(`failed to count installed presets`, {
        cause,
      });
    }
  },
};
