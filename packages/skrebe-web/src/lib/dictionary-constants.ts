/**
 * Shared constants for dictionary and word list UI components.
 *
 * Centralizes the POS, flag, and dialect codes and the sidebar section
 * configs used across the dictionary workbench, the global WordListPanel,
 * and the word composer.
 *
 * **Identifiers only.** Every display label for these codes lives in the
 * message catalog under `dictionaryLabels` (spec 070 FR-002), so this module
 * holds nothing a locale could change — see `useDictionaryLabels`.
 */

import type { Dialect, PartOfSpeech } from "@papia/text-core";
import type { CorrectionFlag } from "@/lib/storage/db";

/**
 * Part-of-speech codes offered by select/dropdown controls, in display order.
 *
 * Codes only — the words a reader sees ("Noun", "n") are catalog copy under
 * `dictionaryLabels.pos` / `dictionaryLabels.posAbbr` (spec 070 FR-002). A
 * code is a persisted identifier and must never be translated; a label is UI
 * and must never be persisted.
 */
export const POS_VALUES: readonly PartOfSpeech[] = [
  "noun",
  "verb",
  "adj",
  "adv",
  "prep",
  "conj",
  "pron",
  "intj",
  "art",
];

/** Correction-flag codes offered by correction forms (`dictionaryLabels.flag`). */
export const FLAG_VALUES: readonly Exclude<
  CorrectionFlag,
  "migrated-from-userwords"
>[] = ["ocr-artifact", "non-alupec", "needs-review"];

/**
 * Sidebar dot color for each dataset, expressed as a CSS custom property
 * name (without the leading `--`). Resolved by callers via
 * oklch(from var(--TOKEN) l c h / 1) or bg-[var(--TOKEN)] at runtime.
 */
export const DATASET_DOT_TOKEN: Record<string, string> = {
  "peace-corps": "primary",
};

/**
 * Sidebar flag color tokens for the 3-facet filter group. Same encoding
 * as `DATASET_DOT_TOKEN`.
 */
export const FLAG_DOT_TOKEN: Record<CorrectionFlag, string> = {
  "needs-review": "warning",
  "ocr-artifact": "destructive",
  "non-alupec": "accent",
  "migrated-from-userwords": "muted",
};

/**
 * The 3-facet flag filter rows in their canonical display order
 * (Needs review → OCR artifact → Non-ALUPEC, per spec 047 FR-003).
 * `key` matches the `FlagFilter` field name on the hook, and names the row's
 * label under `dictionaryLabels.flagFilter`.
 */
export const SIDEBAR_FLAG_ROWS: ReadonlyArray<{
  key: "review" | "ocr" | "nonalupec";
  dotToken: string;
}> = [
  { key: "review", dotToken: "warning" },
  { key: "ocr", dotToken: "destructive" },
  { key: "nonalupec", dotToken: "accent" },
];

/**
 * The five POS categories surfaced as nav items in the sidebar.
 * `value` matches `PartOfSpeech` on the hook's `filters.pos` setter; its
 * plural label is `dictionaryLabels.posPlural.{value}`.
 */
export const SIDEBAR_POS_VALUES: readonly PartOfSpeech[] = [
  "noun",
  "verb",
  "adj",
  "pron",
  "adv",
];

/** A–Z alphabet (uppercase) for the Jump-to-letter grid. */
export const SIDEBAR_LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");

/**
 * Dialect select options for the EntryDetail correction form. Uses the
 * `Dialect` enum from text-core (which `WordCorrection.corrections.dialect`
 * is typed against) — *not* `DialectTag` (the richer island-level set used
 * on dictionary entries). Labels: `dictionaryLabels.dialect.{value}`.
 */
export const DIALECT_VALUES: readonly Dialect[] = [
  "common",
  "badiu",
  "sanpajudu",
];
