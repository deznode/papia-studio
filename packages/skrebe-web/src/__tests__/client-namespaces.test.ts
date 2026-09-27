import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { routing } from "@/i18n/routing";
import { isPendingTranslation } from "@/i18n/pending-translation";
import {
  APP_CLIENT_NAMESPACES,
  APP_NAMESPACES,
  MARKETING_CLIENT_NAMESPACES,
  MARKETING_NAMESPACES,
  SHARED_NAMESPACES,
  pickNamespaces,
} from "@/i18n/client-namespaces";

/**
 * Spec 070 T-01 — the client catalog boundary.
 *
 * The provider moved out of `[locale]/layout.tsx` and into the two route-group
 * layouts, so each surface serializes only the namespaces it renders. Three
 * things about that arrangement fail silently, and each gets a test here.
 */

const MESSAGES_DIR = join(__dirname, "../../messages");

function loadCatalog(locale: string): Record<string, unknown> {
  return JSON.parse(readFileSync(join(MESSAGES_DIR, `${locale}.json`), "utf8"));
}

/** What `[locale]/layout.tsx` shipped on every route before T-01. */
const PRE_T01_NAMESPACES = ["localeSwitcher", "nav"] as const;

describe("client namespace sets", () => {
  it("gives every group the shared namespaces", () => {
    // `use-intl`'s IntlProvider REPLACES messages rather than merging with the
    // parent's (dist/esm/development/react.js:44), so a group set that omitted
    // the shared namespaces would drop them for that whole subtree. The first
    // casualty is LocaleSwitcher, which renders in AppHeader and Sidebar as
    // well as MarketingHeader — i.e. the app tree, whose own namespace list is
    // empty. Losing it there throws at render, on the header of every page.
    for (const shared of SHARED_NAMESPACES) {
      expect(APP_CLIENT_NAMESPACES).toContain(shared);
      expect(MARKETING_CLIENT_NAMESPACES).toContain(shared);
    }
  });

  it("keeps localeSwitcher available to the app tree specifically", () => {
    // Stated separately from the loop above because this is the concrete
    // regression, and a future edit to SHARED_NAMESPACES should not be able to
    // make the general test vacuous without failing this one.
    expect(APP_CLIENT_NAMESPACES).toContain("localeSwitcher");
  });

  it("does not ship marketing-only namespaces to the app tree", () => {
    const appOnly = MARKETING_NAMESPACES.filter(
      (ns) => !(SHARED_NAMESPACES as readonly string[]).includes(ns)
    );
    for (const ns of appOnly) {
      expect(APP_CLIENT_NAMESPACES).not.toContain(ns);
    }
  });

  it("does not ship app-only namespaces to the marketing tree", () => {
    // Empty in Wave 0 and meaningful from Wave 2a on, when APP_NAMESPACES
    // starts absorbing ~40KB of editor copy. This is the test that keeps the
    // marketing surface from paying for it.
    const appOnly = APP_NAMESPACES.filter(
      (ns) => !(SHARED_NAMESPACES as readonly string[]).includes(ns)
    );
    for (const ns of appOnly) {
      expect(MARKETING_CLIENT_NAMESPACES).not.toContain(ns);
    }
  });

  it("declares only namespaces the catalog actually defines", () => {
    // The type system already enforces this against en.json; this covers the
    // other locales, where a namespace could exist in the reference catalog
    // and be missing from a translation.
    //
    // Namespaces mid-flight between a wave's extraction and drafting halves are
    // exempt (`@/i18n/pending-translation`) — they exist in en.json and are
    // declared here on purpose, ahead of the Kriolu being authored. The
    // register is proven non-stale in `messages-parity.test.ts`.
    for (const locale of routing.locales) {
      const catalog = loadCatalog(locale);
      for (const ns of [
        ...MARKETING_CLIENT_NAMESPACES,
        ...APP_CLIENT_NAMESPACES,
      ]) {
        if (locale !== routing.defaultLocale && isPendingTranslation(ns)) {
          continue;
        }
        expect(Object.keys(catalog), `${locale}.json`).toContain(ns);
      }
    }
  });
});

describe("pickNamespaces", () => {
  it("returns only the requested namespaces", () => {
    const picked = pickNamespaces(loadCatalog("en"), APP_CLIENT_NAMESPACES);
    expect(Object.keys(picked).sort()).toEqual(
      [...APP_CLIENT_NAMESPACES].sort()
    );
  });

  it("adds exactly one namespace to the marketing payload, in list order", () => {
    // Through Wave 2b this asserted byte-identity with PRE_T01_NAMESPACES: the
    // provider refactor must not change a single byte of what the marketing
    // surface ships. Wave 2c supersedes that, deliberately and by exactly two
    // strings — the same way Wave 2a inverted the app-tree comparison below.
    //
    // `ThemeToggle` renders in `marketing/MarketingHeader.tsx` as well as the
    // app shell. Its label was a hardcoded English literal, so the marketing
    // tree never had to carry it; translating it means the marketing tree must
    // now ship `theme`, because IntlProvider replaces rather than merges. There
    // is no namespace placement that avoids this — the growth is inherent to
    // translating a component that renders in both trees, not a placement
    // mistake. What still must not drift is anything *else*, so this pins the
    // expected set exactly rather than relaxing to a subset check.
    const WAVE_2C_MARKETING = ["localeSwitcher", "theme", "nav"] as const;

    expect([...MARKETING_CLIENT_NAMESPACES]).toEqual([...WAVE_2C_MARKETING]);

    // Equivalent-but-reordered would satisfy a key-set comparison and still
    // alter the serialized payload, so this compares the bytes.
    for (const locale of routing.locales) {
      const catalog = loadCatalog(locale);
      const expected = JSON.stringify(
        pickNamespaces(catalog, WAVE_2C_MARKETING)
      );
      const actual = JSON.stringify(
        pickNamespaces(catalog, MARKETING_CLIENT_NAMESPACES)
      );
      expect(actual).toBe(expected);

      // Everything that shipped before T-01 still ships, unchanged.
      const pre = pickNamespaces(catalog, PRE_T01_NAMESPACES);
      const now = pickNamespaces(catalog, MARKETING_CLIENT_NAMESPACES);
      for (const ns of PRE_T01_NAMESPACES) {
        expect(JSON.stringify(now[ns])).toBe(JSON.stringify(pre[ns]));
      }
    }
  });

  it("ships strictly less to the app tree than the whole catalog", () => {
    // This used to compare the app payload against `PRE_T01_NAMESPACES`, and
    // passed only while `APP_NAMESPACES` was empty. Wave 2a inverts that
    // comparison on purpose — the app tree is *supposed* to grow past the old
    // two-namespace set as ~40KB of editor copy arrives — so as written it
    // asserted the opposite of the plan.
    //
    // The saving that is actually permanent is against the provider's default,
    // which is to serialize the entire catalog. That is the waste `force-dynamic`
    // (ADR-0033) makes per-request, and it is what `pickNamespaces` exists to
    // avoid. Marketing's own guarantee — byte-identical to pre-T-01 — is the
    // test directly above, and is unaffected by app growth.
    for (const locale of routing.locales) {
      const catalog = loadCatalog(locale);
      const wholeCatalog = JSON.stringify(catalog).length;
      const appTree = JSON.stringify(
        pickNamespaces(catalog, APP_CLIENT_NAMESPACES)
      ).length;
      expect(appTree).toBeLessThan(wholeCatalog);
    }
  });
});
