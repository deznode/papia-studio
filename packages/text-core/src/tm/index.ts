/**
 * Translation Memory Module
 *
 * Types and utilities for translation memory storage and lookup.
 */

export type { TMEntry } from './types';
export type { TMBand, TMLookupResult } from './lookup';
export { tmLookupExact, tmLookup } from './lookup';
export { tmLookupFuzzy, wordEditDistance } from './fuzzy';
