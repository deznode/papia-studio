# Papia Studio Landing Page — Implementation Plan

**Spec:** 037-papia-studio-landing
**Status:** In Progress
**Created:** 2026-05-06
**Updated:** 2026-05-07
**Architecture:** Route-group split + server-component auth() redirect + scattered-snap tool grid

---

## Overview

Replace `/` (currently the Skrebe app) with a Papia Studio marketing landing. Move Skrebe to `/skrebe`. Re-frame the studio as a multi-product hub via a tool-led grid (6 tools with audience tags). Signed-in users are redirected from `/` to `/skrebe` so they keep their existing entry point.

Route structure splits into `(marketing)` and `(app)` route groups, each with its own layout. The marketing layout is minimal; the app layout owns Skrebe-side chrome (PanuDiTerra, FlagBarFooter, providers). Root layout shrinks to just `<html>`, `<body>`, ClerkProvider, and ThemeProvider — both groups need those.

The tool grid borrows a single moment from unjs.io: cards render in a **scattered initial state** (small offsets + slight rotation per card) and **snap into a clean grid on hover**. No jigsaw shapes — clean rounded cards. Pure Tailwind transforms, 200ms ease-in-out, respects `prefers-reduced-motion`.

---

## Design Direction

### Hero

- H1: Kriolu tagline "Bu ta papia. Nu ta skrebe." (display sans, large)
- Optional second Kriolu line (placeholder until Wave 4 ALUPEC review)
- Small English subtitle
- Primary CTA → `/skrebe` ("Open Skrebe")
- Right-side or below: tool grid (responsive)

### Tool Grid — Scattered → Snap

- 6 tool cards. Final layout: 3×2 grid on desktop (`lg`), 2×3 on tablet (`md`), 1×6 stack on mobile.
- Each card has a hand-tuned initial transform: `translate-x-{a}`, `translate-y-{b}`, `rotate-{c}deg` where each card is offset 16–32px and rotated 5–15°.
- Wrapped in a parent `group` div. On `group-hover` and `group-focus-within`, all transforms zero out → cards snap to their grid cells.
- Transition: `transition-transform ease-in-out duration-200`.
- Mobile (below `md`): scattered transforms disabled; cards render statically. No animation on touch.
- `motion-reduce:transform-none motion-reduce:transition-none` on each wrapper for accessibility.
- Cards remain individually clickable (each has its own CTA `<a>`).

### Card Contents

- Tool name (h3)
- 1-line description
- Audience badge(s) — uses existing `Badge` primitive
- CTA button — uses existing `Button` primitive, `target="_blank"` for external links
- Optional install snippet in `<code>` (mono font)

### Theme

- Marketing follows the existing `ThemeProvider`. No new theme behavior. Both light and dark look correct.
- Reuses Tailwind tokens from `globals.css` (`--background`, `--foreground`, `--primary`, `--border`).

---

## Decisions Locked

1. **Replace `/` with marketing landing.** Skrebe app moves to `/skrebe`.
2. **Server-component `auth()` redirect** in `(marketing)/page.tsx` — not middleware. Reason: `src/proxy.ts` short-circuits Clerk via `PAPIA_LOCAL_MODE` in dev; middleware-level signed-in detection would silently fail locally. Cost: one `auth()` call per landing render (acceptable; root is `force-dynamic`).
3. **Route-group split: `(marketing)` and `(app)`.** Each gets its own layout. PanuDiTerra, FlagBarFooter, SettingsProvider, StorageModeProvider, SonnerToaster, DemoSeedLoader move to `(app)/layout.tsx`. ClerkProvider and ThemeProvider stay at root.
4. **Tool grid is an inline TS array** (`tools.ts`) — not derived from package.jsons. Marketing copy ≠ package descriptions, and `vscode-papia` lives outside the monorepo on the marketplace anyway.
5. **No new dependencies.** Reuse `Card`, `Badge`, `Button` from `src/components/ui/`. Reuse `FlagBar` (inline variant) for the marketing footer. Reuse `auth()` from `@clerk/nextjs/server`.
6. **Scattered → snap animation in pure Tailwind.** No animation library. No SVG puzzle assets. Hand-tuned per-card transforms, `group-hover` + `group-focus-within` triggers, `motion-reduce` fallback.

---

## Target Route Tree

```
src/app/
  layout.tsx                ← thin root: <html>, <body>, ClerkProvider, ThemeProvider
  globals.css               ← stays
  icon.svg                  ← stays
  api/                      ← stays at top level
  (marketing)/
    layout.tsx              ← MarketingHeader + children + Footer
    page.tsx                ← NEW landing (auth() redirect + Hero + ToolGrid)
  (app)/
    layout.tsx              ← PanuDiTerra, FlagBarFooter, SettingsProvider,
                                StorageModeProvider, SonnerToaster, DemoSeedLoader
    skrebe/page.tsx         ← MOVED from src/app/page.tsx
    editor/[id]/page.tsx    ← MOVED
    papia/page.tsx          ← MOVED
    dictionary/page.tsx     ← MOVED
    settings/page.tsx       ← MOVED
```

Route groups don't appear in URLs — `(app)/skrebe/page.tsx` serves at `/skrebe`.

---

## Component Structure

```
src/components/marketing/
  Hero.tsx              ← server component; H1 + subtitle + CTA
  ToolCard.tsx          ← server component; uses Card, Badge, Button primitives
  ToolGrid.tsx          ← server component; renders 6 cards w/ scattered transforms + group-hover snap
  MarketingHeader.tsx   ← server component; wordmark + "Open Skrebe" CTA + GitHub link
  Footer.tsx            ← server component; FlagBar inline + GitHub link + copyright
  tools.ts              ← typed array of 6 tools
```

### Tool Data (`tools.ts`)

Six entries, each `{ id, name, description, audiences[], cta: { label, href, external? }, install? }`:

| id             | name              | href                                     | audiences                 | install                      |
| -------------- | ----------------- | ---------------------------------------- | ------------------------- | ---------------------------- |
| `skrebe`       | Skrebe            | `/skrebe`                                | Translators, Diaspora     | —                            |
| `papia-asr`    | Papia ASR         | `/papia`                                 | Researchers, CV Community | —                            |
| `dictionary`   | Dictionary        | `/dictionary`                            | Everyone                  | —                            |
| `papia-cli`    | papia CLI         | npm `@papia/text-cli`                    | Developers                | `npm i -g @papia/text-cli`   |
| `vscode-papia` | VS Code extension | marketplace `joaquimscosta.vscode-papia` | Developers                | —                            |
| `cspell-kea`   | cspell-kea        | npm `@papia/cspell-kea`                  | Developers                | `npm i -D @papia/cspell-kea` |

### Scattered-Snap Geometry (ToolGrid)

The grid uses CSS Grid for _target_ positions; per-card wrappers apply scattered transforms that displace each card from its cell. `group-hover` and `group-focus-within` zero the transforms.

```tsx
const SCATTERED = [
  "-translate-x-3 -translate-y-2 -rotate-3", // top-left
  "translate-x-2 -translate-y-3 rotate-2", // top-mid
  "translate-x-3 translate-y-1 -rotate-2", // top-right
  "-translate-x-2 translate-y-3 rotate-3", // bot-left
  "translate-x-1 translate-y-2 -rotate-1", // bot-mid
  "translate-x-3 -translate-y-1 rotate-2", // bot-right
] as const;

<div className="group grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
  {TOOLS.map((tool, i) => (
    <div
      key={tool.id}
      className={`
        transition-transform ease-in-out duration-200
        group-hover:translate-x-0 group-hover:translate-y-0 group-hover:rotate-0
        group-focus-within:translate-x-0 group-focus-within:translate-y-0 group-focus-within:rotate-0
        motion-reduce:transform-none motion-reduce:transition-none
        max-md:transform-none
        ${SCATTERED[i]}
      `}
    >
      <ToolCard {...tool} />
    </div>
  ))}
</div>;
```

---

## Key Files

| File                                                                   | Purpose                                                           |
| ---------------------------------------------------------------------- | ----------------------------------------------------------------- |
| `packages/skrebe-web/src/app/layout.tsx`                               | Thin root: <html>, <body>, ClerkProvider, ThemeProvider           |
| `packages/skrebe-web/src/app/(marketing)/layout.tsx`                   | NEW — MarketingHeader + children + Footer                         |
| `packages/skrebe-web/src/app/(marketing)/page.tsx`                     | NEW — landing (auth() redirect + Hero + ToolGrid)                 |
| `packages/skrebe-web/src/app/(app)/layout.tsx`                         | NEW — app chrome (PanuDiTerra, FlagBarFooter, providers)          |
| `packages/skrebe-web/src/app/(app)/skrebe/page.tsx`                    | MOVED from `src/app/page.tsx`                                     |
| `packages/skrebe-web/src/app/(app)/{editor,papia,dictionary,settings}` | MOVED                                                             |
| `packages/skrebe-web/src/components/marketing/*`                       | NEW — Hero, ToolCard, ToolGrid, MarketingHeader, Footer, tools.ts |
| `packages/skrebe-web/src/lib/nav-items.ts`                             | Update `/` → `/skrebe`                                            |
| `packages/skrebe-web/src/components/NavLinks.tsx`                      | Drop `href === "/"` special-case                                  |
| `packages/skrebe-web/src/app/(app)/editor/[id]/page.tsx`               | `router.push("/")` → `router.push("/skrebe")`                     |
| `packages/skrebe-web/src/proxy.ts`                                     | **No change** — Clerk middleware already covers all paths         |
| `packages/skrebe-web/src/components/ui/{Card,Badge,Button}.tsx`        | **Read-only** — reused by ToolCard                                |

---

## Reuse

- `Card`, `Badge`, `Button` from `src/components/ui/` (no forks)
- `FlagBar` (inline variant) from `src/components/FlagBar.tsx` — for marketing footer
- `auth()` from `@clerk/nextjs/server` — already used in `src/lib/api-auth.ts`
- Tailwind tokens from `globals.css` — `--primary`, `--background`, `--foreground`, `--border`
- Inter + JetBrains Mono — already loaded
- `lucide-react` icons — already a dependency

---

## Tradeoffs

1. **Server-component `auth()` redirect, not middleware-level redirect.** `src/proxy.ts` short-circuits Clerk via `PAPIA_LOCAL_MODE` in dev — middleware-level signed-in detection would silently fail locally. Cost: one `auth()` call per landing render (acceptable; root is `force-dynamic` already).
2. **`force-dynamic` applies to marketing too** for v1. If marketing traffic ever grows, move `force-dynamic` from root to `(app)/layout.tsx` to allow static rendering of `/`.
3. **No `UserMenu` on marketing header.** Signed-in users redirect away before seeing it; the header is signed-out-only in practice. Avoids dragging Clerk's client provider into the marketing tree.
4. **`MarketingHeader` ~15 lines overlap with `AppHeader`.** Cheaper than making `AppHeader` polymorphic.
5. **Tool list as inline TS, not derived from package.jsons.** Marketing copy ≠ package descriptions; `vscode-papia` lives outside this monorepo on the marketplace anyway.
6. **Scattered-snap is a desktop-only flourish.** Mobile shows a static stack — touch devices don't have hover, and `group-focus-within` would only trigger when a card receives focus (jarring during keyboard tabbing). `max-md:transform-none` keeps the static state on small screens.

---

## Decision Rationale

**Selected Approach:** Route-group split with server-component auth() redirect + Tailwind-only scattered-snap tool grid

**Alternatives Considered:**

1. **Middleware-level redirect** — Rejected. `src/proxy.ts` short-circuits Clerk via `PAPIA_LOCAL_MODE` in dev; middleware-level auth checks would silently fail locally and break the dev loop.
2. **Polymorphic `AppHeader` for both marketing and app** — Rejected. The two headers diverge in chrome (no UserMenu on marketing, different CTA) and forking is cheaper than polymorphism for v1.
3. **Tool list derived from package.jsons** — Rejected. Marketing copy isn't the same as package descriptions; `vscode-papia` lives on the marketplace, not in this repo.
4. **SVG puzzle pieces (faithful unjs.io clone)** — Rejected for v1. Pre-baking 6 puzzle SVGs (light + dark = 12 assets) with embedded labels adds a wave of design work and bakes copy into binary assets. The delight on UnJS is the _snap motion_, not the literal jigsaw shape — capturable with rounded cards + transforms.
5. **Animation library (Framer Motion / Motion One)** — Rejected. Adds a dependency for one moment of animation. Tailwind transforms + `transition-transform` + `group-hover` cover this without runtime cost.

**Key Factors:**

- Lean v1 scope (no per-product pages, no i18n, no animation libs)
- Local dev parity (auth redirect must work with `PAPIA_LOCAL_MODE`)
- Accessibility (`prefers-reduced-motion`, keyboard focus support via `group-focus-within`)
- Reuse (existing Card/Badge/Button primitives, existing tokens)

---

## Non-goals (out of v1)

- Per-product detail pages (`/skrebe/about`, etc.)
- i18n toggle / language switcher
- Blog or `/blog/*`
- Multi-page marketing site (`/pricing`, `/about`, `/team`)
- Newsletter signup, contact form
- SVG puzzle pieces with baked-in labels
- Animations beyond the scattered-snap on the tool grid
- Copy-to-clipboard buttons on install snippets (text is selectable)
- `UserMenu` on marketing header
- Analytics events specific to marketing
- CSP changes (`next.config.ts` untouched)
- New dependencies

---

## Verification

Sequenced for a single `/develop` cycle.

1. `pnpm --filter @papia/skrebe-web build` — route groups compile, no missing-page errors.
2. `pnpm lint` — imports resolve across moves.
3. `pnpm test:web` — existing tests pass unchanged.
4. Dev server smoke (`pnpm dev:web` + playwright-cli skill on `localhost:3001`):
   - `/` signed-out: hero + 6 tool cards (scattered) + footer render.
   - Hover anywhere over the tool grid: cards snap into place; release → return to scattered. 200ms transition.
   - Keyboard tab into a card: cards snap (focus-within trigger). Reduced-motion enabled: no transforms, cards always in final positions.
   - `/` signed-in: redirects to `/skrebe` (307 visible in Network tab — Next.js `redirect()` default).
   - `/skrebe`: identical to today's `/` (PanuDiTerra background, FlagBarFooter visible if Kabuverdianu theme active).
   - `/editor/<id>`, `/papia`, `/dictionary`, `/settings`: render with app chrome; NavLinks active state correct.
   - "Open Skrebe" CTA on `/`: navigates to `/skrebe`.
   - External CTAs (npm, marketplace): open in new tab.
5. Internal-link audit grep returns zero hits: `grep -rn 'href="/"\|push("/")\|replace("/")' packages/skrebe-web/src/`.
6. View-source on `/`: `<title>` is "Papia Studio — Bu ta papia. Nu ta skrebe.", OG tags present, no Skrebe wording in `<head>`.
7. Mobile smoke (390×844 in Playwright): scattered transforms NOT applied; cards render in a clean stack; no jitter on scroll.
