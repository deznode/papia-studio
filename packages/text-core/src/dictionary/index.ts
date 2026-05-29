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

export { BundledProvider } from "./bundled-provider.js";
export type { BundledProviderOptions } from "./bundled-provider.js";
export { DictionaryRegistry, createDefaultRegistry } from "./registry.js";
