"use client";

import { useEffect, useRef } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import type { DictionaryRegistry } from "@papia/text-core";
import { db, type Collection } from "@/lib/storage/db";
import { UserCollectionProvider } from "@/lib/dictionary/user-collection-provider";

/**
 * Reconcile a `DictionaryRegistry`'s user-collection providers against the
 * `db.collections` livequery emit (spec 048 T-12).
 *
 * On every emit:
 *
 * 1. Diff current `collectionProviders` Map keys against livequery row ids.
 * 2. For each NEW id: instantiate `new UserCollectionProvider({collectionId, name})`,
 *    `registry.register(provider)`, add to Map.
 * 3. For each REMOVED id: `registry.unregister(id)`, drop from Map.
 *
 * **No-thrash guarantee**: emits where the row-set (by id) is unchanged
 * short-circuit at the diff and issue zero `register`/`unregister` calls.
 * Dexie emits a fresh array on every change even when ids are stable, so
 * the cheap set comparison is load-bearing.
 *
 * **Instance stability**: providers in the Map are NEVER re-instantiated
 * for an existing id; only `setSnapshot` updates the data. This preserves
 * the spec-047 W7/T-31 `useState` lazy init invariant in `useDictionaryEntries`
 * — `registry.getProvider(id)` keeps returning the same reference across
 * renders, and the `provider.meta` ref stays stable.
 *
 * Name updates (collection rename) are propagated by mutating the existing
 * provider's `meta.name` in place — no register/unregister cycle.
 */
export function useCollectionRegistry(
  registry: DictionaryRegistry,
  collectionProviders: Map<string, UserCollectionProvider>
): void {
  const collectionsQuery = useLiveQuery<Collection[]>(
    () => db.collections.toArray(),
    []
  );
  // Track the row-set we last reconciled against so emits with the same id
  // set (different array refs) are cheap no-ops.
  const lastIdsRef = useRef<Set<string> | null>(null);

  useEffect(() => {
    if (!collectionsQuery) return;

    const currentIds = new Set<string>(collectionsQuery.map((r) => r.id));

    // Detect any change in id set OR any name change (so a rename without
    // an id-set change still propagates).
    const lastIds = lastIdsRef.current;
    const idsUnchanged =
      lastIds !== null &&
      lastIds.size === currentIds.size &&
      [...currentIds].every((id) => lastIds.has(id));

    if (idsUnchanged) {
      // Even if ids are unchanged, names may have moved — propagate in
      // place without touching the registry (instance stays the same).
      for (const row of collectionsQuery) {
        const provider = collectionProviders.get(row.id);
        if (provider && provider.meta.name !== row.name) {
          (provider.meta as { name: string }).name = row.name;
        }
      }
      return;
    }

    // Register newcomers.
    for (const row of collectionsQuery) {
      if (collectionProviders.has(row.id)) {
        // Existing — propagate rename if needed (same as the no-thrash path).
        const provider = collectionProviders.get(row.id);
        if (provider && provider.meta.name !== row.name) {
          (provider.meta as { name: string }).name = row.name;
        }
        continue;
      }
      const provider = new UserCollectionProvider({
        collectionId: row.id,
        name: row.name,
        license: row.license,
      });
      collectionProviders.set(row.id, provider);
      registry.register(provider);
    }

    // Unregister removals.
    if (lastIds !== null) {
      for (const id of lastIds) {
        if (currentIds.has(id)) continue;
        registry.unregister(id);
        collectionProviders.delete(id);
      }
    } else {
      // First-ever emit: there may be providers in the Map that aren't in
      // the livequery (defensive — unlikely path). Drop them.
      for (const id of collectionProviders.keys()) {
        if (currentIds.has(id)) continue;
        registry.unregister(id);
        collectionProviders.delete(id);
      }
    }

    lastIdsRef.current = currentIds;
  }, [collectionsQuery, collectionProviders, registry]);
}
