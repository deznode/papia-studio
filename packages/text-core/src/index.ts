/**
 * @papia/text-core
 *
 * Shared types and utilities for Papia document bundles
 */

// Bundle types, constants, and utilities
export type {
  DocumentBundle,
  BundleMeta,
  DocumentContent,
  Segment,
  SegmentStatus,
  ReviewEvent,
  ReviewEventType,
  Version,
} from './bundle';

export { BUNDLE_VERSION, LANGUAGE, validateBundle, migrateBundle } from './bundle';
export type { ParagraphInfo, SegmentTransition, ReconcileResult } from './bundle';
export { deriveSegments, reconcileSegments } from './bundle';

// Annotation types
export type {
  Annotation,
  AnnotationType,
  AnnotationData,
  AnnotationRange,
  Severity,
  SuggestionCandidate,
  SuggestionSource,
} from './annotations';

// Glossary types
export type {
  GlossaryEntry,
  GlossaryPolicy,
  DictionaryEntry,
  GlossaryExample,
} from './glossary';

// Part of speech (canonical type from wordlist)
export type { PartOfSpeech } from './alupec/wordlist';

// Quality Checks (QC) module
export type { Check, CheckContext, CheckSummary } from './qc';
export { CheckPipeline, createPipeline } from './qc';
export { PreservationCheck, createPreservationCheck } from './qc';
export { GlossaryCheck, createGlossaryCheck } from './qc';

// ALUPEC linting module
export type {
  ALUPECRule,
  DialectPreference,
  RuleCategory,
  RuleMatch,
  RuleResult,
} from './alupec';
export { ALUPECLinter, createLinter, ALL_ALUPEC_RULES } from './alupec';
export {
  FORBIDDEN_CHAR_RULES,
  DIGRAPH_RULES,
  CALQUE_RULES,
  FUNCTION_WORD_RULES,
} from './alupec';

// Merged word list for combining bundled + user words
export { MergedWordList, createMergedWordList } from './alupec';
export type { UserWordEntry, MergedWordEntry, WordCorrectionOverlay } from './alupec';

// Bundled wordlist + typed-variant query APIs (ADR-0011)
export type { WordEntry, WordList, WordListStats } from './alupec';
export {
  getWordList,
  getEntries,
  hasWord,
  getEntry,
  isOrthographicVariant,
  getOrthographicCorrection,
  isDialectVariant,
  getDialectVariants,
  getOrthographicVariants,
  getSynonyms,
  getStats,
} from './alupec';

// Dictionary provider module
export type {
  DialectTag,
  DictDefinition,
  DictEntry,
  DictMeta,
  DictionaryProvider,
  LookupOptions,
} from './dictionary';
export { PeaceCorpsProvider } from './dictionary';
export { DictionaryRegistry, createDefaultRegistry } from './dictionary';

// Dialect mapping utilities
export type { DialectVariant, Dialect } from './dialect/mapping';
export {
  variantToPreference,
  preferenceToVariant,
  preferenceToWordlistDialects,
  isDialectCompatible,
  filterByDialect,
  filterWordEntriesByDialect,
} from './dialect/mapping';

// Tokenizer module
export type { SentenceInfo, Token, TokenizeResult } from './tokenizer';
export { normalizeText, normalizeTMKey } from './tokenizer';
export { segmentSentences, tokenizeWords, detectPhrases, MWE_LIST, tokenize } from './tokenizer';

// Translation Memory types and lookup
export type { TMBand, TMEntry, TMLookupResult } from './tm';
export { tmLookupExact, tmLookup, tmLookupFuzzy } from './tm';

// Eval module
export type { ALUPECComplianceResult } from './eval';
export { scoreALUPECCompliance } from './eval';

// Configuration schema (papia.config.json) — per ADR-0012 Open Question 4
export type {
  AIProvider,
  ApiKeySource,
  ApiKeyResolverDeps,
  PapiaConfig,
  ParsePapiaConfigError,
  ParsePapiaConfigResult,
  ParsePapiaConfigSuccess,
} from './config';
export {
  aiProviderSchema,
  apiKeySourceSchema,
  papiaConfigSchema,
  parsePapiaConfig,
  resolveApiKey,
  DEFAULT_API_KEY_ENV_VAR,
  PAPIA_CONFIG_VERSION,
} from './config';
