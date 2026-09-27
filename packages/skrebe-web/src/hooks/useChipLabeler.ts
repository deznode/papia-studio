"use client";

import { useMemo } from "react";
import { useTranslations } from "next-intl";
import { makeChipLabeler, type ChipLabeler } from "@/lib/proofread/rule-labels";

/**
 * The proofread chip labeler for the current locale.
 *
 * `t` changes identity with the locale, so a locale switch yields a new
 * labeler and every chip re-resolves.
 */
export function useChipLabeler(): ChipLabeler {
  const t = useTranslations("proofread.chips");
  return useMemo(() => makeChipLabeler(t), [t]);
}
