/**
 * Spec 070 extraction gap, decision 5 — dates and times on Chromium.
 *
 * Chromium ships a trimmed CLDR set with no `kea` data, so
 * `new Intl.RelativeTimeFormat("kea")` resolves to **en-US** there: a Kriolu
 * reader sees "2 minutes ago". Firefox and WebKit carry `kea` in full, and so
 * does Node — which is exactly why no test ever saw the defect.
 *
 * Ruled 2026-09-13: build every formatter from `["kea", "pt-CV"]`. Cape Verdean
 * Portuguese is not Kriolu, but it is a far less wrong fallback than American
 * English. Node cannot impersonate Chromium's missing locale, so the fallback
 * is proven with a tag no runtime supports (`zz`) standing in for `kea`.
 */
import { describe, expect, it } from "vitest";
import { routing } from "@/i18n/routing";
import { INTL_LOCALES, formatDateTime, formatRelativeTime } from "../format";

const NOW = new Date("2026-09-12T15:00:00Z");
const ago = (seconds: number) => new Date(NOW.getTime() - seconds * 1000);

describe("INTL_LOCALES", () => {
  it("leads with the UI locale itself for every routed locale", () => {
    for (const locale of routing.locales) {
      expect(INTL_LOCALES[locale][0]).toBe(locale);
    }
  });

  it("falls Kriolu back to Cape Verdean Portuguese, not to English", () => {
    expect(INTL_LOCALES.kea).toEqual(["kea", "pt-CV"]);
  });
});

describe("formatRelativeTime", () => {
  it("collapses anything under a minute to 'now'", () => {
    expect(formatRelativeTime(ago(30), NOW, INTL_LOCALES.en)).toBe("now");
  });

  it.each([
    [300, "5 minutes ago"],
    [7200, "2 hours ago"],
    [3 * 86400, "3 days ago"],
  ])("picks the unit for %is", (seconds, expected) => {
    expect(formatRelativeTime(ago(seconds), NOW, INTL_LOCALES.en)).toBe(
      expected
    );
  });

  it("renders Kriolu where the runtime has kea data", () => {
    expect(formatRelativeTime(ago(120), NOW, INTL_LOCALES.kea)).toBe(
      "a ten 2 minutu"
    );
  });

  it("falls through to the next locale when the first is unsupported", () => {
    // `zz` plays Chromium's missing `kea`.
    expect(formatRelativeTime(ago(120), NOW, ["zz", "pt-CV"])).toBe(
      "há 2 minutos"
    );
  });
});

/**
 * Stage 2 review, Critical: `Intl.DateTimeFormat.prototype.format` throws a
 * `RangeError` on an invalid date, where the `toLocale*String` calls these
 * replaced returned "Invalid Date". A malformed timestamp in an imported
 * `.papia.json` must degrade the label, not take down the render.
 */
describe("invalid dates degrade, they do not throw", () => {
  it("formatDateTime returns 'Invalid Date'", () => {
    expect(formatDateTime("not-a-date", INTL_LOCALES.en)).toBe("Invalid Date");
    expect(
      formatDateTime(Number.NaN, INTL_LOCALES.kea, { dateStyle: "medium" })
    ).toBe("Invalid Date");
  });

  it("formatRelativeTime returns 'Invalid Date'", () => {
    expect(
      formatRelativeTime(undefined as unknown as string, NOW, INTL_LOCALES.en)
    ).toBe("Invalid Date");
    expect(formatRelativeTime("garbage", NOW, INTL_LOCALES.kea)).toBe(
      "Invalid Date"
    );
  });
});

describe("formatDateTime", () => {
  it("formats through the fallback chain", () => {
    const opts = { month: "short", day: "numeric", year: "numeric" } as const;
    expect(formatDateTime(NOW, INTL_LOCALES.kea, opts)).toBe("12 Set 2026");
    expect(formatDateTime(NOW, ["zz", "pt-CV"], opts)).not.toMatch(/Sep/);
  });
});
