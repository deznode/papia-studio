# Wave C Context — 068-kriolu-ui-locale

**Branch:** `feat/068-kriolu-ui-locale`
**Waves completed:** A (T-01, T-02), B (T-03, T-04, T-12), C (T-05, T-06)
**Remaining:** D (T-07, T-08, T-09), E (T-10, T-11) — all `SELECTED`
**Task status:** 7 COMPLETED, 5 SELECTED

---

## What this wave delivers

`/kea` is now a **real Kriolu landing page**, not plumbing. Every marketing component reads
from the catalogs, and every internal link carries the active locale prefix.

The wave's own headline result: **the English `/` is byte-identical**, in rendered text _and_
in its full href list, before and after the rewire.

---

## Quality gates (fresh evidence)

| #   | Gate                | Result | Evidence                                                                                                                                         |
| --- | ------------------- | ------ | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1   | Task completion     | PASS   | tasks.md: T-06 `COMPLETED`, all 6 ACs ticked                                                                                                     |
| 2   | File evidence       | PASS   | `git diff --stat`: 26 files; matches T-06's `Files` (`marketing/*.tsx`, `marketing/docs/*.tsx`) plus the three content modules FR-004 designates |
| 3   | Tests green         | PASS   | `pnpm test:web` → **174 files, 1891 tests passed** (was 1888; +3 new Kriolu header tests)                                                        |
| 4   | No placeholders     | PASS   | grep `TODO\|FIXME\|XXX\|NotImplemented` over changed files → **0 matches**                                                                       |
| 5   | Acceptance criteria | PASS   | all 6, evidence below                                                                                                                            |
| 6   | Confessions         | PASS   | this file                                                                                                                                        |

Additional: `pnpm lint` → **0 errors, 18 warnings** (all pre-existing `react-hooks/*`; matches
Wave B's baseline exactly). `pnpm build:web` succeeds, 59/59 pages generated.
`npx tsc --noEmit` clean.

### Acceptance-criteria evidence

| Criterion                                                  | Evidence                                                                                                                                                                                                                           |
| ---------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Server components read the catalog, stay server components | `MarketingHeader.tsx:16`, `Footer.tsx:8`, `Hero.tsx:16`, `StudioGrid.tsx:22`, `HowItWorks.tsx:25` all call `useTranslations()`; `grep -rn "use client" MarketingHeader.tsx \| wc -l` → **0** (the task's own verification command) |
| `MobileNavMenu` uses `useTranslations()`                   | `MobileNavMenu.tsx:25`                                                                                                                                                                                                             |
| Internal links locale-aware                                | `grep -rn 'from "next/link"' src/components/marketing/` → **no matches**; 11 files import `Link` from `@/i18n/navigation`                                                                                                          |
| English `/` visually unchanged                             | `diff before-en.txt after-en.txt` → **identical** (rendered text + every href). Screenshots differ only in which orthography pane the 14s cycle had reached                                                                        |
| `/kea` renders Kriolu end to end                           | `/kea` → 200, full Kriolu render; all 16 internal hrefs prefixed `/kea`, both external hrefs unprefixed                                                                                                                            |
| No raw `--primary` introduced                              | `git diff -- src/components/marketing \| grep '^+' \| grep -- '--primary'` → **no matches**                                                                                                                                        |

### ALUPEC gate on the Kriolu catalog

`messages/kea.json`: **85 strings, 0 errors, 10 warnings** — all 10 are hard-`c` on proper
nouns (`ALUPEC`, `VS Code`, `CLI`, `Kabuverdianu`, `markdown`). Same profile as T-03; the 4
strings this wave added contribute **zero** findings.

Controls run to prove the linter was armed (the T-03 near-miss):
`{"control":"chuva coração"}` → 2 errors; `messages/en.json` → 4 errors, 52 warnings.

---

## Confessions — Wave C

### T-06: Rewire marketing components to the catalogs

- **Shortcuts**: None on the landing surface. But see the docs-chrome deviation below — I fixed
  the docs components' **link prefixes** without translating their **copy**, which is a
  deliberate partial job, not a complete one.

- **Assumptions**:
  1. That `useTranslations()` in a Server Component is equivalent to `getTranslations()` for
     this use. Verified structurally — `next-intl@4.13.6` exports `useTranslations` under the
     `react-server` condition (`dist/esm/production/index.react-server.js`) — and behaviourally,
     since `/` and `/kea` both server-render their catalogs with no client directive added. I
     did **not** audit whether any RSC streaming edge case differs between the two APIs.
  2. That `messages/en.json` is a faithful transcription of the old `content.ts`. The identical
     text diff proves this **for every string the landing page renders**; a key that exists in
     the catalog but no component reads would not be caught.

- **Uncertainties**:
  1. **The four Kriolu strings I wrote myself** — `a11y.skipToContent` ("Salta pa konteudu
     prinsipal"), `footer.privacy` ("Privasidadi"), `nav.openMenu` ("Abri menu"),
     `nav.closeMenu` ("Fitxa menu"). They pass the linter, but as T-03 already recorded, the
     linter proves orthography and never register. `Privasidadi` in particular is an adaptation
     I chose, not one I verified against usage. **These need the same native-speaker review as
     T-03's, and are not in `kriolu-review.md` yet.**
  2. Whether `/kea#tools` (rather than `/kea/#tools`) is what next-intl will keep emitting. It
     is correct today and I pinned it in a test, but I asserted the wrong form first and the
     test corrected me — so the shape is next-intl's choice, not a contract I control.

- **Deviations**: Three, all worth carrying into ADR-0033 or a follow-up.

  1. **`useTranslations()` instead of `getTranslations()`**, against T-06's AC wording. The AC's
     real invariant — "and remain server components" — holds either way. `getTranslations()` is
     async, which would have forced every one of these components to become `async`, and that
     breaks the four existing test files that render them synchronously. The literal AC text
     would have cost a test-suite rewrite to satisfy a distinction with no user-visible effect.
     **Flagging explicitly because it is a written AC I chose not to follow literally.**

  2. **The docs components were not in my first pass, and should have been.** T-06's `Files`
     metadata names `src/components/marketing/docs/*.tsx`, and I initially only rewired the
     landing surface. `ArticleCard`, `NewHereBox`, `NextArticleCard` and `DocsReader` were still
     on `next/link`, so **every link out of `/kea/docs` silently dropped the prefix and dumped
     the reader back into English** — the exact failure the locale-aware `Link` exists to
     prevent. Found by grepping for the AC rather than by trusting the diff. Now fixed and
     verified: all 16 internal hrefs under `/kea/docs` carry the prefix.

  3. **Docs _chrome_ copy is still English** (breadcrumbs, "NEW HERE", search labels, quadrant
     taglines). Not translated because T-02 scoped the catalog to the landing surface and T-03
     translated exactly that — adding docs-chrome keys would mean shipping un-reviewed Kriolu
     outside the reviewed set. This is a **known gap, not a covered one**: FR-007's notice (T-08)
     explains English _articles_, not English _chrome_.

     **Decided at the Wave C checkpoint (2026-08-11): leave it English, and record it in
     ADR-0033 as an explicit fallback policy rather than an accident.** This is now a required
     input to T-10 — the ADR's partial-translation section must state that the boundary falls
     between _landing chrome_ (translated) and _docs surface, chrome included_ (English), not
     between chrome and articles.

### Incidental fix: `vitest.config.ts`

`next-intl`'s client navigation imports `next/navigation` extensionlessly, and `next` ships **no
`exports` map**, so Node's strict ESM resolver rejects it once the package is externalised —
every test touching a locale-aware `Link` failed to even load. Fixed with
`test.server.deps.inline: ["next-intl"]`. Same failure class as the repo's existing
"ESM packages need NodeNext + `.js` extensions" note, from the other direction.

---

## ⚠️ Carried forward from Wave B — now resolvable

Wave B could not verify **T-04's** last criterion (Clerk post-sign-in returns to the
`/kea`-prefixed path) because every page 404'd. Pages serve now, so this is testable — but it
still **has not been exercised**, because it needs a real Clerk sign-in and local dev runs with
`isLocalMode()` bypassing auth. **Carry to T-11's manual pass.**

---

## Files

**Modified (this wave):** `content.ts`, `tools.ts`, `nav-links.ts`, 11 marketing components,
4 docs components, `primitives/CtaLink.tsx`, 6 test files, `vitest.config.ts`,
`messages/{en,kea}.json` (+4 keys each)
**Created:** `src/test/intl.tsx` (shared `NextIntlClientProvider` harness)
**Untouched:** all 16 route files, `src/proxy.ts`, `src/i18n/**`

---

## Next: Wave D

| Task | Title                                            | Effort |
| ---- | ------------------------------------------------ | ------ |
| T-07 | `LocaleSwitcher` component                       | M      |
| T-08 | Docs Kriolu-fallback notice                      | S      |
| T-09 | Locale-aware `<html lang>` and Open Graph locale | M      |

**T-09 carries the `force-dynamic` decision** that T-10's ADR needs as input. Note the build
still reports every route as `ƒ` (dynamic) — Wave B's finding stands unchanged.

---

## Resume

```
/core:develop @arkhe/specs/068-kriolu-ui-locale/
```
