/**
 * Translation Memory Module
 *
 * Types and utilities for translation memory storage and lookup.
 */

export type { TMEntry } from "./types.js";
export type { TMBand, TMLookupResult } from "./lookup.js";
export { tmLookupExact, tmLookup } from "./lookup.js";
export { tmLookupFuzzy, wordEditDistance } from "./fuzzy.js";
export { alignSentencePairs } from "./align.js";
export type { SentencePair } from "./align.js";
