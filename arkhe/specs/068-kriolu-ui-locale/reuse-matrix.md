# Kriolu (kea) UI Locale — Component Reuse Matrix

**Spec:** 068-kriolu-ui-locale
**Analysis Date:** 2026-08-10

---

## Summary

| Decision | Count | Components                                                                                                |
| -------- | ----- | --------------------------------------------------------------------------------------------------------- |
| REUSE    | 3     | `marketing/content.ts`, `marketing/tools.ts`, `marketing/nav-links.ts`                                    |
| ENHANCE  | 5     | `src/proxy.ts`, `src/app/layout.tsx`, `next.config.ts`, 2 × docs `generateStaticParams`                   |
| CREATE   | 5     | `src/i18n/` config, `messages/en.json`, `messages/kea.json`, `LocaleSwitcher`, `DocsLocaleFallbackNotice` |

**Headline:** there is **zero** existing i18n infrastructure to reuse — no `next-intl`, no
`react-i18next`, no locale key in `next.config.ts`. `src/services/translationService.ts`
is the _AI_ translation service (English→Kriolu document content) and is unrelated to UI
localization. The reuse story is therefore not about i18n machinery; it is about the fact
that the marketing copy was **already centralized into content modules**, which converts
the largest extraction job from archaeology into mechanical transcription.

---

## REUSE - Use Existing As-Is

### `src/components/marketing/content.ts`

**Location:** `packages/skrebe-web/src/components/marketing/content.ts` (235 lines)
**Current Purpose:** Holds every string the landing page renders, deliberately separated
from JSX. Its own header comment states the rationale: _"Changing a word here is a content
edit; changing a component is a layout edit. Keeping those separate is the point."_
**Why Reuse:** This is the exact seam a message catalog needs. The `en` catalog can be
derived from these exports without touching a single component's JSX. Note the module also
exports **layout constants** (`CONTAINER`, `GUTTER`, `MUTED_LINK` — Tailwind class strings);
those are **not** copy and must stay in the module, not migrate into the catalog.

### `src/components/marketing/tools.ts`

**Location:** `packages/skrebe-web/src/components/marketing/tools.ts` (136 lines)
**Current Purpose:** Tool card copy (names, descriptions, status labels) for the studio grid.
**Why Reuse:** Same seam. Extract strings, leave structure/routing data in place.

### `src/components/marketing/nav-links.ts`

**Location:** `packages/skrebe-web/src/components/marketing/nav-links.ts` (22 lines)
**Current Purpose:** Marketing header/footer nav labels + hrefs.
**Why Reuse:** Labels extract; `href` values must become locale-aware via next-intl's
`Link`, which is a component-level change, not a content change.

---

## ENHANCE - Extend Existing

### `src/proxy.ts` — ⚠️ highest-risk change in Wave 1

**Location:** `packages/skrebe-web/src/proxy.ts` (41 lines)
**Current Purpose:** Next 16 renamed `middleware.ts` → **`proxy.ts`**. This file already
runs a three-stage chain:

1. `skrebe.app` / `www.skrebe.app` → `papia.studio` path-preserving **301** (ADR-0010)
2. `isLocalMode()` → `NextResponse.next()`, bypassing auth entirely (ADR-0012 Principle 2)
3. everything else → `clerkMiddleware()`

**Enhancement Needed:** next-intl's `createMiddleware` must be **composed into this existing
chain**, not added as a new file.
**Why Enhance:** A second middleware entry point does not exist in Next — there is one
`proxy.ts`. Composition is the only option.

**Proposed Changes:**

- Insert locale negotiation **after** the domain redirect and **before** Clerk, so that
  `skrebe.app/kea/skrebe` still 301s once (to `papia.studio/kea/skrebe`) rather than
  redirecting twice or losing the prefix.
- Preserve the `isLocalMode()` bypass, but run locale negotiation **before** it — otherwise
  `/kea` would not resolve on a developer machine, making the whole feature untestable locally.
- Extend `config.matcher` so locale-prefixed paths match. The current negative lookahead
  excludes static assets; `/kea/...` is unaffected, but this must be verified rather than assumed.

**Correction to an earlier working assumption:** an initial scan concluded "no `middleware.ts`
exists, so next-intl's middleware lands unobstructed." That was wrong — the file is
`proxy.ts` under Next 16's rename. Middleware composition with Clerk **is** in scope, and it
is the most delicate task in this wave.

### `src/app/layout.tsx`

**Location:** `packages/skrebe-web/src/app/layout.tsx`
**Current Purpose:** Root layout — fonts (`next/font`, self-hosted), `ThemeProvider`,
`ClerkProvider`, and app-wide `metadata`.
**Enhancement Needed:** Three specific defects appear the moment `/kea` exists:

- `<html lang>` is static and must become locale-driven (accessibility: a screen reader will
  otherwise read Kriolu with English pronunciation rules).
- `metadata.openGraph.locale` is hardcoded `"en_US"` — a live bug on every `/kea` share card.
- `export const dynamic = "force-dynamic"` interacts with next-intl's static rendering;
  `setRequestLocale` is required in each locale segment if static rendering is to be retained.

**Why Enhance:** Root layout is the only place `<html>` is emitted.

### `next.config.ts`

**Location:** `packages/skrebe-web/next.config.ts`
**Current Purpose:** `output: "standalone"`, CSP header construction, Clerk image
`remotePatterns`, `outputFileTracingRoot` for the monorepo.
**Enhancement Needed:** Wrap the exported config in `createNextIntlPlugin()`.
**Why Enhance:** The plugin wrapper is additive; the CSP block (`source: "/(.*)"`) already
matches locale-prefixed paths, so **no CSP change is expected** — to be confirmed, not assumed.

### `src/app/(marketing)/docs/[quadrant]/page.tsx` and `[quadrant]/[slug]/page.tsx`

**Location:** both files export `generateStaticParams()` and `generateMetadata()`
**Current Purpose:** Pre-render the 10 MDX docs articles by quadrant/slug.
**Enhancement Needed:** With `[locale]` added above them, `generateStaticParams` must return
the **locale × quadrant × slug** product, or these routes silently stop pre-rendering.
**Why Enhance:** Existing param logic is correct; only the cartesian product changes.

---

## CREATE - Build New

### `src/i18n/` (routing + request config)

**Why New:** No equivalent exists.
**Proposed Design:** next-intl's standard split — `routing.ts` (`locales: ["en","kea"]`,
`defaultLocale: "en"`, `localePrefix: "as-needed"`), `request.ts` (per-request catalog load),
and `navigation.ts` (locale-aware `Link`/`redirect`/`usePathname` wrappers).

### `messages/en.json` and `messages/kea.json`

**Why New:** No catalogs exist.
**Similar Components Considered:**

- `marketing/content.ts` — is the _source_ for `en.json`, but stays in place for layout constants.
- `src/lib/settings/types.ts` (`STORAGE_KEYS`) — a k/v pattern, but for device settings, not copy.

**Proposed Design:** `en.json` transcribed from the three marketing content modules;
`kea.json` drafted as neutral-dialect ALUPEC and validated through `@papia/text-core`'s
linter. Both under `packages/skrebe-web/messages/`.

### `LocaleSwitcher`

**Why New:** No language control exists anywhere in the UI.
**Similar Components Considered:**

- The theme toggle in `Header.tsx` — closest precedent for a persisted device-level
  preference control, and worth matching visually. But theme persists to **`localStorage`**
  (`STORAGE_KEYS.theme` via `src/context/ThemeContext.tsx`), which middleware **cannot read**.
  So the mechanism cannot be copied, only the affordance.

**Proposed Design:** Client component that swaps the locale segment of the current pathname
via next-intl's `usePathname`/`Link`, and writes next-intl's `NEXT_LOCALE` cookie so the
choice survives navigation to an unprefixed URL.

**Correction to a stated premise:** the request assumed locale should persist "next to theme
in `db.userPreferences`". Neither half holds — theme is in `localStorage`, not
`db.userPreferences`, and locale must be in a **cookie** regardless, because `proxy.ts` runs
before any client storage is readable. Dexie and `localStorage` are both invisible to
middleware. The ADR must record this.

### `DocsLocaleFallbackNotice`

**Why New:** No fallback-notice pattern exists for partially-translated content.
**Similar Components Considered:**

- `src/components/marketing/docs/Callout.tsx` — an existing docs-surface notice primitive.
  Its own comment notes nothing under `content/docs/` uses it today. **Strong reuse
  candidate** — evaluate composing it in Phase 2 rather than building a new visual.

**Proposed Design:** Rendered on `/kea/docs/*` article pages only, stating the article is not
yet in Kriolu and English is being shown, with a link to the English URL.

---

## Integration Points

| Existing Component                       | Integration Type   | Notes                                                                                   |
| ---------------------------------------- | ------------------ | --------------------------------------------------------------------------------------- |
| `src/proxy.ts`                           | Extends (compose)  | Locale negotiation between domain-redirect and Clerk. Order is load-bearing.            |
| `clerkMiddleware()`                      | Called by          | Must still receive requests after locale rewriting; sign-in redirects must keep prefix. |
| `isLocalMode()` (ADR-0012)               | Called by          | Locale must resolve _before_ the auth bypass or `/kea` is untestable locally.           |
| `ThemeProvider` / `localStorage`         | Parallel precedent | Same "device preference" affordance class; different persistence mechanism (cookie).    |
| `@papia/text-core` ALUPEC linter         | Calls              | Validates `kea.json` copy. Dogfooding — the product checks its own UI text.             |
| `content/docs/*.mdx` (10 files, 7,650 w) | Untouched          | Out of scope. Reached under `/kea` with a fallback notice.                              |
| `src/lib/docs/links.ts` (`docEditUrl`)   | Untouched          | Points at GitHub English source; correct to leave English.                              |

---

## Compatibility Verification

| Check                  | Result                                                                         |
| ---------------------- | ------------------------------------------------------------------------------ |
| `next-intl` ↔ Next 16  | ✅ `next-intl@4.13.6` declares `next: ^12 \|\| ^13 \|\| ^14 \|\| ^15 \|\| ^16` |
| `next-intl` ↔ React 19 | ✅ peer allows `^19.0.0`; project is on `react@^19.2.8`                        |
| Project Next version   | `next@^16.2.12` — hence `proxy.ts`, not `middleware.ts`                        |
| Clerk version          | `@clerk/nextjs@^7.6.3`                                                         |
