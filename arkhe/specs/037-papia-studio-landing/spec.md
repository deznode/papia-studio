# Papia Studio — Marketing Landing Page Specification

**Spec ID:** 037-papia-studio-landing
**Status:** Complete
**Created:** 2026-05-06
**Updated:** 2026-05-07

---

## Overview

Add a Papia Studio marketing landing page at `/`, moving the existing Skrebe app to `/skrebe`. The landing re-frames the studio as a multi-product hub (8 active packages, 6 surfaced in v1) for the Cape Verdean community, the diaspora, researchers, and developers — fan-out via a tool-led grid with audience tags.

**Language posture:** Kriolu-led hero ("Bu ta papia. Nu ta skrebe."), English body. Final hero copy goes through user ALUPEC review before merge.

**Lean v1 scope:** hero → tool grid → footer. No per-product pages, no i18n toggle, no blog.

---

## Requirements

### FR-001: Marketing landing at root

**Description:** Replace the current `/` (Skrebe app) with a marketing landing page that introduces Papia Studio as a multi-product hub.

**Acceptance Criteria:**

- [ ] `/` renders a marketing page (Hero + ToolGrid + MarketingHeader + Footer) for signed-out users
- [ ] No Skrebe-specific chrome (PanuDiTerra, FlagBarFooter, NavLinks) appears on `/`
- [ ] `<title>` is "Papia Studio — Bu ta papia. Nu ta skrebe." (no Skrebe wording in `<head>`)
- [ ] Open Graph + Twitter metadata reflect Papia Studio (not Skrebe)

### FR-002: Skrebe app moves to `/skrebe`

**Description:** The existing app entry point (currently at `/`) moves to `/skrebe` without functional changes. All other app routes remain at the same paths but render under a new `(app)` route group with full app chrome.

**Acceptance Criteria:**

- [ ] `/skrebe` renders identically to today's `/` (bundle list, PanuDiTerra background, FlagBarFooter when theme active)
- [ ] `/editor/[id]`, `/papia`, `/dictionary`, `/settings` continue to render with app chrome
- [ ] All `@/...` imports resolve after route moves
- [ ] No regressions in existing app functionality (build + tests pass)

### FR-003: Signed-in redirect from `/` to `/skrebe`

**Description:** Signed-in users hitting `/` are redirected to `/skrebe` so they land at the app entry point they expect.

**Acceptance Criteria:**

- [ ] `/` (signed-in): server-component `auth()` check redirects to `/skrebe` with HTTP 307 (Next.js `redirect()` default in Server Components)
- [ ] `/` (signed-out): renders the marketing landing
- [ ] Redirect works in local dev with `PAPIA_LOCAL_MODE` enabled (does NOT rely on Clerk middleware)
- [ ] No flash of marketing content before redirect (server-side redirect, not client-side)

### FR-004: Tool grid with 6 entries

**Description:** The landing surfaces 6 Papia Studio tools in a grid. Each card shows tool name, one-line description, audience badge(s), and a CTA. External targets (npm, marketplace) open in a new tab. Optional install snippets render in a code block.

**Acceptance Criteria:**

- [ ] Grid renders exactly these 6 tools: Skrebe, Papia ASR, Dictionary, papia CLI, vscode-papia, cspell-kea
- [ ] Each card has: name (h3), description, audience badge(s), CTA button
- [ ] CTAs link to: `/skrebe`, `/papia`, `/dictionary`, npm `@papia/text-cli`, marketplace `joaquimscosta.vscode-papia`, npm `@papia/cspell-kea`
- [ ] External CTAs have `target="_blank"` and `rel="noopener noreferrer"`
- [ ] Install snippets render in a `<code>` element with monospace font (papia CLI, cspell-kea)
- [ ] Audience badges use the existing `Badge` primitive
- [ ] CTA buttons use the existing `Button` primitive

### FR-005: Scattered → snap interaction on tool grid

**Description:** Cards render in a slightly scattered initial state (small offsets + slight rotation per card). On hover anywhere over the grid (or keyboard focus into any card), cards snap into a clean grid layout. Pure Tailwind transforms; no JS animation lib. Respects `prefers-reduced-motion`.

**Acceptance Criteria:**

- [ ] Each card has a hand-tuned scattered transform (translate-x, translate-y, rotate) on first paint
- [ ] Hovering anywhere over the grid container snaps all cards to their final grid cells (`group-hover`)
- [ ] Keyboard focus into any card also triggers the snap (`group-focus-within`)
- [ ] Transition is 200ms ease-in-out (`transition-transform ease-in-out duration-200`)
- [ ] Below `md` breakpoint, scattered transforms are NOT applied — cards stack statically
- [ ] With `prefers-reduced-motion: reduce`, no transforms or transitions apply — cards always render in final positions
- [ ] Each card remains individually clickable (the CTA `<a>` works whether scattered or snapped)

### FR-006: Internal link audit

**Description:** All internal links and `router.push()` calls that previously pointed at `/` are updated to `/skrebe` to match the new app location.

**Acceptance Criteria:**

- [ ] `src/lib/nav-items.ts` `Home` entry uses `href: "/skrebe"`
- [ ] `src/components/NavLinks.tsx` active matcher no longer special-cases `href === "/"`
- [ ] `src/app/(app)/editor/[id]/page.tsx` uses `router.push("/skrebe")`
- [ ] Confirmation grep returns zero hits: `grep -rn 'href="/"\|push("/")\|replace("/")' packages/skrebe-web/src/`
- [ ] NavLinks active state highlights correctly on `/skrebe`, `/editor/*`, `/papia`, `/dictionary`, `/settings`

### FR-007: Per-page metadata for app routes

**Description:** Each `(app)` route exports a `metadata` object so the document `<title>` reads correctly via the root layout's `title.template`. Existing Skrebe Open Graph metadata is preserved on `/skrebe`.

**Acceptance Criteria:**

- [ ] Root layout sets `title.template = "%s — Papia Studio"`
- [ ] `(app)/skrebe/page.tsx` exports `metadata` with `title: "Skrebe"` and preserves existing Skrebe `openGraph`
- [ ] `(app)/papia/page.tsx`, `dictionary/page.tsx`, `settings/page.tsx` each export `metadata` with appropriate `title`
- [ ] On `/skrebe`, document `<title>` is "Skrebe — Papia Studio"
- [ ] On `/papia`, document `<title>` is "Papia ASR — Papia Studio"
- [ ] OG tags present on all routes; no stray Skrebe metadata leaks into marketing route

---

## Constraints

### Performance

- Marketing route is `force-dynamic` for v1 (acceptable; matches root layout default). One `auth()` call per render.
- Scattered-snap animation runs on `transform` only — composited, no layout/paint.

### Security

- `auth()` check happens server-side; no client-side user state exposed before redirect.
- External CTAs use `rel="noopener noreferrer"` to avoid window opener access and prevent referrer leakage to public destinations.
- No CSP changes (`next.config.ts` untouched).

### Compatibility

- Existing `/skrebe` (renamed from `/`) must render byte-identical to current `/` for signed-in users.
- All existing tests in `packages/skrebe-web/__tests__/` must pass unchanged.
- Existing Clerk middleware (`src/proxy.ts`) unchanged — already covers all paths.

### Accessibility

- Animation respects `prefers-reduced-motion: reduce` (no transforms, no transition).
- Keyboard focus triggers snap via `group-focus-within` so keyboard users see the same end state hover users do.
- Cards are individually focusable links (CTA is the focusable element; whole card is not made into a link).

### Dependencies

- **No new dependencies.** Reuse `Card`, `Badge`, `Button` from `src/components/ui/`. Reuse `FlagBar` for marketing footer. Reuse `auth()` from `@clerk/nextjs/server`.

### Scope (Lean v1)

- Single landing page only — no per-product detail pages
- No i18n toggle or language switcher (Kriolu hero is hardcoded)
- No blog, newsletter, contact form, or analytics events specific to marketing
- No `UserMenu` on marketing header (signed-in users redirect away)
- No animations beyond the scattered-snap tool grid

---

## Non-Goals (Out of v1)

- Per-product detail pages (`/skrebe/about`, etc.)
- i18n toggle / language switcher
- Blog or `/blog/*`
- Multi-page marketing site (`/pricing`, `/about`, `/team`)
- Newsletter signup or contact form
- SVG puzzle pieces with baked-in labels (faithful unjs.io clone deferred)
- Copy-to-clipboard buttons on install snippets (text is selectable)
- `UserMenu` on marketing header
- Analytics events specific to marketing
- New dependencies (animation libs, etc.)
