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
} from "./bundle/index.js";

export {
  BUNDLE_VERSION,
  LANGUAGE,
  validateBundle,
  migrateBundle,
} from "./bundle/index.js";
export type {
  ParagraphInfo,
  ReviewUnit,
  ReviewUnitState,
  ReviewTransition,
  ReconcileReviewResult,
  SegmentTransition,
  ReconcileResult,
} from "./bundle/index.js";
export {
  deriveSegments,
  deriveReviewUnits,
  reconcileReview,
  reconcileSegments,
} from "./bundle/index.js";

// Editor mode (spec 050 — proofread mode)
export type { BundleMode } from "./bundle/index.js";
export { getBundleMode, isMonolingualBundle } from "./bundle/index.js";

// Persisted proofread review state (spec 050 follow-up — see DocumentBundle.proofread)
export type {
  PersistedProofread,
  PersistedProofreadProposal,
  PersistedProofreadCategory,
} from "./bundle/index.js";

// Unified review model (spec 058 — ADR-0029)
export type {
  ReviewStatus,
  ProposalCategory,
  ProposalHunk,
  Proposal,
  ReviewRecord,
} from "./bundle/index.js";

// Sidecar schema (ADR-0012 P1 / spec 035) — companion `<id>.papia.json` for filesystem mode
export type { Sidecar } from "./bundle/index.js";
export {
  SIDECAR_VERSION,
  migrateSidecar,
  sidecarSchema,
  splitBundleSidecar,
} from "./bundle/index.js";

// Annotation types
export type {
  Annotation,
  AnnotationType,
  AnnotationData,
  AnnotationRange,
  Severity,
  SuggestionCandidate,
  SuggestionSource,
} from "./annotations.js";
export { dictionaryWord } from "./annotations.js";

// Glossary types
export type {
  GlossaryEntry,
  GlossaryPolicy,
  TargetMeta,
  TargetRegister,
  DictionaryEntry,
  GlossaryExample,
} from "./glossary.js";

// Part of speech (canonical type from wordlist)
export type { PartOfSpeech } from "./alupec/wordlist.js";

// Quality Checks (QC) module
export type { Check, CheckContext, CheckSummary } from "./qc/index.js";
export { CheckPipeline, createPipeline } from "./qc/index.js";
export { PreservationCheck, createPreservationCheck } from "./qc/index.js";
export { GlossaryCheck, createGlossaryCheck } from "./qc/index.js";

// ALUPEC linting module
export type {
  ALUPECRule,
  CreateLinterOptions,
  DialectPreference,
  LintPolicy,
  RuleCategory,
  RuleMatch,
  RuleResult,
} from "./alupec/index.js";
export {
  ALUPECLinter,
  createLinter,
  DEFAULT_LINT_POLICY,
  ALL_ALUPEC_RULES,
} from "./alupec/index.js";

// Knowledge Graph (Phase 1) — word-node graph over the ALUPEC wordlist.
export type {
  Relation,
  CanonicalMatch,
  WordVariants,
  WordAlternative,
  WordAlternatives,
} from "./kg/index.js";
export {
  buildReverseIndex,
  rankCanonicalMatches,
  getCanonical,
  getVariants,
  getAlternatives,
  getOrthographicVariantStrings,
} from "./kg/index.js";

// Unicode word-boundary helpers (single source of truth for word chars)
export {
  UNICODE_WORD_CHAR,
  UNICODE_WORD_BEFORE,
  UNICODE_WORD_AFTER,
  unicodeWord,
  escapeRegExp,
} from "./alupec/index.js";

// Word-boundary expansion (editor decorations, allowlist checks)
export {
  getFullWord,
  getFullWordRange,
  type WordRange,
} from "./alupec/index.js";

export {
  FORBIDDEN_CHAR_RULES,
  DIGRAPH_RULES,
  CALQUE_RULES,
  FUNCTION_WORD_RULES,
} from "./alupec/index.js";

// Merged word list for combining bundled + user words
export { MergedWordList, createMergedWordList } from "./alupec/index.js";
export type {
  UserWordEntry,
  MergedWordEntry,
  WordCorrectionOverlay,
} from "./alupec/index.js";

// Bundled wordlist + typed-variant query APIs (ADR-0011)
export type { WordEntry, WordList, WordListStats } from "./alupec/index.js";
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
} from "./alupec/index.js";

// Dictionary provider module
export type {
  DialectTag,
  DictDefinition,
  DictEntry,
  DictMeta,
  DictionaryProvider,
  LookupOptions,
} from "./dictionary/index.js";
export { BundledProvider } from "./dictionary/index.js";
export type { BundledProviderOptions } from "./dictionary/index.js";
export {
  DictionaryRegistry,
  createDefaultRegistry,
} from "./dictionary/index.js";

// Dialect mapping utilities
export type {
  DialectVariant,
  Dialect,
  PresetDialect,
} from "./dialect/mapping.js";
export {
  variantToPreference,
  preferenceToVariant,
  preferenceToWordlistDialects,
  isDialectCompatible,
  filterByDialect,
  filterWordEntriesByDialect,
} from "./dialect/mapping.js";

// Glossary marketplace (spec-043)
export type {
  IndexEntry,
  CatalogIndex,
  PresetDomain,
  PresetAuthor,
  PresetManifest,
  PresetPartOfSpeech,
  PresetEntryRegister,
  PresetGlossaryTarget,
  GlossaryFileEntry,
  PresetGlossaryFile,
  InstalledPreset,
} from "./marketplace/index.js";
export {
  MarketplaceError,
  CatalogUnavailableError,
  CatalogPayloadError,
  CatalogSchemaVersionError,
  CatalogParseError,
  CatalogIntegrityError,
  PresetValidationError,
  presetDialectToDialect,
  adoptPresetEntry,
  DEFAULT_CATALOG_URL,
  CATALOG_CACHE_TTL_MS,
  MAX_INDEX_BYTES,
  MAX_MANIFEST_BYTES,
  MAX_GLOSSARY_BYTES,
  ACCEPTABLE_CONTENT_TYPE_PREFIXES,
  CATALOG_SCHEMA_VERSION,
  getValidators,
  fetchIndex,
  hasUpdate,
  compareSemver,
} from "./marketplace/index.js";
export type { MarketplaceValidators } from "./marketplace/index.js";

// Tokenizer module
export type {
  ProseParagraph,
  SentenceInfo,
  Token,
  TokenizeResult,
} from "./tokenizer/index.js";
export { normalizeText, normalizeTMKey } from "./tokenizer/index.js";
export {
  segmentSentences,
  segmentSentenceTexts,
  tokenizeWords,
  detectPhrases,
  MWE_LIST,
  tokenize,
} from "./tokenizer/index.js";
// Paragraph segmentation + hashing (spec 050 — proofread mode)
export {
  segmentParagraphs,
  normalizeForHash,
  paragraphHash,
  paragraphId,
  paragraphIdShort,
} from "./tokenizer/index.js";

// Translation Memory types and lookup
export type { TMBand, TMEntry, TMLookupResult } from "./tm/index.js";
export { tmLookupExact, tmLookup, tmLookupFuzzy } from "./tm/index.js";
export { alignSentencePairs } from "./tm/index.js";
export type { SentencePair } from "./tm/index.js";

// Eval module
export type { ALUPECComplianceResult } from "./eval/index.js";
export { scoreALUPECCompliance } from "./eval/index.js";

// Filename utilities
export { slugifyTitle } from "./util/slugify.js";

// Configuration schema (papia.config.json) — per ADR-0012 Open Question 4
export type {
  AIProvider,
  ApiKeySource,
  ApiKeyResolverDeps,
  PapiaConfig,
  ParsePapiaConfigError,
  ParsePapiaConfigResult,
  ParsePapiaConfigSuccess,
} from "./config/index.js";
export {
  aiProviderSchema,
  apiKeySourceSchema,
  papiaConfigSchema,
  parsePapiaConfig,
  resolveApiKey,
  DEFAULT_API_KEY_ENV_VAR,
  PAPIA_CONFIG_VERSION,
} from "./config/index.js";
// `findConfigUp` is exposed via `@papia/text-core/node` (Node-only subpath)
// because it imports `node:fs`. Keeping it out of the main barrel prevents
// Turbopack from refusing to chunk skrebe-web client modules.

// Project-root glossary schema (papia.glossary.json) — per ADR-0012 P2/P4
export type {
  GlossaryPolicyValue,
  ProjectGlossary,
  ProjectGlossaryEntry,
  ParsePapiaGlossaryError,
  ParsePapiaGlossaryResult,
  ParsePapiaGlossarySuccess,
} from "./config/index.js";
export {
  PAPIA_GLOSSARY_VERSION,
  glossaryPolicySchema,
  projectGlossaryEntrySchema,
  papiaGlossarySchema,
  parsePapiaGlossary,
} from "./config/index.js";

// Project-root word allowlist schema (papia.dictionary.json) — feeds the
// linter's userWords suppression path.
//
// **Deprecated by ADR-0025** in favor of `papia.vocabulary.txt` (see below).
// Kept for two releases so existing users (PR #112 timeframe) can migrate
// without breakage. Loaders that consume both files should prefer vocabulary
// and emit a deprecation hint when dictionary is found.
export type {
  DictionaryWord,
  PapiaDictionary,
  ParsePapiaDictionaryError,
  ParsePapiaDictionaryResult,
  ParsePapiaDictionarySuccess,
} from "./config/index.js";
export {
  PAPIA_DICTIONARY_VERSION,
  dictionaryWordSchema,
  papiaDictionarySchema,
  parsePapiaDictionary,
  toUserWordEntries,
} from "./config/index.js";

// Project-root descriptive vocabulary (papia.vocabulary.txt) — canonical per
// ADR-0025. cSpell-compatible plain text; feeds ALUPEC `userWords` suppression
// in every consumer (text-cli, vscode-papia, skrebe-web FS-mode).
export type { ParsedVocabulary } from "./config/index.js";
export {
  VOCABULARY_FILENAME,
  VOCABULARY_HEADER,
  parseVocabulary,
  sortedInsert,
  sortWords,
  serializeVocabulary,
  vocabularyToUserWordEntries,
} from "./config/index.js";

// Project-root translation memory schema (papia.tm.json) — per ADR-0012 P2/P4
export type {
  ProjectTM,
  ProjectTMEntry,
  ParsePapiaTMError,
  ParsePapiaTMResult,
  ParsePapiaTMSuccess,
} from "./config/index.js";
export {
  PAPIA_TM_VERSION,
  projectTMEntrySchema,
  papiaTMSchema,
  parsePapiaTM,
} from "./config/index.js";

// Skrebe deep-link helpers — URL build/parse for /editor/<basename>?file=<relpath>
export type {
  BuildSkrebeUrlInput,
  ParsedSkrebeUrl,
  BuildVSCodeUrlInput,
  BuildFinderUrlInput,
} from "./deep-link/index.js";
export {
  buildSkrebeEditorPath,
  buildSkrebeEditorUrl,
  parseSkrebeEditorUrl,
  buildVSCodeUrl,
  buildFinderUrl,
} from "./deep-link/index.js";
