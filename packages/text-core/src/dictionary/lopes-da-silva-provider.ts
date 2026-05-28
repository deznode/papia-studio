/**
 * Lopes da Silva Dictionary Provider (stub)
 *
 * Stub provider for the Lopes da Silva dictionary. Real data import is
 * tracked as a follow-up; this stub keeps the registry honest so the UI
 * can render the dataset alongside Peace Corps and Community while the
 * data backfill is still pending.
 */

import type {
  DictEntry,
  DictMeta,
  DictionaryProvider,
  LookupOptions,
} from "./types.js";

const META: DictMeta = {
  id: "lopes-da-silva",
  name: "Lopes da Silva",
  shortName: "LdS",
  entryCount: 0,
  license: "placeholder",
};

export class LopesDaSilvaProvider implements DictionaryProvider {
  readonly meta = META;

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  lookup(_headword: string, _options?: LookupOptions): DictEntry | undefined {
    return undefined;
  }

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  search(_prefix: string, _options?: LookupOptions): DictEntry[] {
    return [];
  }

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  listEntries(_offset?: number, _limit?: number): DictEntry[] {
    return [];
  }
}
