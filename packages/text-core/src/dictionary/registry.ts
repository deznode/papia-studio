/**
 * Dictionary Registry
 *
 * Manages multiple DictionaryProvider instances and fans out
 * lookups across all registered providers.
 */

import type {
  DictEntry,
  DictMeta,
  DictionaryProvider,
  LookupOptions,
} from './types.js';
import { PeaceCorpsProvider } from './peace-corps-provider.js';

export class DictionaryRegistry {
  private providers = new Map<string, DictionaryProvider>();

  /** Register a dictionary provider */
  register(provider: DictionaryProvider): void {
    this.providers.set(provider.meta.id, provider);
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
  registry.register(new PeaceCorpsProvider());
  return registry;
}
