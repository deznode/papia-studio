/**
 * Dictionary module barrel export
 */

export type {
  DialectTag,
  DictDefinition,
  DictEntry,
  DictMeta,
  DictionaryProvider,
  LookupOptions,
} from "./types.js";

export { PeaceCorpsProvider } from "./peace-corps-provider.js";
export { LopesDaSilvaProvider } from "./lopes-da-silva-provider.js";
export { DictionaryRegistry, createDefaultRegistry } from "./registry.js";
