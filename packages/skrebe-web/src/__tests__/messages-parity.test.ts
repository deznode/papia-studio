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

/**
 * Dotted path → leaf value, for every leaf. Arrays are leaves — their contents
 * are copy, not structure.
 *
 * Returns pairs rather than paths alone so the array-length check can read the
 * value it already walked past, instead of re-descending from the root.
 */
function leaves(value: unknown, prefix = ""): [string, unknown][] {
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    return [[prefix, value]];
  }
  return Object.entries(value as Record<string, unknown>).flatMap(([k, v]) =>
    leaves(v, prefix ? `${prefix}.${k}` : k)
  );
}

const { defaultLocale, locales } = routing;
const reference = new Map(leaves(loadCatalog(defaultLocale)));
const referencePaths = [...reference.keys()];

describe("message catalog parity", () => {
  it("has a reference catalog with keys", () => {
    expect(referencePaths.length).toBeGreaterThan(0);
  });

  const others = locales.filter((l) => l !== defaultLocale);

  describe.each(others)("%s", (locale) => {
    const catalog = new Map(leaves(loadCatalog(locale)));

    it(`defines every key in ${defaultLocale}.json`, () => {
      // Report the names, not a count — a count is useless for actually fixing it.
      const missing = referencePaths.filter((p) => !catalog.has(p));
      expect(missing).toEqual([]);
    });

    it(`defines no key absent from ${defaultLocale}.json`, () => {
      // Catches orphans left behind by a rename on the reference side.
      const orphaned = [...catalog.keys()].filter((p) => !reference.has(p));
      expect(orphaned).toEqual([]);
    });

    it("matches array lengths for array-valued keys", () => {
      const mismatched = [...reference]
        .filter(([, v]) => Array.isArray(v))
        .map(([path, v]) => {
          const actual = catalog.get(path);
          return {
            path,
            expected: (v as unknown[]).length,
            actual: Array.isArray(actual) ? actual.length : null,
          };
        })
        .filter((r) => r.expected !== r.actual);

      // `hero.headingLines` renders as two deliberate lines; a locale that
      // collapses it to one silently changes the layout.
      expect(mismatched).toEqual([]);
    });
  });
});
