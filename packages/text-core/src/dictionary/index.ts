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
} from './types';

export { PeaceCorpsProvider } from './peace-corps-provider';
export { DictionaryRegistry, createDefaultRegistry } from './registry';
