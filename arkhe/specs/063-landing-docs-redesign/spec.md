# Landing + Docs Redesign Specification

**Spec ID:** 063-landing-docs-redesign
**Status:** Requirements complete
**Created:** 2026-07-29

---

## Summary

Recreate the high-fidelity design handoff at `.claude-design/design_handoff_landing_and_docs/` inside
`packages/skrebe-web`, covering the three public marketing/docs surfaces:

1. `/` — landing page, rebuilt around an animated **orthography hero** (`chuva → txuba`) and a
   **tiered tool grid**.
2. `/docs` — docs hub, Diátaxis quadrants with proper heading structure and a search field.
3. `/docs/[quadrant]/[slug]` — article template with a sticky "On this page" ToC rail.

Fidelity is **high**: colors, type, spacing, radii, motion timings and copy are final and are recreated
faithfully using the existing Tailwind token system. Where a prototype value disagrees with
`globals.css`, **`globals.css` wins**.

Also closes the actionable findings of `reference/landing-page-ux-audit-2026-07-29.md`
(P1-1 mobile `<pre>` overflow, P2-1 hub headings, P2-2 missing ToC, P2-3 ToolGrid hover, P3 skip
link / CTA labels / dark-unaware hero screenshot / LCP `priority`).

---

## Visual Direction

**Route:** _I have a design reference_ — no ideation needed; the direction is final and pre-approved.

**`existing_designs_path`:** `.claude-design/design_handoff_landing_and_docs/` (relative to the **repo
root**, not `packages/skrebe-web/`). ⚠️ **Gitignored / untracked** — `.gitignore:211` ignores
`.claude-design`, so the bundle is local-only and absent from fresh clones, CI and clean worktrees.
See plan.md → Design Assets for the presence check.

| Artifact                             | Role                                                                                       |
| ------------------------------------ | ------------------------------------------------------------------------------------------ |
| `README.md`                          | Normative spec — every measurement, copy string and motion timing                          |
| `Landing Page.dc.html`               | Landing page reference (read in full; markup mapped component-by-component)                |
| `Docs.dc.html`                       | Docs hub **and** article reference (`Hub`/`Article` toggle is a prototype affordance only) |
| `Landing Redesign (options).dc.html` | Context only — **not for implementation**. Client chose `1b` hero + `1e` tool grid         |
| `assets/*.svg`                       | Already exist as React components in `src/components/icons/` (see reuse-matrix)            |
| `reference/colors_and_type.css`      | Verbatim copy of the `globals.css` token sheet — lookup only                               |

**Chosen direction:** orthography hero (dark-first, correct in both modes, no product screenshot) +
tiered tool grid (2 featured cards, 4 supporting rows, no scattered-sticker rotation).

---

## Resolved clarifications

| #   | Question                                                         | Decision                                                                                                                                                                                                             |
| --- | ---------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | The hub's search field has no backend — wire or omit?            | **Build a client-side filter.** Filter the docs index by title + description, `/` focuses the field, results replace the quadrant grid, each result shows its quadrant. No dead input, no new dependency.            |
| 2   | Where do "The ALUPEC rules →" and "Suggest a fix" point?         | **`/dictionary`** for "The ALUPEC rules →" (the wordlist behind the rules — the closest live surface). **GitHub issues** for "Suggest a fix" (the in-app flow is a dictionary modal that cannot be deep-linked yet). |
| 3   | `--font-sans` / `--font-mono` don't exist; Inter is never loaded | **Load Inter + JetBrains Mono via `next/font`**, define both tokens, wire into the `@theme` block. Self-hosted — no external font request.                                                                           |

---

## Functional Requirements

### FR-001: Marketing shell — page frame, header, footer

**Description:** Both surfaces share one shell, exactly as the two prototypes do.

**Acceptance Criteria:**

- [ ] Content column `max-width: 1180px`, centered, horizontal gutter `clamp(20px, 4vw, 40px)`; page is `min-h-screen bg-background text-foreground`.
- [ ] Header is sticky, `z-40`, `h-14` (56px), `border-b border-border`, background `oklch(from var(--background) l c h / 0.75)` + `backdrop-filter: blur(10px)`, keeping the existing `supports-[backdrop-filter]` fallback. Header gutter is `clamp(16px, 4vw, 40px)`.
- [ ] Header left: `SkrebeIcon` at 24×24 + "Papia Studio" at 15px/700, `letter-spacing:-0.01em`, `whitespace-nowrap`, linking to `/`.
- [ ] Header right, `gap: clamp(10px, 2vw, 20px)`: text links `Tools`, `How it works`, `Docs` at 14px `foreground-muted` → `foreground` on hover; theme toggle; primary CTA `Open Skrebe` (`bg-primary text-primary-foreground`, padding 7px 14px, `radius-md`, 13px/600, `whitespace-nowrap`) → `/skrebe`.
- [ ] On `/docs*`, the `Tools` and `How it works` links resolve to `/#tools` and `/#how` (cross-route anchors), not bare fragments.
- [ ] Footer: 4px 4:1:1 flag bar, full width and flush (no radius, no container padding) above a row with `© {currentYear} Papia Studio` (13px `foreground-faint`) and links `Docs` / `Tools` / `GitHub` (13px `foreground-muted` → `foreground`). Row padding `26px` + gutter.
- [ ] Flag colors appear **only** in flag bars (FlagBar reservation upheld).

### FR-002: Skip-to-content link (audit P3)

**Description:** Neither surface has one today.

**Acceptance Criteria:**

- [ ] "Skip to main content" is the **first focusable element** on both surfaces.
- [ ] Off-screen (`left: -9999px`) until `:focus`, then `left: 16px; top: 8px; z-index: 60`, `bg-primary text-primary-foreground`, padding 8px 14px, `radius-md`, 13px/600.
- [ ] Targets `#main`; `<main id="main">` exists in the marketing layout.

### FR-003: Theme toggle in the marketing header

**Description:** Reuse the app's theme mechanism; restyle to the handoff's bordered square.

**Acceptance Criteria:**

- [ ] 32×32 square button, `1px solid var(--border)`, `radius-md`, `text-foreground-muted`; hover → `text-foreground` + `bg-background-tertiary`; `transition: color .15s ease, background .15s ease`.
- [ ] Contains a 16×16 `lucide-react` icon at stroke-width 1.8, round caps, `currentColor` — **`Sun` when dark, `Moon` when light**.
- [ ] `aria-label` and `title` are "Switch to light mode" (dark) / "Switch to dark mode" (light).
- [ ] Uses the existing `ThemeContext` — `.dark` on `<html>`, localStorage-persisted, `prefers-color-scheme` as initial value. **No new provider.**

### FR-004: Typography tokens

**Description:** Make the handoff's `--font-sans` / `--font-mono` real.

**Acceptance Criteria:**

- [ ] Inter (weights 400–800) and JetBrains Mono (400, 500) are loaded via `next/font/google` with `display: "swap"`, exposed as CSS variables on `<html>`.
- [ ] `globals.css` defines `--font-sans` and `--font-mono` from those variables and maps them into `@theme` so `font-sans` / `font-mono` utilities resolve to them.
- [ ] `body`'s hard-coded `"Inter", -apple-system, …` stack is replaced by the token; system fonts remain the fallback chain.
- [ ] No external font request at runtime (self-hosted by `next/font`).

### FR-005: Motion primitives

**Description:** Exactly three animations, all token-driven, all reduced-motion safe.

**Acceptance Criteria:**

- [ ] `globals.css` declares `ps-cyc`, `ps-strike`, `ps-wave` with the keyframe values from the handoff, verbatim.
- [ ] `html { scroll-behavior: smooth }` is set.
- [ ] Under `prefers-reduced-motion: reduce`, all three are disabled.
- [ ] No springs, no bounces, no other animation is introduced.

### FR-006: Hero — left column

**Acceptance Criteria:**

- [ ] Two-column flex that wraps to one column; `gap: clamp(32px, 5vw, 56px)`; padding `clamp(48px,8vw,88px)` top / `clamp(40px,6vw,72px)` bottom + gutter; `align-items: center`. Left column `flex: 1 1 420px; min-width: 300px`.
- [ ] Eyebrow row: 72×3px 4:1:1 flag bar (`radius: 1px`, `overflow: hidden`) + "Kabuverdianu · ALUPEC" at 11px/700 uppercase `letter-spacing: 0.2em` `foreground-faint`; 12px gap, 22px below.
- [ ] `h1` "Bu ta papia." / line break / "Nu ta skrebe." — `clamp(38px, 5.4vw, 60px)`, weight 800, `line-height: 1`, `letter-spacing: -0.045em`, `text-wrap: balance`; 18px below.
- [ ] Lead paragraph `clamp(16px,1.5vw,18px)`/1.55 `foreground-muted`, `max-width: 46ch`, `text-wrap: pretty`, copy verbatim from the handoff; 30px below.
- [ ] CTA row (`gap: 14px`, wraps): primary `Open Skrebe` (padding 13px 24px, 15px/600) → `/skrebe`, plus text link "See how the linter works →" (14px/600, `--primary`) → `#how`; 22px below.
- [ ] Reassurance line at 13px `foreground-faint`: "No account. No API key. Your text stays in your browser."

### FR-007: Hero — orthography card

**Description:** The hero's entire visual. Replaces the light-mode-only screenshot (audit P3 ×2).

**Acceptance Criteria:**

- [ ] Card: `flex: 1 1 400px; min-width: 300px`, `1px solid var(--border)`, `radius-xl`, `bg-background-secondary`, padding `clamp(20px,3vw,30px)`, `overflow: hidden`.
- [ ] Header row: 11px mono `foreground-faint`, space-between — "as printed → as spoken" / "4 rules"; 20px below.
- [ ] Stage is `position: relative; height: 150px` with four absolutely-positioned, fully-overlapping panes, each `opacity: 0` by default, animated by `ps-cyc` **14s ease-in-out infinite** at delays **0s / 3.5s / 7s / 10.5s**.
- [ ] Each pane: (a) the printed spelling in mono `clamp(24px,2.6vw,30px)` `foreground-faint`, `inline-block`, with an absolutely-positioned 2px `--destructive` strike bar at `top:52%`, `left/right:-2px`, animated by `ps-strike` at the **same period and delay**; (b) the ALUPEC form at `clamp(34px,4vw,46px)`/700/`-0.03em`, `margin-top: 8px`; (c) the rule at 13px `foreground-muted`, `margin-top: 10px`, letters in mono.
- [ ] The four pairs are exactly: `chuva`→**txuba** ("rain — `ch` is never ALUPEC"), `coração`→**korason** ("heart — no `ç`, no `ã`"), `peixe`→**pexi** ("fish — `x` carries the _sh_ sound"), `obrigado`→**obrigadu** ("thank you — final `u`, not `o`").
- [ ] Footer row above a `1px` top border, `margin-top: 22px; padding-top: 16px`, space-between, wraps: "Skrebe underlines all four as you type." (12px `foreground-faint`) / "The ALUPEC rules →" (12px/600 link) → `/dictionary`.
- [ ] **Reduced motion:** pane 1 renders **visible and legible** — never four invisible panes. Implemented as a static state, not merely `animation: none`.

### FR-008: Three-verb strip

**Acceptance Criteria:**

- [ ] `grid-template-columns: repeat(auto-fit, minmax(250px, 1fr))`, `gap: 1px` over a `var(--border)` background, `1px` border, `radius-lg`, `overflow: hidden` (hairline dividers via the gap trick).
- [ ] Each cell `bg-background`, padding 24px 26px, `gap: 7px`: eyebrow (11px/700 uppercase 0.2em `foreground-faint`) → verb (18px/600, `-0.015em`) → 14px/1.55 `foreground-muted` line.
- [ ] Content: PAPIA / Talk / "Record Kriolu speech and get text back. The model runs offline." · SKREBE / Write / "Draft from English, then polish the Kriolu with a linter at your side." · DICTIONARY / Look up / "One shared wordlist behind every tool in the studio."

### FR-009: "How it works" band (`id="how"`)

**Acceptance Criteria:**

- [ ] Full-bleed band: `bg-background-secondary`, `1px` top **and** bottom border, inner padding `clamp(48px,7vw,76px)` + gutter, inner column 1180px.
- [ ] `h2` "Three steps, one paragraph at a time" at `clamp(24px,3vw,30px)`/700/`-0.025em`; sub at 16px/1.55 `foreground-muted`, `max-width: 56ch`.
- [ ] Three cards, `repeat(auto-fit, minmax(280px, 1fr))`, `gap: clamp(16px,2.5vw,24px)`; card = `1px border`, `radius-xl`, `bg-card`, padding 26px, `gap: 12px`: mono step number (12px `foreground-faint`) → title 17px/600 → body 14px/1.55 `foreground-muted` → evidence block.
- [ ] Cards 1 and 2 evidence: mono 12px/1.7 block on `bg-background-tertiary`, `radius-md`, padding 12px 14px, `overflow-x: auto`. Card 1 text is `foreground-muted` (the English source), card 2 is `foreground` (the Kriolu output) — as designed.
- [ ] Card 3 evidence: two severity rows, each a 6px dot + 12.5px/1.45 text — `--warning` dot with "`seis` · glossary prefers `sais`" (the two Kriolu tokens in mono `foreground`), `--success` dot with "No forbidden characters".
- [ ] Copy for all three cards is verbatim from the handoff.

### FR-010: The studio — featured row (`id="tools"`)

**Acceptance Criteria:**

- [ ] Section header row (wraps, space-between, baseline): `h2` "The studio" + 13px `foreground-faint` "Six tools. Two do the work, four support them."; `margin-bottom: clamp(24px,3vw,34px)`.
- [ ] Featured row is flex with `gap: clamp(16px,2.5vw,20px)` and wraps: Skrebe card `flex: 1.3 1 380px`, Papia ASR card `flex: 1 1 320px`.
- [ ] Both cards: `1px border`, `radius-xl`, `bg-card`, `shadow-sm`, padding `clamp(22px,3vw,28px)`, column flex, `transition: border-color .15s ease, box-shadow .15s ease`; **hover** → `border-color: oklch(from var(--primary) l c h / 0.35)` + `shadow-md`. **No rotation, no scatter** (audit P2-3).
- [ ] Skrebe card: 34×34 `SkrebeIcon` + `h3` 19px/700/`-0.015em` + mono 10px `FLAGSHIP` chip (`--primary` on `oklch(from var(--primary) l c h / 0.08)`, `radius: 4px`, padding 3px 7px). Body 15px/1.55 `foreground-muted`, `max-width: 46ch`. Audience chips `Translators`, `Diaspora` at 11px/600 `foreground-muted` on `bg-background-tertiary`, `radius: 5px`, padding 4px 9px. Footer (`margin-top: auto`): primary `Start writing` → `/skrebe` + link "60-second tour →" → `/docs/tutorial/try-skrebe-in-60-seconds`.
- [ ] Papia ASR card: 34×34 `SonuMark` + `h3` "Papia ASR"; body "Speak Kriolu. Papia turns it into text — offline, on your own machine."; 6-bar waveform; footer secondary `Start talking` → `/papia` (`1px border`, hover `bg-background-tertiary`, `align-self: flex-start`) + mono 12px `foreground-faint` hint "Space or Enter to record · Esc to cancel".
- [ ] Waveform: 6 bars, 3px wide, `height: 100%` of a 32px row, `gap: 3px`, `radius: 2px`, `transform-origin: bottom`; **bar 4 is `--accent`**, the rest `--primary`; each `ps-wave 1.4s ease-in-out infinite` at delays `0 / .18 / .36 / .54 / .72 / .9s`. `aria-hidden`.
- [ ] CTA labels are the three distinct strings (audit P3): header `Open Skrebe`, hero `Open Skrebe`, Skrebe card `Start writing`.

### FR-011: The studio — supporting rows

**Acceptance Criteria:**

- [ ] One bordered container, `radius-xl`, `overflow: hidden`, four rows separated by `1px` borders (no border after the last row).
- [ ] Each row: flex, wraps, `gap: 14px`, padding 16px 20px, `bg-background`, `transition: background .15s ease`, hover `bg-background-tertiary`. Contents: 24×24 icon · `h3` 15px/600 with `min-width: 150px` · 14px `foreground-muted` description at `flex: 1 1 220px` · trailing action.
- [ ] Rows, in order: `DictionaryIcon` / Dictionary / "The Kriolu wordlist every tool reads from." / `Browse →` → `/dictionary`; `MarketplaceIcon` / Marketplace / "Community glossary packs that merge into your drafts." / `Browse →` → `/marketplace`; `KTxekaIcon` / VS Code extension / "ALUPEC linting and quick fixes inside your editor." / `Install →` → the VS Code marketplace listing; `CliIcon` / papia CLI / "Lint and validate orthography from the terminal." / `<code>npm i -g @papia/text-cli</code>` (mono 12px on `bg-background-tertiary`, `radius: 4px`, padding 5px 9px, `overflow-x: auto`, `max-width: 100%`).
- [ ] External actions carry `target="_blank" rel="noopener noreferrer"`.

### FR-012: Docs + contribute band (`id="docs"`)

**Acceptance Criteria:**

- [ ] `bg-background-secondary`, `1px` top border, inner padding `clamp(48px,7vw,76px)` + gutter, two flex columns (`flex: 1 1 340px` / `flex: 1 1 320px`) with `gap: clamp(28px,5vw,56px)`.
- [ ] Left: `h2` "Learn it by doing" (`clamp(22px,2.6vw,28px)`/700/`-0.025em`), 16px/1.55 lead (`max-width: 46ch`), then three rows (`gap: 2px`), each `bg-background`, `radius-md`, padding 12px 14px, hover `bg-background-tertiary`, baseline-aligned mono 11px index (`foreground-faint`) + 14px/600 title (`foreground`).
- [ ] The three rows link to real articles: `01 Try Skrebe in 60 seconds` → `/docs/tutorial/try-skrebe-in-60-seconds`, `02 Translate your first document end-to-end` → `/docs/tutorial/translate-your-first-document`, `03 Set up your own API key (BYOK)` → `/docs/tutorial/setup-byok`.
- [ ] Right card: `1px border`, `radius-xl`, `bg-card`, padding `clamp(22px,3vw,28px)`; eyebrow `HELP US IMPROVE` (11px/700 uppercase 0.2em `foreground-faint`); `h3` "Kriolu é nos. Nu skrebe." (18px/700/`-0.015em`); 15px/1.55 body; secondary button `Suggest a fix` → GitHub issues + link `GitHub →` → the repo.

### FR-013: Docs hub — title block and search

**Acceptance Criteria:**

- [ ] Title block wraps, `align-items: flex-end`, space-between, `gap: 28px`, `margin-bottom: clamp(32px,5vw,52px)`; page padding `clamp(40px,6vw,72px)` top / `clamp(48px,7vw,80px)` bottom + gutter.
- [ ] `h1` "Skrebe Docs" at `clamp(32px,4.4vw,46px)`/800/`-0.04em`/`line-height: 1.02`; lead `clamp(16px,1.5vw,18px)`/1.5 `foreground-muted`, `max-width: 52ch`.
- [ ] Search field: `label` wrapper at `flex: 0 1 300px; min-width: 260px`, `1px border`, `radius-md`, `bg-background-secondary`, padding 9px 12px, `gap: 9px`; 16×16 lucide `Search` in `foreground-faint`; borderless transparent 14px input with placeholder "Search the docs"; trailing mono 11px `/` hint on `bg-background-tertiary`, `radius: 4px`, padding 2px 6px.
- [ ] `focus-within` → `border-color: var(--ring)` plus the app's standard `ring-2 ring-ring` treatment.
- [ ] **Live filter:** typing filters the docs index case-insensitively over title + description. Results replace the quadrant grid with a flat result list; each result shows title, description and its quadrant, and links to the article. A "N results" count is announced via a polite live region; an empty query restores the quadrants.
- [ ] Pressing `/` anywhere on the hub focuses the input (unless focus is already in a text field); `Escape` clears the query and blurs.
- [ ] Zero matches renders a plain "No articles match {query}." message — never a blank grid.

### FR-014: Docs hub — quadrants and article cards (audit P2-1)

**Acceptance Criteria:**

- [ ] Quadrant grid: `repeat(auto-fit, minmax(340px, 1fr))`, `gap: clamp(28px,4vw,48px)`; Tutorial, How-to, Reference, Explanation in that Diátaxis order.
- [ ] Each quadrant: header row with `h2` (20px/700/`-0.02em`) + mono 11px `foreground-faint` count ("4 articles" / "1 article"), a `1px` bottom border with 12px above and 14px below, a 14px/1.55 `foreground-muted` description, then cards at `gap: 10px`.
- [ ] **The anchor is the card:** `display: block`, `1px border`, `radius-lg`, `bg-card`, padding 16px 18px, `transition: border-color .15s ease, background .15s ease`; hover → `border-color: oklch(from var(--primary) l c h / 0.35)` + `bg-background-secondary`.
- [ ] Card inner: **`<h3>`** 14.5px/600 `text-foreground` (5px below) + `<p>` 13.5px/1.5 `foreground-muted`. **Descriptions are not truncated** — the existing `line-clamp-2` is removed.
- [ ] Resulting heading structure is **1 `h1` / 4 `h2` / 10 `h3`** (audit P2-1).
- [ ] Counts and content come from the existing docs index — no hard-coded article lists.

### FR-015: Docs hub — "New here" helper box

**Acceptance Criteria:**

- [ ] Rendered below the Explanation quadrant's cards, `margin-top: 18px`: `1px border`, `radius-lg`, `bg-background-secondary`, padding 16px 18px.
- [ ] Eyebrow `NEW HERE`, 13.5px/1.5 `foreground-muted` body "Start with the 60-second tour. It needs no account and no API key.", link "Try Skrebe in 60 seconds →" (13px/600) → `/docs/tutorial/try-skrebe-in-60-seconds`.
- [ ] Rendered only in the Explanation quadrant (it fills the grid's short fourth cell) and only while that quadrant holds exactly one article.

### FR-016: Docs article — two-column shell (audit P2-2)

**Acceptance Criteria:**

- [ ] Two-column flex with `flex-wrap: wrap` (**not** `wrap-reverse`), `gap: clamp(28px,4vw,56px)`, `align-items: flex-start`; page padding `clamp(28px,4vw,44px)` top / `clamp(48px,7vw,80px)` bottom + gutter; 1180px column.
- [ ] DOM order is `<article>` then `<nav>`.
- [ ] `<article>`: `flex: 1 1 560px; min-width: 300px; max-width: 720px` — the reading measure.
- [ ] `<nav aria-label="On this page">`: `flex: 0 1 210px; min-width: 190px; position: sticky; top: 80px; align-self: flex-start`; wraps **below** the article at narrow widths (no separate mobile ToC).

### FR-017: Docs article — header, breadcrumb, meta

**Acceptance Criteria:**

- [ ] Breadcrumb `nav` at 13px, wraps, `gap: 8px`: `Docs › {Quadrant} › {Title}`; links `foreground-muted`, trailing crumb `foreground-faint`, separators `aria-hidden`. Trailing crumb is not truncated.
- [ ] Meta row: quadrant tag chip (11px/600 `--primary` on `oklch(from var(--primary) l c h / 0.08)`, `radius: 5px`, padding 4px 9px) + 12.5px `foreground-faint` "Updated {Mon D, YYYY} · {N} min read".
- [ ] Read time is derived from the MDX body word count at 200 wpm, floored to a minimum of 1, and rendered server-side (no hydration mismatch).
- [ ] `h1` `clamp(30px,3.8vw,40px)`/800/`line-height: 1.08`/`-0.035em`/`text-wrap: pretty`; lead paragraph `clamp(16px,1.5vw,18px)`/1.55 `foreground-muted`, 32px below.
- [ ] The `updated` date keeps rendering inside a `<time datetime>` element.

### FR-018: MDX component restyle + P1 overflow fix

**Description:** The audit's only page-breaking bug plus the article's typographic contract.

**Acceptance Criteria:**

- [ ] **The fallback `<pre>` in `mdx-components.tsx` carries all four of `overflow-x: auto`, `white-space: pre-wrap`, `overflow-wrap: break-word`, `max-width: 100%`** — not just `CodeBlock` (audit P1-1).
- [ ] `extractCodeChild` is fixed so ` ```text ` fences reach the highlighted `CodeBlock` path; the `CodeBlock` wrapper carries the same four properties.
- [ ] `pre` visual spec: mono 13px/1.6, `text-foreground`, `bg-background-secondary`, `1px border`, `radius-lg`, padding 14px 16px.
- [ ] Section `h2`: 22px/700/`-0.02em` with **`scroll-margin-top: 80px`** so the sticky header never covers an anchored heading; ids keep coming from `headingTextToSlug`.
- [ ] Body copy 16px/1.65 `text-foreground`. Inline `code`: mono 13.5px on `bg-background-tertiary`, `radius: 4px`, padding 2px 5px.
- [ ] `Steps`: `<ol style="list-style:none">` with `gap: 22px`; each `<li>` a flex row with `gap: 16px` — an `aria-hidden` 24×24 numeral circle (`oklch(from var(--primary) l c h / 0.1)` background, `--primary` text, 12px/600, centered, `margin-top: 2px`, `flex: none`) and a content column that **must carry `min-width: 0`** (this is the mechanism behind the P1 overflow).
- [ ] `Kbd`: mono 12px, `bg-background-tertiary`, `1px border`, `radius: 4px`, padding 2px 6px.
- [ ] `Callout` (`<aside>`): `1px border` + `3px` left border, `radius-lg`, padding 16px 18px; title 13.5px/600, body 14px/1.6 `foreground-muted`. Three variants — info (`--primary` / `primary/0.04`), warning (`--warning` / `warning/0.06`), neutral (`--border-muted` / `bg-background-secondary`). Any icon is `aria-hidden`.
- [ ] Bullet lists: 16px/1.6, `padding-left: 20px`, `gap: 8–10px`.
- [ ] Existing `Callout` / `Kbd` / `Steps` MDX authoring props are unchanged — **no content file is edited**.

### FR-019: ToC rail with scroll-spy (audit P2-2)

**Acceptance Criteria:**

- [ ] Eyebrow `ON THIS PAGE` (11px/700 uppercase 0.2em `foreground-faint`), 12px below.
- [ ] Items in a column whose **container** carries `border-left: 1px solid var(--border)`; each link 13px/1.45, padding 6px 12px, `border-left: 2px solid transparent`, `margin-left: -1px` so the active marker overlaps the rail.
- [ ] Headings come from the article's `h2` ids, derived from the raw MDX server-side with the same `headingTextToSlug` the renderer uses — the ids always match.
- [ ] Active item: `color: var(--foreground)` + `border-left-color: var(--primary)` + `aria-current="location"`. Inactive: `foreground-muted`, hover → `foreground`.
- [ ] Active state is driven by an `IntersectionObserver` over the `h2[id]` elements with `rootMargin` ≈ `-80px 0px -70% 0px`; the observer is torn down on unmount.
- [ ] Below a `1px` top border (`margin-top: 18px; padding-top: 14px`): "Edit this page" (→ the article's GitHub source URL, new tab) and "Suggest a fix" (→ GitHub issues, new tab), both 12.5px `foreground-muted` → `foreground`.
- [ ] An article with no `h2` renders no rail at all (article then occupies the full measure) rather than an empty bordered column.

### FR-020: Next-article card

**Acceptance Criteria:**

- [ ] At the end of the article: full-width anchor, `1px border`, `radius-lg`, `bg-card`, padding 16px 18px, space-between, `gap: 16px`.
- [ ] Left stack: 11.5px `foreground-faint` "Next" + 14.5px/600 `foreground` title. Right: `→` in `foreground-faint` (`aria-hidden`).
- [ ] Hover follows the card rule: `border-color: primary/35` + `bg-background-secondary`.
- [ ] Target comes from the existing `getNeighbors` (`next` within the quadrant); the card is omitted when there is no next article.

### FR-021: Interaction, hover and focus contract

**Acceptance Criteria:**

- [ ] All hover transitions are 150ms `ease`.
- [ ] Cards: `border-color` → `primary/30`–`/35`, `shadow-sm` → `shadow-md`; background barely moves. List rows: `bg-background` → `bg-background-tertiary`. Text links/nav: `foreground-muted` → `foreground`. `--primary` links → `--primary-hover`. Primary buttons: `--primary` → `--primary-hover`, press `active:scale-[0.98]`.
- [ ] Every interactive element shows a 2px `--ring` focus ring with 2px offset via the existing `focus-visible:ring-2 ring-ring ring-offset-2` utility. **Never color alone.**
- [ ] The prototype's `Hub`/`Article` segmented control is **not built** (two routes).
- [ ] Every link and button resolves to a real destination — **no `#main` placeholder ships**.

### FR-022: Responsive integrity (audit P1 regression test)

**Acceptance Criteria:**

- [ ] Nothing overflows horizontally on any of the three surfaces between **320px and 1440px**.
- [ ] `document.documentElement.scrollWidth === document.documentElement.clientWidth` verified at **390px** on `/`, `/docs`, and `/docs/tutorial/try-skrebe-in-60-seconds` — in **both** light and dark mode.
- [ ] Fluid values are expressed either as `clamp()` (arbitrary properties) or the nearest Tailwind `sm:`/`md:`/`lg:` steps; either is acceptable as long as nothing overflows.

### FR-023: Test and regression coverage

**Acceptance Criteria:**

- [ ] `ToolGrid.test.tsx` is rewritten: its current assertion (every card emits a non-empty rotate/translate `transform`) is false by design after P2-3, so it is replaced with assertions on the tiered structure (2 featured cards, 4 supporting rows) and on the **absence** of any rotation transform.
- [ ] A test asserts the fallback `<pre>` path carries the four overflow properties, and that a ` ```text ` fence reaches the highlighted `CodeBlock` (P1-1 regression guard).
- [ ] A test asserts the hub's heading structure (1 `h1` / 4 `h2` / 10 `h3`) and that card descriptions are not truncated.
- [ ] A test asserts the docs search filters by title and description and renders a no-results message.
- [ ] A test asserts the ToC rail derives the same ids `headingTextToSlug` produces, and renders nothing when the article has no `h2`.
- [ ] `pnpm -C packages/skrebe-web test`, `pnpm lint`, and `pnpm build:web` all pass.
- [ ] Per project convention: **no hard wall-clock budgets** in the new unit tests.

---

## Constraints

| Constraint                      | Detail                                                                                                                                                                                                                                                             |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Design fidelity**             | High. Colors, type, spacing, radii, motion timings and copy are final. Where a prototype value disagrees with `globals.css`, `globals.css` wins.                                                                                                                   |
| **No new tokens**               | Every value maps to an existing token. Low-alpha tints use the codebase's relative-color pattern `oklch(from var(--primary) l c h / …)`.                                                                                                                           |
| **Never hard-code a radius**    | The Kabuverdianu brand theme raises `--radius` to 10px; all radii go through `--radius*`.                                                                                                                                                                          |
| **No raster images**            | No photography, no hero screenshot. `skrebe-demo.png` stops being referenced. Panu di Terra is **not** used on these surfaces.                                                                                                                                     |
| **Icons**                       | The six product marks are the existing React components in `src/components/icons/`; all other iconography is `lucide-react` (`Sun`, `Moon`, `Search`) at stroke 1.8–2, round caps, `currentColor`. Flag bars are three flex divs at `flex: 4/1/1`, never an image. |
| **Copy voice**                  | Per `docs/skrebe/10-product/branding.md`: sentence case, no emoji, warm verbs over nouns, periods in taglines but never in buttons, em dashes over colons, Kriolu phrase first.                                                                                    |
| **Static pages**                | No data fetching beyond the existing MDX pipeline and docs index. State is limited to theme (app-wide, existing), active ToC heading (read-only), and the hub's search query.                                                                                      |
| **Existing behavior preserved** | The landing page keeps its signed-in `redirect("/skrebe")` behind the `isLocalMode()` guard; docs routes keep `generateStaticParams` and their metadata.                                                                                                           |
| **Accessibility**               | WCAG 2.1 AA. Skip link first, correct heading order, `aria-hidden` on all decorative marks, `aria-current="location"` on the active ToC item, `aria-label` on the nav and theme toggle.                                                                            |
| **Scope boundary**              | Only `/`, `/docs`, and the article template. Application routes (`/skrebe`, `/papia`, `/dictionary`, `/glossary`, `/settings`, `/marketplace`) are untouched. `/docs/[quadrant]` (the quadrant index route) is out of scope beyond inheriting the shared shell.    |
| **Font loading blast radius**   | `next/font` lands in the **root** layout, so app routes inherit the same fonts. Self-hosted, `display: swap`, no external request — but this is the one change that reaches beyond the marketing surface.                                                          |
| **No content edits**            | The 10 `.mdx` files are not modified. Their front-matter already matches the prototype's titles and descriptions.                                                                                                                                                  |

## Assumptions

1. The article counts in the design (4/3/2/1) reflect today's content; the "New here" box is conditional so a future eleventh article degrades gracefully.
2. "Updated Jun 4, 2026 · 4 min read" in the prototype is illustrative — real values come from front-matter and the word count.
3. "Edit this page" points at `https://github.com/deznode/papia-studio/blob/main/packages/skrebe-web/content/docs/{quadrant}/{slug}.mdx`.
4. `--shadow-sm` / `--shadow-md` are satisfied by Tailwind's built-in `shadow-sm` / `shadow-md` utilities (no such custom tokens exist in `globals.css`, and the audit found no drift).
5. The stray `color:var(--foreground)   ` whitespace in the prototype's second evidence block is a typo, not a token — the intent (full-strength foreground for the Kriolu output) is honored.
