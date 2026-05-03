import type { GlossaryEntry } from "@papia/text-core";

/**
 * Lightweight glossary context for API requests.
 * Strips internal fields (id, notes) before sending to the LLM.
 */
export interface GlossaryContext {
  source: string;
  targets: string[];
  policy: "must" | "should" | "avoid";
  context?: string;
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
