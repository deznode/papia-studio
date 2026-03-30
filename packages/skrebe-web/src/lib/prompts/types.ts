import type { GlossaryEntry } from "@papia/text-core";
import type { UserWord } from "@/lib/storage/db";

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

/** Convert a full UserWord to a lightweight UserWordContext. */
export function toUserWordContext(word: UserWord): UserWordContext {
  return { word: word.word };
}
