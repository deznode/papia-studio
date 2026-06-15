import type { GlossaryEntry, PartOfSpeech } from "@papia/text-core";

/**
 * Lightweight glossary context for API requests.
 * Strips internal fields (id, notes) before sending to the LLM.
 */
export interface GlossaryContext {
  source: string;
  targets: string[];
  policy: "must" | "should" | "avoid" | "prefer";
  context?: string;
}

/**
 * Lightweight dictionary entry for translation-context injection (spec 049 FR-006).
 * Independent of `CollectionEntry` (different package), carries only the fields the
 * formatter prints — `headword`, `pos`, `english`, `example`. The caller is responsible
 * for filtering out entries with empty `english` (the formatter does not).
 */
export interface DictionaryContextEntry {
  headword: string;
  pos?: PartOfSpeech;
  english: string;
  example?: string;
}

/**
 * A single collection's slice of dictionary context (spec 049 FR-006).
 * One `DictionaryContext` per opted-in collection; the formatter receives the array
 * pre-sorted by collection age (oldest first) so over-budget evictions drop the
 * newest collection's tail first (see Risk 5).
 */
export interface DictionaryContext {
  collection: string;
  entries: DictionaryContextEntry[];
}

/**
 * Lightweight user word context for API requests.
 * Only the word itself is needed for prompt injection.
 */
export interface UserWordContext {
  word: string;
}

/** Convert a full GlossaryEntry to a lightweight GlossaryContext. */
export function toGlossaryContext(entry: GlossaryEntry): GlossaryContext {
  return {
    source: entry.source,
    targets: entry.targets,
    policy: entry.policy,
    ...(entry.context && { context: entry.context }),
  };
}

/**
 * Convert a user word record to a lightweight UserWordContext.
 * Accepts any object with a `word: string` field for cross-package compatibility.
 */
export function toUserWordContext(word: { word: string }): UserWordContext {
  return { word: word.word };
}
