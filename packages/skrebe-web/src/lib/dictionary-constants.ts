/**
 * Shared constants for dictionary and word list UI components.
 *
 * Centralizes POS labels, POS select options, flag options, and the
 * sidebar/POS/flag/letter section configs used across the dictionary
 * workbench, the global WordListPanel, and UserWordForm.
 */

import type { Dialect, PartOfSpeech } from "@papia/text-core";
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

/**
 * Sidebar dot color for each dataset, expressed as a CSS custom property
 * name (without the leading `--`). Resolved by callers via
 * oklch(from var(--TOKEN) l c h / 1) or bg-[var(--TOKEN)] at runtime.
 */
export const DATASET_DOT_TOKEN: Record<string, string> = {
  "peace-corps": "primary",
  "lopes-da-silva": "accent",
  community: "success",
};

/**
 * Sidebar flag color tokens for the 3-facet filter group. Same encoding
 * as `DATASET_DOT_TOKEN`.
 */
export const FLAG_DOT_TOKEN: Record<CorrectionFlag, string> = {
  "needs-review": "warning",
  "ocr-artifact": "destructive",
  "non-alupec": "accent",
};

/**
 * The 3-facet flag filter rows in their canonical display order
 * (Needs review → OCR artifact → Non-ALUPEC, per spec 047 FR-003).
 * `key` matches the `FlagFilter` field name on the hook.
 */
export const SIDEBAR_FLAG_ROWS: ReadonlyArray<{
  key: "review" | "ocr" | "nonalupec";
  label: string;
  dotToken: string;
}> = [
  { key: "review", label: "Needs review", dotToken: "warning" },
  { key: "ocr", label: "OCR artifact", dotToken: "destructive" },
  { key: "nonalupec", label: "Non-ALUPEC", dotToken: "accent" },
];

/**
 * The five POS categories surfaced as nav items in the sidebar.
 * `value` matches `PartOfSpeech` on the hook's `filters.pos` setter.
 */
export const SIDEBAR_POS_ROWS: ReadonlyArray<{
  value: PartOfSpeech;
  label: string;
}> = [
  { value: "noun", label: "Nouns" },
  { value: "verb", label: "Verbs" },
  { value: "adj", label: "Adjectives" },
  { value: "pron", label: "Pronouns" },
  { value: "adv", label: "Adverbs" },
];

/** A–Z alphabet (uppercase) for the Jump-to-letter grid. */
export const SIDEBAR_LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");

/**
 * Dialect select options for the EntryDetail correction form. Uses the
 * `Dialect` enum from text-core (which `WordCorrection.corrections.dialect`
 * is typed against) — *not* `DialectTag` (the richer island-level set used
 * on dictionary entries).
 */
export const DIALECT_OPTIONS: ReadonlyArray<{
  value: Dialect;
  label: string;
}> = [
  { value: "common", label: "Common" },
  { value: "badiu", label: "Badiu (Sotavento)" },
  { value: "sanpajudu", label: "Sanpajudu (Barlavento)" },
];
