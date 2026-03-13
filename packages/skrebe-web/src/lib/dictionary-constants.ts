/**
 * Shared constants for dictionary and word list UI components.
 *
 * Centralizes POS labels, POS select options, and flag options
 * used across DictionaryEntryRow, DictionaryFilters, WordListPanel,
 * and UserWordForm.
 */

import type { PartOfSpeech } from "@papia/text-core";
import type { CorrectionFlag } from "@/lib/storage/db";

/** Abbreviated part-of-speech labels for badges */
export const POS_LABELS: Record<PartOfSpeech, string> = {
  noun: "n",
  verb: "v",
  adj: "adj",
  adv: "adv",
  prep: "prep",
  conj: "conj",
  pron: "pron",
  intj: "intj",
  art: "art",
  other: "?",
  unknown: "?",
};

/** Full POS option list for select/dropdown controls */
export const POS_OPTIONS: { value: PartOfSpeech; label: string }[] = [
  { value: "noun", label: "Noun" },
  { value: "verb", label: "Verb" },
  { value: "adj", label: "Adjective" },
  { value: "adv", label: "Adverb" },
  { value: "prep", label: "Preposition" },
  { value: "conj", label: "Conjunction" },
  { value: "pron", label: "Pronoun" },
  { value: "intj", label: "Interjection" },
  { value: "art", label: "Article" },
];

/** Flag option list for correction forms */
export const FLAG_OPTIONS: { value: CorrectionFlag; label: string }[] = [
  { value: "ocr-artifact", label: "OCR Artifact" },
  { value: "non-alupec", label: "Non-ALUPEC" },
  { value: "needs-review", label: "Needs Review" },
];
