# Kriolu (kea) UI Locale Implementation Plan

**Spec:** 068-kriolu-ui-locale
**Created:** 2026-08-10
**Architecture:** Option A — Full `[locale]` segment

---

## Overview

Introduce a second UI locale by routing the **entire** app through a `[locale]` dynamic
segment with next-intl's `localePrefix: "as-needed"`, then translating only the marketing
surface in this wave.

Option A was chosen over a marketing-only segment because the route move measured almost
free: exactly **one** relative import exists across all 16 route files
(`(app)/skrebe/page.tsx:2` → `./SkrebeApp`, which relocates alongside its target, so nothing
actually breaks), every other import is `@/`-aliased, and `as-needed` leaves all English URLs
byte-identical so the 8 E2E specs need no edits. The marketing-only alternative would have
saved little while adding a temporary path allowlist to `proxy.ts` — the one file where a
mistake breaks either authentication or the `skrebe.app` → `papia.studio` redirect.

The governing idea: **do the routing once, now; make Waves 2–4 pure content work.**

---

## Technical Architecture

### Component Structure

```
packages/skrebe-web/
├── next.config.ts                  ENHANCE  wrap in createNextIntlPlugin()
├── messages/
│   ├── en.json                     CREATE   transcribed from marketing content modules
│   └── kea.json                    CREATE   neutral-dialect ALUPEC, linter-validated
├── src/
│   ├── proxy.ts                    ENHANCE  compose i18n into the existing 3-stage chain
│   ├── i18n/
│   │   ├── routing.ts              CREATE   locales, defaultLocale, localePrefix
│   │   ├── request.ts              CREATE   per-request catalog load
│   │   └── navigation.ts           CREATE   locale-aware Link / redirect / usePathname
│   ├── app/
│   │   ├── layout.tsx              ENHANCE  <html lang>, openGraph.locale, dynamic vs static
│   │   ├── api/**                  UNCHANGED — stays outside [locale]
│   │   └── [locale]/               CREATE   new segment
│   │       ├── layout.tsx          CREATE   NextIntlClientProvider + setRequestLocale
│   │       ├── (app)/              MOVE     10 routes, group preserved
│   │       └── (marketing)/        MOVE     6 routes, group preserved
│   └── components/
│       ├── LocaleSwitcher.tsx      CREATE   "use client", mirrors ThemeToggle
│       ├── Sidebar.tsx             ENHANCE  mount switcher beside ThemeToggle (line ~280)
│       └── marketing/
│           ├── MarketingHeader.tsx ENHANCE  mount switcher beside ThemeToggle (line ~46)
│           ├── content.ts          ENHANCE  copy → catalog; layout constants STAY
│           ├── tools.ts            ENHANCE  labels → catalog; union structure STAYS
│           ├── nav-links.ts        ENHANCE  labels → catalog; hrefs STAY
│           └── docs/
│               └── DocsLocaleNotice.tsx  CREATE  composes <Callout type="note">
└── docs/adr/0033-*.md              CREATE   locale strategy record
```

### Data Flow

**Request path — the ordering is the design:**

```
incoming request
   │
   ├─1─ host is skrebe.app / www.skrebe.app ?
   │      └─ YES → 301 to papia.studio, path preserved (incl. any /kea prefix). STOP.
   │
   ├─2─ path starts with /api ?
   │      └─ YES → skip i18n entirely, fall through to stage 4.
   │
   ├─3─ locale negotiation (next-intl createMiddleware)
   │      • /kea/... → locale = kea
   │      • unprefixed → NEXT_LOCALE cookie, else Accept-Language, else "en"
   │      • as-needed: default locale is never given a prefix
   │
   ├─4─ isLocalMode() ?            (ADR-0012: dev machines bypass auth)
   │      └─ YES → NextResponse.next() carrying the i18n response headers
   │
   └─5─ clerkMiddleware()          (auth boundary unchanged)
```

Stage 1 precedes stage 3 so `skrebe.app/kea/x` performs exactly **one** redirect and keeps
its prefix. Stage 3 precedes stage 4 so `/kea` resolves on a developer machine — otherwise
the feature is untestable locally, since local mode returns early. Stage 2 exists because
the project's matcher deliberately includes `/(api|trpc)(.*)` for Clerk, while next-intl must
never touch API routes; next-intl's own recommended matcher excludes `api`, so the exclusion
has to move inside the function.

**Render path:** `[locale]/layout.tsx` calls `setRequestLocale(locale)` and wraps children in
`NextIntlClientProvider`. Server components (`MarketingHeader`, `Footer`, docs pages) read
copy via `getTranslations()`; client components (`LocaleSwitcher`, `MobileNavMenu`) via
`useTranslations()`. `MarketingHeader` therefore stays a server component, honouring the
contract stated in `nav-links.ts`.

**Locale persistence:** URL is the source of truth; `NEXT_LOCALE` cookie is the memory.
Neither `localStorage` (where theme lives) nor `db.userPreferences` can serve, because
`proxy.ts` runs before either is readable.

### Key Files

| File                                        | Purpose                                                                     |
| ------------------------------------------- | --------------------------------------------------------------------------- |
| `src/proxy.ts`                              | The 5-stage chain above. Highest-risk file in the wave.                     |
| `src/i18n/routing.ts`                       | `locales: ["en","kea"]`, `defaultLocale: "en"`, `localePrefix: "as-needed"` |
| `src/i18n/navigation.ts`                    | Locale-aware `Link` — what keeps `MarketingHeader` server-side              |
| `src/app/[locale]/layout.tsx`               | `setRequestLocale` + `NextIntlClientProvider`                               |
| `src/app/layout.tsx`                        | `<html lang>`, `openGraph.locale`; `force-dynamic` decision                 |
| `messages/en.json` / `kea.json`             | The catalogs                                                                |
| `src/components/marketing/content.ts`       | Copy leaves; `CONTAINER` / `GUTTER` / `MUTED_LINK` stay                     |
| `src/components/LocaleSwitcher.tsx`         | Mirrors `ThemeToggle.tsx` shape exactly                                     |
| `src/components/marketing/docs/Callout.tsx` | Base for the fallback notice (`type="note"` → no `--primary` token)         |

---

## Implementation Phases

### Phase 1: Foundation

- Install `next-intl@^4.13.6`; create `src/i18n/{routing,request,navigation}.ts`
- Wrap `next.config.ts` in `createNextIntlPlugin()`
- Compose i18n into `src/proxy.ts` with the 5-stage ordering; unit-test each stage

### Phase 2: Core Functionality

- Draft `messages/kea.json` for the marketing surface **first**, lint it, surface for review
- Move 16 routes under `src/app/[locale]/`; add `[locale]/layout.tsx`
- Extract `messages/en.json` from the three content modules; rewire components
- Fix `generateStaticParams` in both docs routes to the locale × quadrant × slug product

### Phase 3: Polish

- `LocaleSwitcher` in `MarketingHeader` and `Sidebar`
- `DocsLocaleNotice` on `/kea/docs/*` article pages
- `<html lang>` + locale-aware `openGraph.locale`
- ADR-0033; regression gates (`pnpm lint`, `pnpm -r test`, `pnpm build:web`, screenshot diff of `/`)

---

## Dependencies & Risks

### Dependencies

- `next-intl@^4.13.6` — peer-verified against `next@^16.2.12` / `react@^19.2.8`
- `@papia/text-core` ALUPEC linter — validates `kea.json`
- Native-speaker review (Joaquim) — merge gate on all Kriolu copy
- Issue #189 constrains vocabulary (no `mas`/`ma`); does not block the wave

### Risks

| Risk                                                                          | Mitigation                                                                                           |
| ----------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| `proxy.ts` composition breaks auth or the `skrebe.app` 301                    | Unit test per stage; explicit test that `skrebe.app/kea/x` redirects exactly once with prefix intact |
| i18n middleware runs on `/api/*` and mangles API routes                       | Explicit `/api` short-circuit at stage 2 — matcher can't do it, since Clerk needs the same matcher   |
| `/kea` unreachable in local dev (local mode returns early)                    | Locale negotiation ordered **before** `isLocalMode()`; asserted by test                              |
| Docs routes silently stop pre-rendering after `[locale]` is added             | Verify pre-rendered route count from build output, not by inspection                                 |
| English landing copy drifts during extraction of 393 lines of content modules | Screenshot comparison of `/` before/after — an AC, not a habit                                       |
| `force-dynamic` in root layout defeats next-intl static rendering             | Resolve explicitly: wire `setRequestLocale`, or record the decision to stay dynamic in the ADR       |
| Kriolu copy is orthographically valid but reads wrong in register             | Linter is necessary, not sufficient; native-speaker review is a hard merge gate                      |
| Locale switcher introduces a 5th raw `--primary` node                         | Compose `Callout type="note"` / semantic tokens only; spec 065 left 4 as `UX-020`                    |

---

## Decision Rationale

**Selected Approach:** Option A — full `[locale]` segment

**Alternatives Considered:**

1. **Option B — marketing-only `[locale]`.** Not chosen: its saving was illusory. It defers
   the same 10-route move to Wave 2 while adding a temporary path allowlist to `proxy.ts`,
   and it makes `/kea/skrebe` a 404 so the Kriolu landing page's primary CTA drops the
   visitor into English.
2. **Option C — cookie-only locale, `localePrefix: "never"`.** Not chosen: smallest diff of
   all, but no `/kea` URL exists, so a Kriolu link cannot be forwarded into a WhatsApp or
   Facebook group — which is the distribution channel this whole wave exists to serve.

**Key Factors:**

- Measured, not assumed, blast radius: ~0 broken imports, 2 test moves, 0 E2E edits
- `as-needed` is what makes every circulating `papia.studio` link survive untouched
- Concentrating all routing risk in one wave leaves Waves 2–4 as pure string extraction
- `proxy.ts` should be touched once, deliberately, rather than twice with scaffolding between

---

## Design Assets

**Source:** None — design workflow skipped
**Exports / Reference:** N/A
**Notes:** Both new elements match existing precedents rather than exploring a design space:
`LocaleSwitcher` mirrors `ThemeToggle.tsx` (client component mounted into server
`MarketingHeader:46` and `Sidebar:280`); the docs notice composes `Callout type="note"`,
whose `border-l-border-muted` treatment touches no `--primary` token.
**Status:** Skipped

---

## Research References

**Topic:** N/A — domain-research gate skipped (session rules bar deep-research unless requested)
**Cache:** N/A
**Key Findings:** A narrow doc verification was done instead, against next-intl's official
middleware-composition page:

- next-intl's documented composition pattern wraps `createMiddleware` inside a
  user-defined default export — and their own example function is named `proxy`, matching
  Next 16's `middleware.ts` → `proxy.ts` rename
- Their recommended matcher **excludes** `api`; this project's matcher deliberately
  **includes** `/(api|trpc)(.*)` for Clerk, so the API exclusion must live inside the function
- `next-intl@4.13.6` peer-declares `next: ^12 || ^13 || ^14 || ^15 || ^16` and `react: ^19.0.0`

**Source:** Targeted WebFetch of next-intl documentation (deep-research skipped)
