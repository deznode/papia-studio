/**
 * Glossary types for Kriolu vocabulary and terminology enforcement
 */

import type { PresetDialect } from "./dialect/mapping.js";

/**
 * Glossary enforcement policy
 * - must: Source term (English) MUST be translated with one of the target terms (error if not)
 * - should: Preferred translation, but alternatives allowed (warning if non-preferred)
 * - avoid: Target term (Kriolu) should NOT be used in target text (error if found)
 * - prefer: Kriolu→Kriolu normative preference (spec 056 / ADR-0028). `source` is a
 *   disfavored Kriolu form matched against the **target/Kriolu** text; `targets[0]` is the
 *   preferred Kriolu replacement (suggested + auto-fixable). Unlike must/should, prefer is
 *   keyed on Kriolu, so it works in monolingual mode where there is no source text.
 */
export type GlossaryPolicy = "must" | "should" | "avoid" | "prefer";

/**
 * Register classification for a target term, per the catalog's
 * glossary-entry.schema.json (spec-043). Carried via `GlossaryEntry.targetMeta`.
 */
export type TargetRegister = "formal" | "neutral" | "informal" | "slang";

/**
 * Rich per-target metadata carried alongside the flat `targets: string[]`
 * field on `GlossaryEntry`. Populated when an entry was adopted from a
 * marketplace preset (`marketplace/preset-glossary.ts`). Empty/undefined
 * for entries authored directly in Skrebe (globalGlossary, bundle.glossary).
 *
 * Index-aligned with `GlossaryEntry.targets`: `targets[i]` and
 * `targetMeta[i]` describe the same target term.
 *
 * Not serialized to `.papia.json` exports — stripped at the export boundary
 * to keep the wire format stable.
 */
export interface TargetMeta {
  /** The target term (same as `GlossaryEntry.targets[i]`) */
  term: string;
  /** Whether this target is the preferred translation. At most one per entry. */
  preferred?: boolean;
  /** Island-level dialect this target belongs to, when known */
  dialect?: PresetDialect;
  /** Register classification when known */
  register?: TargetRegister;
}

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

  /**
   * Optional per-target metadata (preset origin, dialect, register).
   * Index-aligned with `targets`. Populated only for entries adopted from
   * a marketplace preset (spec-043). Absent for user-authored entries.
   */
  targetMeta?: TargetMeta[];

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
  | "noun"
  | "verb"
  | "adjective"
  | "adverb"
  | "pronoun"
  | "preposition"
  | "conjunction"
  | "interjection"
  | "article"
  | string;

export interface GlossaryExample {
  /** Example sentence in Kriolu */
  kriolu: string;

  /** Translation */
  translation?: string;

  /** Source attribution */
  source?: string;
}
