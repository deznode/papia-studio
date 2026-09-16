import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { routing } from "@/i18n/routing";
import {
  PENDING_TRANSLATION_NAMESPACES,
  isPendingTranslation,
} from "@/i18n/pending-translation";
import { FEATURED_TOOLS, SUPPORTING_TOOLS } from "@/components/marketing/tools";
import { NAV_LINKS } from "@/components/marketing/nav-links";
import {
  DOCS_BAND_ARTICLES,
  HOW_IT_WORKS_STEPS,
  ORTHOGRAPHY_PAIRS,
  VERB_IDS,
  type RunSlot,
} from "@/components/marketing/content";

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

/** Top-level namespace of a dotted catalog path (`panels.reasons.tm` -> `panels`). */
function namespaceOf(path: string): string {
  const [ns] = path.split(".");
  return ns ?? path;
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
      //
      // Namespaces mid-flight between a wave's extraction and drafting halves
      // are exempt; see `@/i18n/pending-translation`. The exemption is narrow
      // (parity only) and is proven non-permanent by the test below.
      const missing = referencePaths.filter(
        (p) => !catalog.has(p) && !isPendingTranslation(namespaceOf(p))
      );
      expect(missing).toEqual([]);
    });

    it(`defines no key absent from ${defaultLocale}.json`, () => {
      // Catches orphans left behind by a rename on the reference side.
      const orphaned = [...catalog.keys()].filter((p) => !reference.has(p));
      expect(orphaned).toEqual([]);
    });

    /**
     * A stale exemption is worse than no exemption: it silently widens the
     * parity gate for a namespace that has since been drafted, and nothing
     * would ever say so. So every entry in the pending register must still be
     * genuinely missing here — once T-11 lands the Kriolu, this test fails
     * until the register is emptied, which is precisely the reminder wanted.
     */
    it("has no stale entries in the pending-translation register", () => {
      const alreadyTranslated = PENDING_TRANSLATION_NAMESPACES.filter((ns) =>
        referencePaths
          .filter((p) => namespaceOf(p) === ns)
          .every((p) => catalog.has(p))
      );
      expect(alreadyTranslated).toEqual([]);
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

/**
 * The **other** half of the contract: data ids that double as catalog keys.
 *
 * `tools.ts` dropped its `messageKey` field on the grounds that, typed
 * `string`, it was never the type error it claimed to be — leaving `id` **is**
 * the catalog key as a convention with nothing behind it. Neither the compiler
 * nor the parity block above can catch it: `t()` is called through template
 * literals (`` t(`steps.${step.id}.title`) ``), and both catalogs staying
 * perfectly in sync with each other says nothing about whether either one
 * still matches the data. Rename `docsBand.articles.setupByok`, add a seventh
 * tool, or typo an `OrthographyPair.id`, and the page renders the literal
 * dotted path where a sentence belongs.
 *
 * Checked against the reference catalog only — `kea.json` is held to it by the
 * parity block, so one is enough.
 */
const runSlotKeys = (slots: readonly RunSlot[]) =>
  slots.flatMap((slot) => ("from" in slot ? [slot.from] : []));

/**
 * Mirrors what each component actually asks for, conditionals included — a
 * `coming-soon` tool is read for `comingSoon` and never `action`, so asserting
 * both would demand dead copy and asserting neither would miss the live key.
 */
const DERIVED_KEYS: string[] = [
  ...NAV_LINKS.map((l) => `nav.${l.messageKey}`),

  // VerbStrip
  ...VERB_IDS.flatMap((id) => [
    `verbs.${id}.eyebrow`,
    `verbs.${id}.verb`,
    `verbs.${id}.line`,
  ]),

  // FeaturedToolCard
  ...FEATURED_TOOLS.flatMap((tool) => [
    `tools.featured.${tool.id}.name`,
    `tools.featured.${tool.id}.description`,
    ...(tool.action ? [`tools.featured.${tool.id}.action`] : []),
    ...(tool.status === "coming-soon"
      ? [`tools.featured.${tool.id}.comingSoon`]
      : []),
    ...(tool.secondaryActionHref
      ? [`tools.featured.${tool.id}.secondaryAction`]
      : []),
    ...(tool.audiences ?? []).map((a) => `tools.audiences.${a}`),
  ]),

  // SupportingToolRow — the `code` action renders literal data, not a label.
  ...SUPPORTING_TOOLS.flatMap((tool) => [
    `tools.supporting.${tool.id}.name`,
    `tools.supporting.${tool.id}.description`,
    ...(tool.action.kind === "link"
      ? [`tools.supporting.${tool.id}.action`]
      : []),
  ]),

  // DocsBand — the article title is the leaf itself.
  ...DOCS_BAND_ARTICLES.map((a) => `docsBand.articles.${a.id}`),

  // HowItWorks
  ...HOW_IT_WORKS_STEPS.flatMap((step) => [
    `howItWorks.steps.${step.id}.title`,
    `howItWorks.steps.${step.id}.body`,
    ...(step.evidence.kind === "severity"
      ? step.evidence.rows.flatMap((row) =>
          runSlotKeys(row.runs).map((k) => `howItWorks.steps.${step.id}.${k}`)
        )
      : []),
  ]),

  // OrthographyCard
  ...ORTHOGRAPHY_PAIRS.flatMap((pair) =>
    runSlotKeys(pair.rule).map((k) => `orthography.rules.${pair.id}.${k}`)
  ),
];

describe("data ids resolve to catalog keys", () => {
  it("derives keys from every id-bearing module", () => {
    // Guards the guard: an import that silently became empty would make the
    // assertion below vacuously true.
    expect(DERIVED_KEYS.length).toBeGreaterThan(30);
  });

  it(`every derived key exists in ${defaultLocale}.json`, () => {
    const missing = DERIVED_KEYS.filter((path) => !reference.has(path));
    expect(missing).toEqual([]);
  });
});
