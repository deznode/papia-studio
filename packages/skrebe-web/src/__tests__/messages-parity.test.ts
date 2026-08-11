import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { routing } from "@/i18n/routing";

/**
 * Every locale catalog must expose exactly the same key set.
 *
 * A missing key is not a silent degradation — next-intl renders the raw dotted
 * path, so a reader sees `hero.lead` where a sentence belongs. That failure is
 * cheap to catch here and expensive to catch in production, and it gets easier
 * to introduce with every wave that grows the catalog.
 *
 * Locale-agnostic by construction: it iterates `routing.locales`, so Spec Waves
 * 2–4 (and any third locale) are covered without editing this file.
 */

const MESSAGES_DIR = join(__dirname, "../../messages");

function loadCatalog(locale: string): Record<string, unknown> {
  return JSON.parse(readFileSync(join(MESSAGES_DIR, `${locale}.json`), "utf8"));
}

/** Full dotted paths. Arrays are leaves — their contents are copy, not structure. */
function keyPaths(value: unknown, prefix = ""): string[] {
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    return [prefix];
  }
  return Object.entries(value as Record<string, unknown>).flatMap(([k, v]) =>
    keyPaths(v, prefix ? `${prefix}.${k}` : k)
  );
}

/** Dotted path → value, for the array-length comparison. */
function at(catalog: Record<string, unknown>, path: string): unknown {
  return path
    .split(".")
    .reduce<unknown>(
      (acc, k) =>
        acc && typeof acc === "object"
          ? (acc as Record<string, unknown>)[k]
          : undefined,
      catalog
    );
}

const { defaultLocale, locales } = routing;
const reference = loadCatalog(defaultLocale);
const referencePaths = keyPaths(reference);

describe("message catalog parity", () => {
  it("has a reference catalog with keys", () => {
    expect(referencePaths.length).toBeGreaterThan(0);
  });

  const others = locales.filter((l) => l !== defaultLocale);

  describe.each(others)("%s", (locale) => {
    const catalog = loadCatalog(locale);
    const paths = keyPaths(catalog);

    it(`defines every key in ${defaultLocale}.json`, () => {
      // Report the names, not a count — a count is useless for actually fixing it.
      const missing = referencePaths.filter((p) => !paths.includes(p));
      expect(missing).toEqual([]);
    });

    it(`defines no key absent from ${defaultLocale}.json`, () => {
      // Catches orphans left behind by a rename on the reference side.
      const orphaned = paths.filter((p) => !referencePaths.includes(p));
      expect(orphaned).toEqual([]);
    });

    it("matches array lengths for array-valued keys", () => {
      const mismatched = referencePaths
        .filter((p) => Array.isArray(at(reference, p)))
        .map((p) => ({
          path: p,
          expected: (at(reference, p) as unknown[]).length,
          actual: Array.isArray(at(catalog, p))
            ? (at(catalog, p) as unknown[]).length
            : null,
        }))
        .filter((r) => r.expected !== r.actual);

      // `hero.headingLines` renders as two deliberate lines; a locale that
      // collapses it to one silently changes the layout.
      expect(mismatched).toEqual([]);
    });
  });
});
