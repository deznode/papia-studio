/**
 * Skrebe-web dictionary registry factory.
 *
 * Constructs a `DictionaryRegistry` with the bundled providers registered
 * at construction time and an empty `collectionProviders` Map ready to be
 * hydrated dynamically by `useCollectionRegistry` (spec 048 T-12).
 *
 * Return shape (spec 048 plan.md §Technical Architecture):
 *
 * ```
 * {
 *   registry,
 *   bundledProviders: BundledProvider[],   // PC for now; future bundles slot in here
 *   collectionProviders: Map<string, UserCollectionProvider>,  // hydrated by hook
 * }
 * ```
 *
 * The `collectionProviders` Map is owned by the consumer and mutated as a
 * side effect of the livequery reconciliation hook. The factory hands back
 * an empty Map so the hook can populate it on the first emit.
 */

import {
  BundledProvider,
  DictionaryRegistry,
  getEntries,
} from "@papia/text-core";
import type { UserCollectionProvider } from "./user-collection-provider";

export interface SkrebeDictionaryRegistry {
  registry: DictionaryRegistry;
  /** Bundled providers registered at construction time (read-only datasets). */
  bundledProviders: BundledProvider[];
  /**
   * Per-collection providers. Empty at construction; reconciled by
   * `useCollectionRegistry` against `db.collections` livequery emits.
   * Keyed by `Collection.id`.
   */
  collectionProviders: Map<string, UserCollectionProvider>;
}

/**
 * Build a fresh registry pre-populated with the bundled datasets (PC) in
 * deterministic order. User-collection providers are added dynamically by
 * `useCollectionRegistry` on the first `db.collections` livequery emit.
 *
 * Sidebar ordering: bundled section renders `listProviders()` filtered to
 * bundledProviders' ids; collections section renders `collectionProviders`
 * iteration order (insertion-order, same as JS Map iteration).
 */
export function createSkrebeDictionaryRegistry(): SkrebeDictionaryRegistry {
  const registry = new DictionaryRegistry();
  const peaceCorps = new BundledProvider({
    id: "peace-corps",
    name: "Peace Corps",
    shortName: "PC",
    license: "public-domain",
    attribution: "Peace Corps Cape Verde",
    entries: getEntries(),
  });
  registry.register(peaceCorps);
  const bundledProviders: BundledProvider[] = [peaceCorps];
  const collectionProviders = new Map<string, UserCollectionProvider>();
  return { registry, bundledProviders, collectionProviders };
}
