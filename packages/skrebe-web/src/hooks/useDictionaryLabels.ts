"use client";

import { useMemo } from "react";
import { useTranslations } from "next-intl";
import type { Dialect, PartOfSpeech } from "@papia/text-core";
import type { CorrectionFlag } from "@/lib/storage/db";
import type { SIDEBAR_FLAG_ROWS } from "@/lib/dictionary-constants";

type FlagFilterKey = (typeof SIDEBAR_FLAG_ROWS)[number]["key"];

export interface DictionaryLabels {
  /** Badge abbreviation ("n", "v"); an unknown code renders as itself. */
  posAbbr(pos: string): string;
  /** Full name for a select option ("Noun"). */
  pos(pos: PartOfSpeech): string;
  /** Plural nav label ("Nouns"). */
  posPlural(pos: PartOfSpeech): string;
  dialect(dialect: Dialect): string;
  /** Only the flags a user can set; `migrated-from-userwords` is internal. */
  flag(flag: Exclude<CorrectionFlag, "migrated-from-userwords">): string;
  flagFilter(key: FlagFilterKey): string;
}

/**
 * Display labels for the codes in `dictionary-constants.ts`.
 *
 * The constants module holds identifiers only (spec 070 FR-002); this is the
 * one place those identifiers become words. Codes come from lexicon data, so
 * `posAbbr` tolerates one the catalog does not know and shows the raw code —
 * the behaviour the old `POS_LABELS[pos] ?? pos` lookup had.
 */
export function useDictionaryLabels(): DictionaryLabels {
  const t = useTranslations("dictionaryLabels");
  return useMemo(
    () => ({
      posAbbr: (pos) => (t.has(`posAbbr.${pos}`) ? t(`posAbbr.${pos}`) : pos),
      pos: (pos) => t(`pos.${pos}`),
      posPlural: (pos) => t(`posPlural.${pos}`),
      dialect: (dialect) => t(`dialect.${dialect}`),
      flag: (flag) => t(`flag.${flag}`),
      flagFilter: (key) => t(`flagFilter.${key}`),
    }),
    [t]
  );
}
