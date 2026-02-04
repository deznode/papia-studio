/**
 * Glossary types for Kriolu vocabulary and terminology enforcement
 */

/**
 * Glossary enforcement policy
 * - must: Source term MUST be translated with one of the target terms (error if not)
 * - should: Preferred translation, but alternatives allowed (warning if non-preferred)
 * - avoid: Term should NOT be used in target (error if found)
 */
export type GlossaryPolicy = 'must' | 'should' | 'avoid';

/**
 * Glossary entry for terminology enforcement
 * Used by GlossaryCheck to validate translation consistency
 */
export interface GlossaryEntry {
  /** Unique entry identifier */
  id: string;

  /** Source term (English) - matched case-insensitively with word boundaries */
  source: string;

  /** Target translations (Kriolu), first is preferred */
  targets: string[];

  /** Enforcement policy */
  policy: GlossaryPolicy;

  /** Optional context (e.g., "legal", "medical") */
  context?: string;

  /** Notes for translators */
  notes?: string;
}

/**
 * Legacy glossary entry for dictionary/vocabulary use
 * @deprecated Use GlossaryEntry with enforcement fields instead
 */
export interface DictionaryEntry {
  /** Unique entry identifier */
  id: string;

  /** Kriolu term (ALUPEC spelling) */
  term: string;

  /** Portuguese translation(s) */
  portuguese?: string[];

  /** English translation(s) */
  english?: string[];

  /** Part of speech */
  pos?: LegacyPartOfSpeech;

  /** Usage examples */
  examples?: GlossaryExample[];

  /** Dialectal notes (e.g., "Brava", "Santiago") */
  dialect?: string;

  /** Additional notes */
  notes?: string;
}

/**
 * Part of speech for legacy DictionaryEntry
 * @deprecated Use PartOfSpeech from '@papia/text-core' (exported from alupec/wordlist)
 */
type LegacyPartOfSpeech =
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
