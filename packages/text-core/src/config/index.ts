export {
  aiProviderSchema,
  apiKeySourceSchema,
  papiaConfigSchema,
  parsePapiaConfig,
  PAPIA_CONFIG_VERSION,
} from "./schema.js";
export type {
  AIProvider,
  ApiKeySource,
  PapiaConfig,
  ParsePapiaConfigError,
  ParsePapiaConfigResult,
  ParsePapiaConfigSuccess,
} from "./schema.js";

export { DEFAULT_API_KEY_ENV_VAR, resolveApiKey } from "./resolve.js";
export type { ApiKeyResolverDeps } from "./resolve.js";

// `findConfigUp` is intentionally NOT re-exported here. It pulls `node:fs`
// and would taint any client bundle that touches this barrel. Import it
// from the Node-only subpath: `@papia/text-core/node`.

export {
  PAPIA_GLOSSARY_VERSION,
  glossaryPolicySchema,
  projectGlossaryEntrySchema,
  papiaGlossarySchema,
  parsePapiaGlossary,
} from "./papia-glossary-schema.js";
export type {
  GlossaryPolicyValue,
  ProjectGlossary,
  ProjectGlossaryEntry,
  ParsePapiaGlossaryError,
  ParsePapiaGlossarySuccess,
  ParsePapiaGlossaryResult,
} from "./papia-glossary-schema.js";

export {
  PAPIA_DICTIONARY_VERSION,
  dictionaryWordSchema,
  papiaDictionarySchema,
  parsePapiaDictionary,
  toUserWordEntries,
} from "./papia-dictionary-schema.js";
export type {
  DictionaryWord,
  PapiaDictionary,
  ParsePapiaDictionaryError,
  ParsePapiaDictionarySuccess,
  ParsePapiaDictionaryResult,
} from "./papia-dictionary-schema.js";

export {
  PAPIA_TM_VERSION,
  projectTMEntrySchema,
  papiaTMSchema,
  parsePapiaTM,
} from "./papia-tm-schema.js";
export type {
  ProjectTM,
  ProjectTMEntry,
  ParsePapiaTMError,
  ParsePapiaTMSuccess,
  ParsePapiaTMResult,
} from "./papia-tm-schema.js";

// Vocabulary helpers — canonical per ADR-0025. Pure functions, safe for any
// bundle. `findVocabularyUp` (file discovery) lives in the Node-only subpath
// (`@papia/text-core/node`) since it touches `node:fs`.
export {
  VOCABULARY_FILENAME,
  VOCABULARY_HEADER,
  parseVocabulary,
  sortedInsert,
  sortWords,
  serializeVocabulary,
  vocabularyToUserWordEntries,
} from "./papia-vocabulary.js";
export type { ParsedVocabulary } from "./papia-vocabulary.js";
