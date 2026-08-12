# Wave D Context — 068-kriolu-ui-locale

**Branch:** `feat/068-kriolu-ui-locale`
**Waves completed:** A, B, C, D (T-07, T-08, T-09)
**Remaining:** E (T-10 ADR-0033, T-11 regression gates)
**Task status:** 10 COMPLETED, 2 SELECTED

---

## What this wave delivers

Kriolu is now **reachable and leaveable**: a switcher in both chromes, a notice explaining the
English docs, and a document that finally tells assistive tech which language it is in.

---

## Quality gates (fresh evidence)

| #   | Gate                | Result | Evidence                                                           |
| --- | ------------------- | ------ | ------------------------------------------------------------------ |
| 1   | Task completion     | PASS   | tasks.md: T-07/T-08/T-09 `COMPLETED`, all ACs ticked               |
| 2   | File evidence       | PASS   | matches each task's `Files`, plus two additions justified below    |
| 3   | Tests green         | PASS   | `pnpm test:web` → **176 files, 1905 tests passed** (+14 this wave) |
| 4   | No placeholders     | PASS   | grep over changed files → **0 matches**                            |
| 5   | Acceptance criteria | PASS   | see below                                                          |
| 6   | Confessions         | PASS   | this file                                                          |

`pnpm lint` → **0 errors, 18 warnings** (unchanged baseline). `pnpm build:web` succeeds, 59/59.
`npx tsc --noEmit` clean. `messages/kea.json` → **0 errors, 10 warnings** (unchanged).

### Acceptance-criteria evidence — verified in a real browser, not only in tests

| Criterion                             | Evidence                                                                                                       |
| ------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| Switching preserves the path          | Clean profile → `/dictionary`, chose Kriolu → **`/kea/dictionary`**; chose English → back to **`/dictionary`** |
| Writes `NEXT_LOCALE`                  | After switching: `NEXT_LOCALE=kea`; after switching back: `NEXT_LOCALE=en`                                     |
| Languages in their own language       | Menu reads "English" / "Kriolu" under **both** locales (identical catalog values)                              |
| Keyboard + focus ring                 | `focus-visible:ring-2 focus-visible:ring-ring` asserted; Escape closes and restores focus                      |
| Accessible name = tooltip             | `aria-label` and `title` are one string (`Language` / `Lingua`)                                                |
| No raw `--primary`                    | `git diff \| grep '^+' \| grep -- '--primary'` → none                                                          |
| Mounted beside `ThemeToggle`          | `MarketingHeader.tsx:57`, `Sidebar.tsx:282`, **and `AppHeader.tsx`** (see deviation 1)                         |
| Notice on `/kea/docs/...` only        | Present under `/kea`; `grep` on `/docs/...` → absent                                                           |
| Notice composes `Callout type="note"` | `border-l-border-muted`, asserted in test                                                                      |
| Notice links to the English article   | `href="/docs/tutorial/try-skrebe-in-60-seconds"`, **0 redirects**, `status=200`                                |
| `docEditUrl` still English source     | `.../content/docs/tutorial/try-skrebe-in-60-seconds.mdx`                                                       |
| `<html lang>` per locale              | `curl /kea` → `lang="kea"`; `curl /` → `lang="en"` (the task's own command)                                    |
| `openGraph.locale` per locale         | `/` → `en_US`; `/kea` → `kea_CV`                                                                               |
| `force-dynamic` resolved explicitly   | Decision: **stays**. Reason found in git history, recorded below and required by T-10                          |
| Fonts unchanged                       | `next/font` block untouched; no runtime font request introduced                                                |

---

## Two defects found by verification that tests had passed

Both were caught by driving a browser, **after** a green suite. Worth remembering: the unit
tests for each were green while the feature was broken in the product.

### 1. The docs notice linked to a redirect, not to the article

next-intl's `Link` with `locale="en"` emits **`/en/docs/...`**. Under
`localePrefix: "as-needed"` that is not the English URL — it is a **307** to it. So the one
link whose entire job is "take me to the English article" would have cost the reader a
redirect hop, violating both FR-007's criterion and the spec's own performance constraint
("must not add a second redirect hop to any existing path").

Fixed by using a plain `<a href="/docs/...">` — the canonical English path is the bare one, by
construction of `as-needed`. `DocsLocaleNotice.test.tsx` now pins this, asserting the href
does **not** contain `/en/`.

### 2. `<html lang>` went stale on every client-side locale switch

T-09's server-side fix was correct and verifiable by `curl`. But the root layout sits _above_
the `[locale]` segment, so a **client** navigation — which is exactly what `LocaleSwitcher`
does — never re-renders it. Measured: after switching to Kriolu, the URL was `/kea/dictionary`
and the content was Kriolu, while `document.documentElement.lang` was still **`"en"`**.

That is precisely the failure T-09 exists to prevent ("a screen reader must not read Kriolu
with English pronunciation rules"), reached by the _most likely_ path to Kriolu. A `curl`-only
verification would have shipped it.

Fixed with `HtmlLangSync`, a client component in `[locale]/layout.tsx` that syncs `lang` on
locale change. Chosen over patching the switcher because it also covers browser back/forward
across locales. Re-verified in-browser: `en → kea → en` now updates `lang` both ways.

---

## Confessions — Wave D

### T-07: LocaleSwitcher

- **Shortcuts**: None.
- **Assumptions**: That a menu is the right shape. `ThemeToggle` is a two-state toggle and the
  task said "mirroring `ThemeToggle`'s shape", so a toggle was defensible — I chose a menu
  because a toggle would have to label itself with the language you are _not_ reading, and
  because the catalog's three keys (`label`, `en`, `kea`) describe a list, not a flip.
- **Uncertainties**: The switcher is **not** keyboard-navigable _within_ the menu — arrow keys
  do not move between the two options; Tab does. That is standard for this codebase's other
  disclosure (`MobileNavMenu`) but falls short of the APG menu pattern the `role="menu"` I used
  implies. **The role may be writing a cheque the keyboard handling does not cash.**
- **Deviations**:
  1. **Mounted in `AppHeader.tsx` as well** as the two places the task named. `Sidebar.tsx`
     turned out to be the **editor's** sidebar only — so with the task's literal mount list, a
     Kriolu reader on `/dictionary`, `/glossary`, `/papia`, `/settings` or `/marketplace` would
     have had no way to switch back. FR-006 asks for "the app header", and `AppHeader` is it for
     8 of the 10 app routes. Mounting a control is not translating the component, so this does
     not touch Wave 2's deferred scope.

### T-08: Docs Kriolu-fallback notice

- **Shortcuts**: None.
- **Assumptions**: That placing it _above_ the article is right — a reader should know what
  they are looking at before reading 800 words of it.
- **Uncertainties**: Its Kriolu is T-03's, already drafted and linted, but like all of it,
  unreviewed for register.
- **Deviations**: The link is a plain `<a>`, not next-intl's `Link` — see defect 1 above.

### T-09: `<html lang>` and Open Graph locale

- **Shortcuts**: None.
- **Assumptions**: `OG_LOCALE.kea = "kea_CV"` is still the unverified value T-01 confessed. It
  now actually ships to crawlers, so the assumption has teeth it did not have in Wave A.
- **Uncertainties**: `resolveLocale()` falls back to the default locale rather than throwing,
  because the root layout also wraps `not-found` and error pages that render outside a locale
  segment. A wrong `lang` there is cosmetic; a crash is not. But it does mean a genuinely
  broken locale would degrade silently _here_, even though `request.ts` throws loudly.
- **Deviations**:
  1. **Root `metadata` became `generateMetadata`** — required, since the OG locale is
     per-request. No content changed.
  2. **`(marketing)/page.tsx` needed the same fix**, which the task did not mention. Page-level
     metadata _overrides_ the root's, so fixing only the root would have left the landing page —
     the single most-shared URL — still claiming `en_US` under `/kea`.
  3. **Added `HtmlLangSync`**, a file no task named — see defect 2.

### Incidental: global app-router mock in `src/test/setup-dom.ts`

Mounting a navigating component into the header and sidebar broke **22 tests** in suites that
never mention navigation (`Sidebar.test.tsx`, `MarketingHeader.test.tsx`) with
`invariant expected app router to be mounted`. Mocked once in the shared DOM setup rather than
stubbed in each suite. Tests that assert _on_ navigation still mock `@/i18n/navigation` locally
so they own their spy.

---

## ⚠️ Known gaps carried into Wave E

1. **App chrome still drops the `/kea` prefix.** The sidebar's nav links (`/glossary`, `/docs`,
   …) use `next/link`, so a Kriolu reader navigating inside the app silently returns to English.
   This is **spec Wave 2's** declared scope (`Header.tsx`, `NavLinks.tsx`, `MobileTabBar.tsx`,
   `AppHeader.tsx`), so it is _deferred, not missed_ — but it is now user-reachable, because the
   switcher shipped. **T-10 should name it; T-11 should not claim the app works under `/kea`.**
2. **Docs chrome stays English** — decided at the Wave C checkpoint; required content for T-10.
3. **T-04's Clerk post-sign-in redirect is still unexercised** (needs a real sign-in; local dev
   bypasses auth). Carry to T-11's manual pass.
4. **The four Kriolu strings written in Wave C** are still not in `kriolu-review.md`.

---

## Files

**Created:** `src/components/LocaleSwitcher.tsx`, `src/components/HtmlLangSync.tsx`,
`src/components/marketing/docs/DocsLocaleNotice.tsx`, plus tests for the first and third
**Modified:** `MarketingHeader.tsx`, `Sidebar.tsx`, `AppHeader.tsx`, `app/layout.tsx`,
`[locale]/layout.tsx`, `(marketing)/page.tsx`, `docs/[quadrant]/[slug]/page.tsx`,
`src/test/setup-dom.ts`, `Sidebar.test.tsx`

---

## Next: Wave E

| Task | Title                      | Effort |
| ---- | -------------------------- | ------ |
| T-10 | ADR-0033 — locale strategy | S      |
| T-11 | Regression gates           | M      |

T-10 now has all its required inputs: the `force-dynamic` reason (below), the partial-translation
boundary (chrome vs docs), and the deferred app-chrome gap.

**`force-dynamic` decision, for the ADR:** it stays. It was added by the Clerk migration so
`ClerkProvider` is always rendered — a conditional one crashed `useUser()` — and the commit
notes the app pages read client-side IndexedDB and so gain nothing from prerendering. That
reasoning is unchanged by this spec. Consequence: `generateStaticParams` in the locale and docs
routes is **inert but correct**, and starts mattering the day the flag goes.

---

## Resume

```
/core:develop @arkhe/specs/068-kriolu-ui-locale/
```
