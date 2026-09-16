"use client";

import { useMemo } from "react";
import { useLocale, useNow } from "next-intl";
import { asLocale } from "@/i18n/routing";
import {
  INTL_LOCALES,
  formatDateTime,
  formatRelativeTime,
} from "@/i18n/format";

/**
 * Locale-aware date and relative-time formatting for app components.
 *
 * Use this rather than next-intl's `useFormatter` for dates: that formatter
 * passes the bare `kea` tag to `Intl`, which Chromium resolves to en-US (see
 * `INTL_LOCALES`). It also rules out the `ENVIRONMENT_FALLBACK` error
 * `useFormatter().relativeTime(date)` raises per call when no `now` is passed —
 * ~180 console errors on opening the editor before this hook existed.
 */
export function useLocaleFormat() {
  const locales = INTL_LOCALES[asLocale(useLocale())];
  const now = useNow();

  return useMemo(
    () => ({
      dateTime: (
        value: Date | number | string,
        options?: Intl.DateTimeFormatOptions
      ) => formatDateTime(value, locales, options),
      relativeTime: (value: Date | number | string) =>
        formatRelativeTime(value, now, locales),
    }),
    [locales, now]
  );
}
