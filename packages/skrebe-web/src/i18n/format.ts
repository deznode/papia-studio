import type { Locale } from "./routing";

/**
 * The locale chain every date, time and relative-time formatter is built from.
 *
 * `kea` is not enough on its own. Chromium ships a trimmed CLDR set without
 * Kabuverdianu, so `new Intl.RelativeTimeFormat("kea")` silently resolves to
 * **en-US** there — measured in Chromium 146 and Chrome 152 — and a Kriolu
 * reader sees "2 minutes ago". Firefox and WebKit carry `kea` in full and never
 * reach the second entry.
 *
 * Cape Verdean Portuguese is the fallback (ruled 2026-09-13): not Kriolu, but a
 * far less wrong reading of `há 2 minutos` / `12/09/2026` than American
 * English. Catalog strings are unaffected; this governs `Intl` output only.
 */
export const INTL_LOCALES = {
  en: ["en"],
  kea: ["kea", "pt-CV"],
} as const satisfies Record<Locale, readonly string[]>;

type DateInput = Date | number | string;

/** What `Date#toLocaleString` returns for an invalid date, kept for parity. */
const INVALID_DATE = "Invalid Date";

const MINUTE = 60;
const HOUR = MINUTE * 60;
const DAY = HOUR * 24;
const WEEK = DAY * 7;
const MONTH = DAY * (365 / 12);
const YEAR = DAY * 365;

/** Largest unit first; the first threshold the elapsed time is under wins. */
const UNITS: ReadonlyArray<[Intl.RelativeTimeFormatUnit, number, number]> = [
  ["minute", MINUTE, HOUR],
  ["hour", HOUR, DAY],
  ["day", DAY, WEEK],
  ["week", WEEK, MONTH],
  ["month", MONTH, YEAR],
  ["year", YEAR, Infinity],
];

// Intl constructors are expensive relative to `format`, and a review log can
// render a couple of hundred rows at once.
const relativeCache = new Map<string, Intl.RelativeTimeFormat>();
const dateCache = new Map<string, Intl.DateTimeFormat>();

function relativeFormat(
  locales: readonly string[],
  numeric: "auto" | "always"
) {
  const key = `${locales.join()}|${numeric}`;
  let fmt = relativeCache.get(key);
  if (!fmt) {
    fmt = new Intl.RelativeTimeFormat([...locales], { numeric });
    relativeCache.set(key, fmt);
  }
  return fmt;
}

/**
 * "5 minutes ago" / "a ten 5 minutu", with units chosen the way next-intl's
 * `relativeTime` chooses them — except that anything under a minute reads as
 * "now". Second-level precision on a version or review row is noise, and the
 * hand-built tables this replaces said "just now" for the same window.
 */
export function formatRelativeTime(
  value: DateInput,
  now: DateInput,
  locales: readonly string[]
): string {
  const seconds = (new Date(value).getTime() - new Date(now).getTime()) / 1000;
  const elapsed = Math.abs(seconds);

  // An invalid timestamp makes `elapsed` NaN, which no threshold matches.
  if (Number.isNaN(elapsed)) return INVALID_DATE;

  if (elapsed < MINUTE) {
    return relativeFormat(locales, "auto").format(0, "second");
  }

  const [unit, size] = UNITS.find(([, , below]) => elapsed < below)!;
  return relativeFormat(locales, "always").format(
    Math.round(seconds / size),
    unit
  );
}

export function formatDateTime(
  value: DateInput,
  locales: readonly string[],
  options: Intl.DateTimeFormatOptions = {}
): string {
  const date = new Date(value);
  // `Intl.DateTimeFormat#format` throws a RangeError here, where the
  // `toLocale*String` calls this replaced returned "Invalid Date". A malformed
  // timestamp in an imported bundle must degrade a label, not a render.
  if (Number.isNaN(date.getTime())) return INVALID_DATE;

  // Sorted so `{ year, month, day }` and `{ month, day, year }` share a formatter.
  const optionsKey = JSON.stringify(
    Object.fromEntries(
      Object.entries(options).sort(([a], [b]) => a.localeCompare(b))
    )
  );
  const key = `${locales.join()}|${optionsKey}`;
  let fmt = dateCache.get(key);
  if (!fmt) {
    fmt = new Intl.DateTimeFormat([...locales], options);
    dateCache.set(key, fmt);
  }
  return fmt.format(date);
}
