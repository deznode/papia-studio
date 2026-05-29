/**
 * Dictionary Registry
 *
 * Manages multiple DictionaryProvider instances and fans out
 * lookups across all registered providers.
 */

import { getEntries } from "../alupec/wordlist.js";
import type {
  DictEntry,
  DictMeta,
  DictionaryProvider,
  LookupOptions,
} from "./types.js";
import { BundledProvider } from "./bundled-provider.js";

export class DictionaryRegistry {
  private providers = new Map<string, DictionaryProvider>();

  /** Register a dictionary provider */
  register(provider: DictionaryProvider): void {
    this.providers.set(provider.meta.id, provider);
  }

  /**
   * Unregister a provider by ID. No-op if the id is unknown.
   * Used by skrebe-web's `useCollectionRegistry` to reconcile registry
   * membership against a livequery of `db.collections`.
   */
  unregister(id: string): void {
    this.providers.delete(id);
  }

  /** Get a provider by ID */
  getProvider(id: string): DictionaryProvider | undefined {
    return this.providers.get(id);
  }

  /** List metadata for all registered providers */
  listProviders(): DictMeta[] {
    return Array.from(this.providers.values()).map((p) => p.meta);
  }

  /**
   * Look up a headword across all providers.
   * Returns results grouped by provider (array of entries with sourceId).
   */
  lookup(headword: string, options?: LookupOptions): DictEntry[] {
    const results: DictEntry[] = [];
    for (const provider of this.providers.values()) {
      const entry = provider.lookup(headword, options);
      if (entry) {
        results.push(entry);
      }
    }
    return results;
  }

  /**
   * Search by prefix across all providers.
   * Merges results and deduplicates by headword (keeping all sourceId variants).
   */
  search(prefix: string, options?: LookupOptions): DictEntry[] {
    const results: DictEntry[] = [];
    for (const provider of this.providers.values()) {
      results.push(...provider.search(prefix, options));
    }
    return results;
  }
}

/** Create a registry pre-loaded with the default providers */
export function createDefaultRegistry(): DictionaryRegistry {
  const registry = new DictionaryRegistry();
  registry.register(
    new BundledProvider({
      id: "peace-corps",
      name: "Peace Corps",
      shortName: "PC",
      license: "public-domain",
      attribution: "Peace Corps Cape Verde",
      entries: getEntries(),
    })
  );
  return registry;
}
