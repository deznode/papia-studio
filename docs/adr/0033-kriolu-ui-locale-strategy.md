# ADR-0033: Kriolu (`kea`) UI locale strategy

**Date:** 2026-08-11
**Status:** Accepted
**Deciders:** Joaquim Costa
**Supersedes:** ADR-0008 (English UI labels for MVP — which explicitly deferred this decision to "post-MVP when user feedback indicates localization priority")
**Related ADRs:** ADR-0010 (`skrebe.app` → `papia.studio` path-preserving redirect), ADR-0012 (local-mode auth bypass), ADR-0027 (desktop shell loads the hosted app by URL), ADR-0030 (MDX pipeline for user docs), ADR-0032 (one normative home per Kriolu claim)
**Spec:** `arkhe/specs/068-kriolu-ui-locale/`

## Context

Papia Studio builds tools _for_ Cape Verdean Kriolu while presenting itself _in_ English. ADR-0008
accepted that for the MVP and named the condition for revisiting it. That condition arrived with
the Skrebe launch plan: the announcement targets Kriolu-speaking diaspora groups on Facebook and
WhatsApp, and sending that audience to an English-only interface undercuts the premise of the
product.

The constraint that shapes everything below is **distribution**. Links to `papia.studio` are
already circulating, `skrebe.app` 301s onto them (ADR-0010), and the desktop shell resolves a
target URL to load (ADR-0027). Any locale scheme that changes existing English URLs breaks all
three at once.

## Decision

Route the entire app through a `[locale]` segment with next-intl's `localePrefix: "as-needed"`.

### 1. `as-needed` prefixing — English stays unprefixed

`locales: ["en", "kea"]`, `defaultLocale: "en"`. English serves at `/skrebe`, Kriolu at
`/kea/skrebe`.

This is the load-bearing choice. Because the default locale is never prefixed:

- every circulating `papia.studio` link keeps working, byte-for-byte
- ADR-0010's path-preserving 301 keeps holding — `skrebe.app/kea/x` performs exactly **one**
  redirect to `papia.studio/kea/x`, prefix intact
- ADR-0027's desktop target-URL resolution still lands on a working page
- the 8 E2E specs, which navigate by English path, needed **no edits** — they are the canary: if
  any had required one, `as-needed` would have been misconfigured

A Kriolu URL exists and is shareable, which is the point: a `/kea` link has to survive being
forwarded into a WhatsApp group.

### 2. The `proxy.ts` composition order

Next 16 names the middleware `proxy.ts`. It already chained three behaviours; locale negotiation
had to enter at the one position that preserves all of them:

```
1. host is skrebe.app / www.skrebe.app ?  → 301 to papia.studio, path preserved. STOP.
2. path starts with /api ?                → skip i18n entirely
3. locale negotiation (next-intl)         → /kea/... , else NEXT_LOCALE cookie, else Accept-Language, else en
4. isLocalMode() ?                        → next() carrying the i18n response headers
5. clerkMiddleware()                      → auth boundary, unchanged
```

Each position protects something specific:

- **1 before 3** so `skrebe.app/kea/x` redirects **once** and keeps its prefix. Reversed, a
  visitor pays two hops or loses the locale.
- **2 at all** because this project's matcher deliberately includes `/(api|trpc)(.*)` for Clerk,
  while next-intl's own recommended matcher _excludes_ `api`. Both cannot be expressed in one
  matcher, so the API exclusion lives inside the function.
- **3 before 4** so `/kea` resolves on a developer machine. ADR-0012's local mode returns early;
  negotiating after it would make the entire feature untestable locally.
- **5 last** so the auth boundary is unchanged. Locale changes the path shape, never who may see
  a page.

Implementation note: locale negotiation runs _inside_ Clerk's handler rather than as a standalone
stage. A separate call would compute a response Clerk then discards, silently dropping the locale
rewrite. The observable ordering is exactly as above.

### 3. Cookie persistence — not `localStorage`, not Dexie

The **URL is the source of truth**; next-intl's `NEXT_LOCALE` cookie is the memory.

This is not a style preference. `proxy.ts` runs before any client code, so it can read neither
`localStorage` (where the theme preference lives) nor `db.userPreferences` (Dexie). A preference
the middleware cannot read cannot affect an unprefixed request, which is exactly the case that
needs it: a reader who chose Kriolu, then later opens a bare `papia.studio` link.

The switcher therefore writes the cookie **and** navigates. `LocaleSwitcher` deliberately copies
`ThemeToggle`'s _affordance_ and not its _persistence_ — the two controls sit side by side and
behave differently underneath, which is worth knowing before editing either.

### 4. Partial translation — what is translated, and what is not

Wave 1 translates the **marketing surface**. The boundary is not "chrome vs. articles"; it is:

| Surface                                                      | State                    | Rationale                                                     |
| ------------------------------------------------------------ | ------------------------ | ------------------------------------------------------------- |
| Landing page, marketing header/footer, locale switcher       | **Kriolu**               | The announcement's landing surface                            |
| App chrome (sidebar, headers, tab bar, settings)             | English                  | Spec Waves 2–3                                                |
| Docs **articles** (10 MDX, ~7,650 words)                     | English + visible notice | Volume; a translation is a project, not a wave                |
| Docs **chrome** (breadcrumbs, ToC, search, "Edit this page") | English                  | Translating it means shipping Kriolu outside the reviewed set |

The docs notice (`DocsLocaleNotice`) renders only under a non-default locale and links to the
English article, so an English page under `/kea` reads as a **documented boundary** rather than an
abandoned translation. Its link is a plain `<a>` to the unprefixed path — next-intl's `Link` with
`locale="en"` emits `/en/docs/...`, which under `as-needed` is a 307 _to_ the English URL rather
than the English URL itself.

**Locale-aware navigation is not partial.** Every internal link in the app now goes through
`@/i18n/navigation`, including app chrome whose _copy_ is still English. Translating a component
and preserving a reader's locale through it are separate concerns, and only the first is deferred:
a Kriolu reader must never be silently returned to English by clicking a link.

### 5. Rendering stays dynamic

`export const dynamic = "force-dynamic"` in the root layout stays.

It predates this work: the Clerk migration added it so `ClerkProvider` is always rendered (a
conditional one crashed `useUser()`), noting that the app pages read client-side IndexedDB and so
gain nothing from prerendering. Nothing in this spec changes that reasoning, and next-intl's
static rendering is not worth reopening a resolved auth bug for.

Consequence, recorded so it is not rediscovered as a defect: `generateStaticParams` in the locale
layout and both docs routes is **correct but inert**. It begins to matter the day that flag goes.

`<html lang>` is set in the **root** layout via `getLocale()`, because Next requires the root
layout to own `<html>` and this file sits above the `[locale]` segment. A client component
(`HtmlLangSync`) re-syncs it on client-side locale changes, which the root layout cannot observe —
without it, switching to Kriolu leaves the document announcing `lang="en"` to a screen reader,
which is the failure the attribute exists to prevent.

## Alternatives considered

**Marketing-only `[locale]` segment.** Rejected: the saving was illusory. It defers the same
10-route move to a later wave while adding a temporary path allowlist to `proxy.ts` — the one file
where a mistake breaks either authentication or the ADR-0010 redirect — and it makes `/kea/skrebe`
a 404, so the Kriolu landing page's primary CTA drops the visitor into English.

**Cookie-only locale, `localePrefix: "never"`.** Rejected, and this is the important one: it has
the smallest diff of all three options, but **no `/kea` URL exists**. A Kriolu link cannot be
forwarded into a WhatsApp or Facebook group — which is the distribution channel this entire wave
exists to serve. The smallest diff defeats the purpose.

**Translating everything in one wave.** Rejected on review capacity, not effort. The linter
validates orthography and never register; every Kriolu string needs native-speaker review, and a
wave that ships 400 unreviewed strings converts a merge gate into a rubber stamp.

## Consequences

### Positive

- English URLs are provably unchanged: the rendered landing page is **byte-identical**, text and
  every href, before and after the extraction
- A shareable Kriolu URL exists, which is what the launch channel needs
- Waves 2–4 are pure string extraction — the routing risk was taken once, deliberately
- `<html lang>` and `og:locale` are correct per locale, so screen readers and crawlers agree with
  the content

### Negative

- Two catalogs must stay in step; enforced by a key-parity test, not by discipline
- Mixed-language surfaces exist until Waves 2–3 land: Kriolu marketing, English app chrome
- Every locale-aware component now needs an intl provider in tests, and a navigating component
  needs a router — a shared `renderIntl` harness and one global mock absorb this
- `next-intl` must be inlined in vitest: it imports `next/navigation` extensionlessly and `next`
  ships no `exports` map, so Node's strict ESM resolver rejects it when externalised

### Neutral

- ISO 639-3 `kea` is used throughout, matching the ALUPEC tooling, so no identifier translation is
  needed anywhere
- `og:locale` for Kriolu is emitted as `kea_CV` — a plausible BCP-47/OG form that has **not** been
  verified against what specific crawlers accept

## Deferred waves

Named so the boundary is documented rather than implied:

| Wave | Scope                                                                                  |
| ---- | -------------------------------------------------------------------------------------- |
| 2    | App chrome copy — `Header.tsx`, `MobileTabBar.tsx`, `NavLinks.tsx`, `AppHeader.tsx`    |
| 3    | `src/components/Settings/` — 18 section components                                     |
| 4    | Gates — ALUPEC lint of `kea.json` in CI, locale-preference reconciliation              |
| —    | Out of scope this cycle: the 10 docs articles, docs chrome, and panel/editor internals |

## References

- Spec: `arkhe/specs/068-kriolu-ui-locale/spec.md`
- Wave notes incl. confessions: `arkhe/specs/068-kriolu-ui-locale/wave-{B,C,D}-context.md`
- Kriolu copy for review: `arkhe/specs/068-kriolu-ui-locale/kriolu-review.md`
- next-intl middleware composition: https://next-intl.dev/docs/routing/middleware
