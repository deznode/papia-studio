# Kriolu (kea) UI Locale Specification

**ID:** 068-kriolu-ui-locale
**Created:** 2026-08-10
**Status:** Complete (Wave 1)
**Completed:** 2026-08-11

---

## Overview

Give `skrebe-web` a second UI locale — Kriolu (ISO 639-3 `kea`) — reachable at `/kea/…`,
so the tools built for Cape Verdean Kriolu are finally _presented_ in it. Wave 1 of 4
delivers the routing/plumbing plus a fully Kriolu marketing surface, and is independently
shippable as a real Kriolu landing page.

**Why now:** the Skrebe launch announcement targets Kriolu-speaking diaspora groups on
Facebook and WhatsApp. Sending that audience to an English-only interface undercuts the
premise of the product.

---

## Requirements

### FR-001: next-intl installed and configured for `en` + `kea`

**Description:** Add `next-intl` and its routing configuration, with English as default and
Kriolu as the second locale, using `localePrefix: "as-needed"` so English URLs keep their
current shape.

**Acceptance Criteria:**

- [x] `next-intl@^4.13.6` added to `packages/skrebe-web/package.json` (peer-compatible with `next@^16.2.12` / `react@^19.2.8` — verified in Phase 0)
- [x] `src/i18n/routing.ts` declares `locales: ["en", "kea"]`, `defaultLocale: "en"`, `localePrefix: "as-needed"`
- [x] `src/i18n/request.ts` loads the per-request catalog and **throws on an unknown locale** rather than silently falling back
- [x] `src/i18n/navigation.ts` exports locale-aware `Link`, `redirect`, `usePathname`, `getPathname`
- [x] `next.config.ts` wraps the existing config in `createNextIntlPlugin()` with **no change** to `output: "standalone"`, `outputFileTracingRoot`, `images.remotePatterns`, or the CSP `headers()` block
- [x] `pnpm build:web` succeeds

### FR-002: Locale negotiation composed into `src/proxy.ts` without regressing its three existing behaviours

**Description:** Next 16 names the middleware file `proxy.ts`. It already chains a domain
redirect, a local-mode auth bypass, and Clerk. Locale negotiation must be inserted into that
chain at the one position that preserves all three.

**Acceptance Criteria:**

- [x] Ordering is: **(1)** `skrebe.app`/`www.skrebe.app` → `papia.studio` 301 → **(2)** locale negotiation → **(3)** `isLocalMode()` bypass → **(4)** `clerkMiddleware()`
- [x] `skrebe.app/kea/skrebe` performs exactly **one** 301, to `papia.studio/kea/skrebe`, preserving the locale prefix (ADR-0010 path-preserving contract holds)
- [x] `/kea/*` resolves when `isLocalMode()` is true — i.e. the feature is testable on a dev machine with auth bypassed
- [~] A Clerk-protected route under `/kea/*` still authenticates, and its post-sign-in redirect returns to the **`/kea`-prefixed** path, not the English one — **NOT VERIFIED:** ADR-0012 local mode bypasses Clerk, so this needs a deployed preview
- [x] `config.matcher` still excludes `_next` and the static-asset extension list; `/kea/*` matches
- [x] Unit tests cover the ordering: one per behaviour above

### FR-003: The 16 routes relocated under `src/app/[locale]/` with zero change to English URLs

**Description:** Move both route groups beneath a `[locale]` segment while preserving the
`(app)` / `(marketing)` grouping and every existing English path.

**Acceptance Criteria:**

- [x] 10 `(app)` routes and 6 `(marketing)` routes live under `src/app/[locale]/`, groups intact
- [x] `/`, `/skrebe`, `/editor/{id}`, `/dictionary`, `/dictionary/new`, `/glossary`, `/marketplace`, `/marketplace/onboarding`, `/papia`, `/settings`, `/privacy`, `/docs`, `/docs/{quadrant}`, `/docs/{quadrant}/{slug}` all still resolve **unprefixed** (no redirect, no 404)
- [x] `src/app/api/**` is **not** moved under `[locale]` — API routes stay locale-free
- [x] `generateStaticParams()` in `docs/[quadrant]/page.tsx` and `docs/[quadrant]/[slug]/page.tsx` returns the locale × quadrant × slug product; pre-rendering count is verified from build output, not assumed
- [x] `MarketingHeader` remains a **server** component (per the `nav-links.ts` contract) — no `usePathname()` introduced into it
- [x] Existing tests that reference moved route paths are updated; `pnpm test:web` passes

### FR-004: English catalog extracted from the three marketing content modules

**Description:** Derive `messages/en.json` from the already-centralized marketing copy,
without disturbing the non-copy exports those modules also own.

**Acceptance Criteria:**

- [x] `messages/en.json` carries the user-visible strings from `content.ts`, `tools.ts`, `nav-links.ts`
- [x] Layout constants `CONTAINER`, `GUTTER`, `MUTED_LINK` (Tailwind class strings) **remain** in `content.ts` and do **not** appear in any catalog
- [x] `href` values remain in the content modules; only `label` text moves
- [x] `tools.ts`'s discriminated union (the "sends you somewhere **or** says it isn't ready, never neither and never both" invariant behind the Papia ASR coming-soon card) still type-checks exhaustively after extraction
- [x] Rendered English output is **visually unchanged** — verified by screenshot comparison of `/` before and after, not by inspection
- [x] `HERO.headingLines` (`"Bu ta papia."` / `"Nu ta skrebe."`) stays a two-element array; the line break is deliberate, not a wrap

### FR-005: Kriolu catalog drafted for the marketing surface, neutral-dialect, linter-validated

**Description:** Author `messages/kea.json` as ALUPEC Kriolu for the marketing surface,
validated through the project's own linter — the product checking its own interface text.

**Acceptance Criteria:**

- [x] `messages/kea.json` has a value for every key in `messages/en.json` (no missing keys)
- [x] Copy passes `@papia/text-core`'s ALUPEC linter with **zero `error`-severity** findings
- [x] No forbidden characters (`ç`, `ã`, `õ`, `ñ`) and no Portuguese-orthography digraphs (`ch`, `j`, `li`, `ni` where `tx`, `dj`, `lh`, `nh` are correct)
- [x] **No `mas` and no `ma`** anywhere in the file (blocked on issue #189 — the wordlist and `ALUPEC_CALQUE_MAS` currently assert opposite meanings, and the rule message reaches LLM prompts)
- [x] No string relies on a wordlist entry with `confidence: 0` (755/3196 entries carry wrong-but-marked glosses)
- [x] Dialect-marked forms avoided; where island variants diverge, the string is rephrased rather than picking a side. Each such rephrasing is listed in the wave notes for native-speaker review
- [~] Drafted and surfaced for Joaquim's native-speaker review — `kriolu-review.md` is written and awaiting review; **this remains a merge gate**

### FR-006: Locale switcher

**Description:** A visible control for changing language, on both the marketing and app
surfaces, that also makes the choice sticky.

**Acceptance Criteria:**

- [x] Switching locale preserves the current path (`/dictionary` → `/kea/dictionary`, and back)
- [x] Writes next-intl's `NEXT_LOCALE` cookie so an unprefixed later visit honours the choice — **cookie, not `localStorage`, not Dexie**, because `proxy.ts` runs before either is readable
- [x] Reachable by keyboard, with a visible focus ring (the project ships a `focus-visible:ring-2 focus-visible:ring-ring` idiom in `MUTED_LINK`)
- [x] Uses design-system semantic tokens only — **no raw `--primary` node** (spec 065 left 4 such residues as `UX-020`; this must not add a fifth)
- [x] Labels each language in its **own** language ("English", "Kriolu"), not translated into the active locale
- [x] Present in the marketing header and the app header

### FR-007: Docs articles show a visible Kriolu-fallback notice

**Description:** The 10 MDX articles (7,650 words) stay English this wave. Under `/kea` they
must say so rather than appear to be an unfinished translation.

**Acceptance Criteria:**

- [x] On `/kea/docs/{quadrant}/{slug}`, a notice states the article is not yet in Kriolu and English is shown
- [x] The notice links to the English URL of the same article
- [x] The notice does **not** render on `/docs/...` (English)
- [x] `src/components/marketing/docs/Callout.tsx` is evaluated as the base before any new visual is built (its own comment notes nothing in `content/docs/` uses it today)
- [x] Notice text itself is in Kriolu and satisfies FR-005's constraints
- [x] `docEditUrl` still points at the English GitHub source (correct — that _is_ the source)

### FR-008: `<html lang>` and Open Graph locale become locale-aware

**Description:** Two root-layout defects become live bugs the moment `/kea` exists.

**Acceptance Criteria:**

- [x] `<html lang>` emits `kea` on Kriolu pages and `en` on English pages (a screen reader must not read Kriolu with English pronunciation rules)
- [x] `metadata.openGraph.locale` is `"en_US"` on English pages and the Kriolu equivalent on `/kea` pages — no longer hardcoded
- [x] The interaction between `export const dynamic = "force-dynamic"` (root layout) and next-intl's static rendering is resolved explicitly: either `setRequestLocale` is wired per locale segment, or the decision to stay dynamic is recorded in the ADR with its reason
- [x] Self-hosted `next/font` behaviour (Inter, JetBrains Mono) is unchanged — no runtime font request introduced

### FR-009: ADR recording the locale strategy

**Description:** The repo keeps one normative home per architectural decision (ADR-0032).
Locale strategy needs one.

**Acceptance Criteria:**

- [x] New ADR at `docs/adr/0033-*.md` following existing conventions, added to `docs/adr/README.md`
- [x] Records: `as-needed` prefix (and why — existing `papia.studio` links and the `skrebe.app` redirect must not break)
- [x] Records: **cookie** as the persistence mechanism, and explicitly why not `localStorage` (where theme lives) or `db.userPreferences` — middleware cannot read either
- [x] Records: the `proxy.ts` composition order and what each position protects
- [x] Records: the partial-translation fallback policy (chrome translated, long-form docs English + notice)
- [x] Records: the deferred waves, so the boundary is documented rather than implied

### FR-010: No regressions

**Description:** A routing change this broad must be proven not to have broken the app.

**Acceptance Criteria:**

- [x] `pnpm lint` clean
- [x] `pnpm test:web` passes; `pnpm -r test` (all 7 packages, per the CI gate closed in #177) passes
- [x] `pnpm build:web` succeeds and the build's route manifest is inspected for unexpected losses of pre-rendering
- [~] `/papia` sidecar status flow ✅ and `/editor/{id}` autosave ✅ exercised under both `/` and `/kea`; **Clerk sign-in NOT VERIFIED** — same local-mode limitation

---

## Visual Direction

**Route:** Skipped — implement against existing design-system precedents.

UI work is detected (`route`, `page`, `component`, `theme`), but this wave adds only two
small elements, and both have an established precedent to match rather than a design space
to explore:

| New element                 | Precedent to match                                                                                                                                                                     |
| --------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Locale switcher             | The theme toggle in `Header.tsx` — same class of device-level preference control. Match its affordance, **not** its persistence (theme uses `localStorage`; locale must use a cookie). |
| Docs Kriolu-fallback notice | `src/components/marketing/docs/Callout.tsx` — an existing, currently-unused docs notice primitive.                                                                                     |

Constraints inherited from `docs/skrebe/10-product/design-system.md`: semantic `oklch()`
tokens only, no raw `--primary` node (spec 065 `UX-020`), `focus-visible:ring-2
focus-visible:ring-ring` for keyboard focus, minimal chrome.

---

## Constraints

### Performance

- No added client-bundle weight on the marketing surface beyond next-intl's runtime; `MarketingHeader` must stay a server component, so catalog access there is server-side
- No new network request at runtime for fonts or catalogs (catalogs bundled/server-loaded, not fetched)
- Locale negotiation adds one middleware stage; it must not add a second redirect hop to any existing path

### Security

- `proxy.ts` must not allow locale negotiation to bypass `clerkMiddleware()` for protected routes — the auth boundary is unchanged, only the path shape
- CSP in `next.config.ts` is expected to need no change (`source: "/(.*)"` already matches prefixed paths) — to be **confirmed against built headers**, not assumed
- The `isLocalMode()` bypass must remain dev-only in behaviour

### Compatibility

- **Every existing English URL keeps working, unprefixed and un-redirected.** Links already circulating for `papia.studio` (and via the `skrebe.app` 301) are the reason for `localePrefix: "as-needed"`
- `src/app/api/**` stays outside `[locale]`
- No change to `.papia.json` bundle schema, Dexie schema version, or any glossary/preset schema — this feature touches presentation only
- The desktop shell (ADR-0027) loads the hosted app by URL; its target-URL resolution must still land on a working page

### Dependencies

- `next-intl@^4.13.6` (new)
- `@papia/text-core` ALUPEC linter — used to validate `kea.json`
- **Blocked-by (content only):** issue #189 (`mas`/`ma` contradiction) constrains vocabulary but does not block the wave
- Native-speaker review by Joaquim is a merge gate for FR-005 and FR-007 copy

---

## Deferred to later waves

Named here so the boundary is explicit rather than implied:

| Wave | Scope                                                                                                            |
| ---- | ---------------------------------------------------------------------------------------------------------------- |
| 2    | App chrome — `Header.tsx` (854 L), `MobileTabBar.tsx` (291 L), `NavLinks.tsx` (50 L), `AppHeader.tsx` (30 L)     |
| 3    | `src/components/Settings/` — 18 section components                                                               |
| 4    | Gates — missing-key test, ALUPEC lint over `kea.json` in CI, and locale-preference reconciliation                |
| —    | Out of scope indefinitely this cycle: translating the 10 docs articles (7,650 words), and panel/editor internals |
