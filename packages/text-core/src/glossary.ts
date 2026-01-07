/**
 * Glossary types for Kriolu vocabulary
 *
 * TODO: Fill in from external spec
 */

export interface GlossaryEntry {
  /** Unique entry identifier */
  id: string;

  /** Kriolu term (ALUPEC spelling) */
  term: string;

  /** Portuguese translation(s) */
  portuguese?: string[];

  /** English translation(s) */
  english?: string[];

  /** Part of speech */
  pos?: PartOfSpeech;

  /** Usage examples */
  examples?: GlossaryExample[];

  /** Dialectal notes (e.g., "Brava", "Santiago") */
  dialect?: string;

  /** Additional notes */
  notes?: string;
}

export type PartOfSpeech =
  | 'noun'
  | 'verb'
  | 'adjective'
  | 'adverb'
  | 'pronoun'
  | 'preposition'
  | 'conjunction'
  | 'interjection'
  | 'article'
  | string;

export interface GlossaryExample {
  /** Example sentence in Kriolu */
  kriolu: string;

  /** Translation */
  translation?: string;

  /** Source attribution */
  source?: string;
}
