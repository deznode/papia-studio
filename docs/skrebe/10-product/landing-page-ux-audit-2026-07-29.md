---
title: Landing Page & Docs UX/UI Audit — Papia Studio
date: 2026-07-29
status: Findings — no fixes applied
audience: UX/UI
---

# Landing Page & Docs UX/UI Audit — Papia Studio

**Date:** 2026-07-29
**Target:** `localhost:3001` (dev), marketing/docs surface only.
**Scope:** `/` (home), `/docs` (hub), `/docs/tutorial/try-skrebe-in-60-seconds` (representative article). Excludes application routes (`/skrebe`, `/papia`, `/dictionary`, `/glossary`, `/settings`) and the [Launch Readiness Audit](launch-readiness-audit-2026-07-29.md), which is a separate, broader pass covering the whole product on the same date — some findings may overlap; this report stands on its own.
**Method:** Live visual walkthrough via Playwright — desktop (1440px) and mobile (390px), light and dark mode — checked against [`design-system.md`](design-system.md) (Obsidian Light + Linear: minimal, content-first, keyboard-native, minimal chrome). Includes WCAG 2.1 AA spot-checks (contrast, focus order, alt text, heading structure, landmarks).
**Status:** Findings only — no code changed. Handed off for the UX/UI team to prioritize.

---

## 1. TL;DR

The marketing/docs surface is in good shape overall. Color tokens are implemented **exactly** per `design-system.md` (verified numerically against `globals.css`, no drift), dark mode parity is strong, focus order is logical, and computed WCAG contrast ratios clear AA across every text/background pairing tested.

One real mobile-breaking bug (P1): a docs code-example block falls through to an unstyled `<pre>` and busts the page's horizontal layout on mobile, clipping content off-screen. Everything else is P2 polish (heading structure on the docs hub, a missing table-of-contents on long articles, a hover-interaction bug on the home page's tool grid) or P3 nitpicks.

**Recommendation:** Fix the P1 (small, isolated) before the docs hand off wider. The P2s are worth a follow-up pass but don't block anything.

Computed WCAG contrast ratios for the core design tokens (OKLCH→sRGB conversion, not estimated):

| Pair                                           | Light  | Dark   |
| ---------------------------------------------- | ------ | ------ |
| `foreground` / `background`                    | 19.8:1 | 19.0:1 |
| `foreground-muted` / `background`              | 7.46:1 | 7.66:1 |
| `foreground-faint` / `background`              | 3.95:1 | 4.18:1 |
| `primary` / `background` (links)               | 5.25:1 | 5.19:1 |
| `primary-foreground` / `primary` (button text) | 5.03:1 | 5.19:1 |

All text-bearing pairs clear WCAG AA (4.5:1); `foreground-faint` (3.95–4.18:1) is used only for placeholders/metadata per the design system, which is correct usage for large/non-body text.

---

## 2. P1 — Fix before wider docs rollout

### P1-1. Unstyled MDX code-fence fallback breaks mobile layout

- **Page:** `/docs/tutorial/try-skrebe-in-60-seconds` (also reproducible on `/docs/tutorial/polish-a-draft-in-5-minutes`, same pattern)
- **Viewport:** Mobile 390px, both light and dark
- **What's wrong:** The example-sentence code block ("The boat leaves the port of Mindelo...") renders as a bare `<pre class="">` instead of going through the syntax-highlighted `CodeBlock` component. Measured: `scrollWidth: 935px` vs `clientWidth: 298px`, `overflow-x: visible`. This drags `document.documentElement.scrollWidth` to 1003px inside a 390px viewport — the **entire page** scrolls horizontally, and the second half of the example sentence ("...six in the morning. Travelers should arrive...") is clipped off-screen with no affordance that more text exists.
- **Root cause (verified in code):** `packages/skrebe-web/src/lib/docs/mdx-components.tsx` (~line 137–143), the `pre` override:
  ```tsx
  pre: ({ children }) => {
    const extracted = extractCodeChild(children);
    if (extracted) return <CodeBlock code={extracted.code} lang={extracted.lang} />;
    return <pre>{children}</pre>;   // no overflow-x-auto, no whitespace handling
  },
  ```
  For this ` ```text ` fence, `extractCodeChild` returns `null`, so the bare fallback `<pre>` renders — it never reaches the styled `CodeBlock`/shiki path, which is the only place `overflow-x-auto` is applied. Triggering content: `packages/skrebe-web/content/docs/tutorial/try-skrebe-in-60-seconds.mdx:55-57` and `.../polish-a-draft-in-5-minutes.mdx:30`.
- **Recommendation:** Give the fallback `<pre>` the same `overflow-x-auto` (and ideally `whitespace-pre-wrap` for prose-style text examples) treatment as `CodeBlock`. Separately worth investigating why `extractCodeChild` fails to match this fence, since the intended path is clearly the highlighted one.
- **Screenshots:** `11-docs-article-mobile-overflow-bug.png`, `11b-docs-article-mobile-overflow.png` (shows the clipped sentence), full-page context in `10-docs-article-mobile-dark.png`

---

## 3. P2 — Significant, worth a follow-up pass

### P2-1. Docs article titles on the hub aren't marked up as headings

- **Page:** `/docs`
- **What's wrong:** The 10 article cards under Tutorial/How-to/Reference/Explanation render as `<a><div class="text-sm font-medium ...">Title</div></a>` — plain `div`s, not headings. Screen-reader users navigating by heading (a primary SR strategy) get only 5 headings on the whole page (`h1` + four quadrant `h2`s) and can't jump directly to, say, "Try Skrebe in 60 seconds" via heading nav — they're forced into slower link-list navigation on a list-heavy page.
- **Recommendation:** Wrap each card title in an `h3` (or `h4` nested under the quadrant `h2`), matching the visual hierarchy that already exists.
- **Screenshot:** `06-docs-hub-desktop-light.png`

### P2-2. No in-page navigation (ToC) on long docs articles at desktop width

- **Page:** `/docs/tutorial/try-skrebe-in-60-seconds`
- **Viewport:** Desktop 1440px
- **What's wrong:** The article body is `max-w-3xl mx-auto` — a correct, generous reading measure — but at 1440px that leaves ~360px of empty margin on _each_ side. This is a long tutorial (7+ `h2` sections, a 6-step walkthrough, troubleshooting callouts) with no table of contents, no "on this page" rail, and no way to jump between sections besides scrolling or browser find.
- **Recommendation:** A lightweight sticky ToC in the gutter at `xl:`/`2xl:` breakpoints, generated from the same `h2`/`h3` anchors `HeadingAnchor` already creates IDs for (`headingTextToSlug`).
- **Screenshots:** `09-docs-article-desktop-dark.png`, `12-docs-article-desktop-light-top.png`

### P2-3. ToolGrid "scattered stickers" hover behavior desyncs from user intent

- **Page:** `/` (home)
- **Viewport:** Desktop
- **What's wrong:** `ToolGrid.tsx` applies a per-card random rotation/translate ("scattered stickers" look) meant to straighten on hover/focus. But `group` lives on the _shared grid container_, not per-card, so `group-hover:[transform:none]` fires for **all six cards at once** the instant the pointer enters any card — verified live: hovering only the "Skrebe" card resets all six cards' `transform` to `none` simultaneously. The scattered treatment is visible only for the split second before the mouse approaches the grid, then the whole grid visibly "pops" flat all at once — a jarring effect rather than the presumably intended per-card straighten-on-hover. It's also a notable deviation from the documented "minimal chrome... reduce visual noise" philosophy (`design-system.md` §1) — nothing else on the page does anything like this.
- **Recommendation:** Scope the `group`/`group-hover` pairing to each individual card so only the hovered card straightens, or reconsider the effect altogether.
- **Screenshots:** `01-home-desktop-light.png` (scattered state), `13-home-toolgrid-hover-state.png` (post-hover, all flat)

---

## 4. P3 — Nitpicks / nice-to-have

- **Redundant identical CTA copy.** "Open Skrebe" appears three times on `/` (header nav, hero, and the Skrebe `ToolCard`), all pointing to `/skrebe` with byte-identical labels. A common, reasonable landing-page pattern (persistent nav + hero CTA + card CTA), but the exact repetition reads as slightly redundant rather than reinforcing. Optional: differentiate card CTA copy. _(Screenshot: `01-home-desktop-light.png`)_
- **Missing skip-to-content link.** No visible "skip to main content" link before the header nav on any of the three pages. `<main>` landmark is present (partially mitigates for landmark-navigation users), but sighted keyboard users have no fast bypass — e.g. on the docs article they must tab past breadcrumb + header nav every time.
- **Hero screenshot doesn't adapt to dark mode.** The embedded `skrebe-demo.png` (light-mode UI) sits inside a near-black dark-mode page, creating a large bright rectangle that breaks visual cohesion with the rest of the otherwise correctly dark-themed page. Consider a dark-mode variant swapped via `dark:`, or a subtler frame/vignette. Low priority — it's an accurate product screenshot. _(Screenshot: `04-home-desktop-dark.png`)_
- **LCP hero image missing `priority`.** Console warning: `Image with src "/images/skrebe-demo.png" was detected as the Largest Contentful Paint (LCP). Please add the loading="eager" property...`. `Hero.tsx`'s `next/image` usage should add `priority`. Not visual, but a real, actionable perf finding.

---

## 5. Environment-only (not a design defect, flagging for awareness)

**Clerk dev-mode "Keyless prompt" banner obscures content at mobile widths.** Fixed-position dev banner (shown only because the app is running with temporary/development Clerk keys) sits on top of body content at 390px — on `/docs` it fully covers two article cards; on the tutorial article it renders mid-paragraph over real prose. Will not appear with production Clerk keys, so out of scope for a design fix, but worth knowing about for any dev/QA pass at mobile widths in the meantime. _(Screenshots: `03-home-mobile-dark.png`, `07-docs-hub-mobile-light.png`, `11b-docs-article-mobile-overflow.png`)_

---

## 6. What works well

- Color tokens implemented **exactly** per `design-system.md` (verified line-by-line against `globals.css`) — no drift for `--background`, `--foreground*`, `--primary*`, `--border`, `--warning` in either mode.
- Tab order is logical and matches visual flow (Docs → GitHub → header CTA → hero CTA → card CTAs); focus rings are clearly visible (`ring-2 ring-ring`) everywhere tested.
- All icon-only interactive elements (GitHub icon links) have `aria-label`; decorative SVGs are correctly `aria-hidden`.
- Docs hub information architecture (Diátaxis-style Tutorial/How-to/Reference/Explanation quadrants) is logical and scales cleanly to mobile with no reflow issues.
- The tutorial article's `Steps`/`Callout` components use correct semantic patterns (`<ol><li>` with `aria-hidden` decorative numerals; `<aside>` with `aria-hidden` icons) and hold up across light/dark.
- Real code-fence blocks (the working `CodeBlock`/shiki path) correctly get `overflow-x-auto` and don't break mobile layouts — only the fallback `<pre>` path is broken (P1-1).
- Dark mode parity is strong across every page/component checked except the static hero screenshot (P3).

---

## 7. Punch list for the UX/UI team

| #   | Finding                                                                | Severity | Effort       |
| --- | ---------------------------------------------------------------------- | -------- | ------------ |
| 1   | Fallback `<pre>` breaks mobile layout in docs articles                 | P1       | Small        |
| 2   | Docs hub card titles aren't real headings                              | P2       | Small        |
| 3   | No ToC on long docs articles at desktop width                          | P2       | Medium       |
| 4   | ToolGrid hover straightens all cards at once, not just the hovered one | P2       | Small        |
| 5   | Triple "Open Skrebe" CTA repetition                                    | P3       | Small        |
| 6   | No skip-to-content link                                                | P3       | Small        |
| 7   | Hero screenshot doesn't adapt to dark mode                             | P3       | Small–Medium |
| 8   | Hero LCP image missing `priority`                                      | P3       | Trivial      |

---

## Appendix: screenshots

Captured via Playwright during this audit and copied into `.playwright-cli/landing-audit-2026-07-29/` (repo-relative, gitignored per this project's existing convention for Playwright CLI output — visible to anyone with this working tree, not committed to git history). **All filenames referenced throughout this report** (inline in §2–5 and below) **resolve under that directory.**

- `01-home-desktop-light.png` — home, 1440px, light
- `02-home-mobile-light.png` — home, 390px, light
- `03-home-mobile-dark.png` — home, 390px, dark
- `04-home-desktop-dark.png` — home, 1440px, dark
- `05-home-focus-docs-link.png` — home, keyboard focus state
- `06-docs-hub-desktop-light.png` — docs hub, 1440px, light
- `07-docs-hub-mobile-light.png` — docs hub, 390px, light
- `08-docs-hub-desktop-dark.png` — docs hub, 1440px, dark
- `09-docs-article-desktop-dark.png` — tutorial article, 1440px, dark, full page
- `10-docs-article-mobile-dark.png` — tutorial article, 390px, dark, full page
- `11-docs-article-mobile-overflow-bug.png`, `11b-docs-article-mobile-overflow.png` — P1 overflow close-ups
- `12-docs-article-desktop-light-top.png` — tutorial article, 1440px, light
- `13-home-toolgrid-hover-state.png` — ToolGrid hover-desync evidence

## Source files referenced

- `packages/skrebe-web/src/lib/docs/mdx-components.tsx` (P1-1 root cause, ~line 137–143)
- `packages/skrebe-web/content/docs/tutorial/try-skrebe-in-60-seconds.mdx` (line 55–57, triggering fence)
- `packages/skrebe-web/content/docs/tutorial/polish-a-draft-in-5-minutes.mdx` (line 30, same pattern)
- `packages/skrebe-web/src/components/marketing/docs/DocsReader.tsx` (docs article heading structure)
- `packages/skrebe-web/src/app/(marketing)/docs/page.tsx` and `packages/skrebe-web/src/components/marketing/docs/` (card title markup, P2-1)
- `packages/skrebe-web/src/components/marketing/ToolGrid.tsx` (P2-3 hover-desync)
- `packages/skrebe-web/src/components/marketing/Hero.tsx` (LCP warning, dark-mode screenshot mismatch)
- `packages/skrebe-web/src/app/globals.css` (token verification, no drift found)
