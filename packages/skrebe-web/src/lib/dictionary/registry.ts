/**
 * Skrebe-web dictionary registry factory.
 *
 * Wraps `createDefaultRegistry()` from text-core and registers the
 * skrebe-side `CommunityProvider` (Dexie-backed) alongside the bundled
 * Peace Corps + Lopes da Silva providers. The returned registry and the
 * Community provider instance are returned together so the consuming
 * hook can wire its `useLiveQuery` subscription into the provider's
 * snapshot setter.
 */

import {
  DictionaryRegistry,
  LopesDaSilvaProvider,
  PeaceCorpsProvider,
} from "@papia/text-core";
import { CommunityProvider } from "./community-provider";

export interface SkrebeDictionaryRegistry {
  registry: DictionaryRegistry;
  community: CommunityProvider;
}

/**
 * Build a fresh registry pre-populated with Peace Corps, Lopes da Silva,
 * and Community in that order. Order matters because `listProviders()`
 * preserves insertion order and the sidebar renders datasets in the same
 * sequence.
 */
export function createSkrebeDictionaryRegistry(): SkrebeDictionaryRegistry {
  const registry = new DictionaryRegistry();
  registry.register(new PeaceCorpsProvider());
  registry.register(new LopesDaSilvaProvider());
  const community = new CommunityProvider();
  registry.register(community);
  return { registry, community };
}
