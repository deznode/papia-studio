# Task Breakdown — 063 Landing + Docs Redesign

**Spec:** `arkhe/specs/063-landing-docs-redesign/`
**Created:** 2026-07-29
**Total:** 22 tasks · 5 waves · ~46h estimated

All paths are relative to `packages/skrebe-web/` unless stated otherwise.
Design reference: `.claude-design/design_handoff_landing_and_docs/` (README normative).

---

## Dependency Diagram

```mermaid
graph LR
  subgraph W1[Wave 1 — Foundation]
    T01[T-01: Fonts]
    T02[T-02: Motion]
    T03[T-03: Primitives]
    T04[T-04: Docs utils]
  end
  subgraph W2[Wave 2 — Shell]
    T05[T-05: SkipLink + layout]
    T06[T-06: Header]
    T07[T-07: Footer]
  end
  subgraph W3[Wave 3 — Landing]
    T08[T-08: Hero]
    T09[T-09: OrthographyCard]
    T10[T-10: VerbStrip]
    T11[T-11: HowItWorks]
    T12[T-12: StudioGrid]
    T13[T-13: DocsBand]
    T14[T-14: Compose + cleanup]
  end
  subgraph W4[Wave 4 — Docs]
    T15[T-15: Hub quadrants]
    T16[T-16: Search shell]
    T17[T-17: ToC rail]
    T18[T-18: Article shell]
    T19[T-19: MDX + P1 fix]
    T20[T-20: Callout/Kbd/Steps]
  end
  subgraph W5[Wave 5 — Verification]
    T21[T-21: Responsive + a11y]
    T22[T-22: Quality gates]
  end

  T03 --> T06
  T03 --> T07
  T01 --> T06
  T02 --> T09
  T03 --> T08
  T03 --> T11
  T03 --> T12
  T03 --> T13
  T02 --> T12
  T06 --> T08
  T07 --> T08
  T05 --> T08
  T08 --> T14
  T09 --> T14
  T10 --> T14
  T11 --> T14
  T12 --> T14
  T13 --> T14
  T03 --> T15
  T04 --> T17
  T04 --> T18
  T15 --> T16
  T17 --> T18
  T19 --> T18
  T20 --> T18
  T14 --> T21
  T18 --> T21
  T16 --> T21
  T21 --> T22
```

---

## Summary

| Wave | Tasks       | Effort | Theme                                                 | Parallel with |
| ---- | ----------- | ------ | ----------------------------------------------------- | ------------- |
| 1    | T-01 … T-04 | ~10h   | Foundation: fonts, motion, primitives, docs utilities | —             |
| 2    | T-05 … T-07 | ~5h    | Shared shell: skip link, header, footer               | —             |
| 3    | T-08 … T-14 | ~17h   | Landing page                                          | Wave 4        |
| 4    | T-15 … T-20 | ~19h   | Docs hub + article + MDX (incl. audit P1 fix)         | Wave 3        |
| 5    | T-21 … T-22 | ~5h    | Responsive / a11y verification + quality gates        | —             |

---

# Wave 1 — Foundation

## T-01: Load Inter + JetBrains Mono and define type tokens

**Type**: feature · **Priority**: P1 · **Effort**: M · **Dependencies**: none · **Wave**: 1
**Files**: `src/app/layout.tsx`, `src/app/globals.css`
**Requirement**: FR-004
**Status**: COMPLETED

### Description

`--font-sans` / `--font-mono` do not exist, and Inter is named in `body` without ever being loaded.
Load both families via `next/font/google` and make the tokens real.

### Acceptance Criteria

- [ ] `Inter` (400–800) and `JetBrains_Mono` (400, 500) imported from `next/font/google` with `display: "swap"` and `variable: "--font-sans"` / `"--font-mono"`.
- [ ] Both variable classes applied to `<html>`; `suppressHydrationWarning` retained.
- [ ] `globals.css` maps `--font-sans` / `--font-mono` into `@theme` so `font-sans` / `font-mono` utilities resolve to them, with system stacks as the fallback chain.
- [ ] `body`'s hard-coded `"Inter", -apple-system, …` stack replaced by the token.
- [ ] No external font request at runtime.

### Technical Notes

`next/font` self-hosts, so nothing hits fonts.googleapis.com. This is the one change that reaches app
routes — verify `/skrebe` and `/papia` still look right (covered by T-22).

### Verification

```bash
pnpm -C packages/skrebe-web build 2>&1 | tail -5 && \
  grep -c "font-sans\|font-mono" packages/skrebe-web/src/app/globals.css
```

**Expected:** build succeeds; both tokens present in `@theme`.

---

## T-02: Motion primitives — keyframes, reduced motion, smooth scroll

**Type**: feature · **Priority**: P1 · **Effort**: S · **Dependencies**: none · **Wave**: 1
**Files**: `src/app/globals.css`
**Requirement**: FR-005
**Status**: COMPLETED

### Description

Add the three (and only three) animations the design uses, plus the reduced-motion guard.

### Acceptance Criteria

- [ ] `ps-cyc`, `ps-strike`, `ps-wave` keyframes match the handoff values verbatim.
- [ ] `html { scroll-behavior: smooth }` set.
- [ ] `@media (prefers-reduced-motion: reduce)` disables all three **and** pins `.ps-pane:first-child` visible (`opacity: 1; transform: none`) and `.ps-strike` fully wiped (`clip-path: inset(0 0 0 0)`).
- [ ] No other animation is introduced.

### Technical Notes

Keyframes must be global — this is the only new global CSS the plan allows. The reduced-motion
fallback is what keeps `OrthographyCard` a server component (no `useReducedMotion` hook).

### Verification

```bash
grep -c "ps-cyc\|ps-strike\|ps-wave" packages/skrebe-web/src/app/globals.css
```

**Expected:** ≥ 6 (3 definitions + reduced-motion references).

---

## T-03: Marketing primitives

**Type**: feature · **Priority**: P1 · **Effort**: M · **Dependencies**: none · **Wave**: 1
**Files**: `src/components/marketing/primitives/{Eyebrow,HoverCard,Chip,EvidenceBlock,HairlineGrid,CtaLink}.tsx`
**Requirement**: FR-021 (and consumed by FR-006 … FR-015)
**Status**: COMPLETED

### Description

Extract the six idioms the design repeats, per the approved architecture.

### Acceptance Criteria

- [ ] `Eyebrow` — 11px/700 uppercase `tracking-[0.2em]` `text-foreground-faint`; accepts `className`.
- [ ] `HoverCard` — `rounded-xl border border-border bg-card`, optional `shadow-sm`, `transition-[border-color,box-shadow] duration-150 ease-out`, hover → `border-primary/35` + `shadow-md`; renders as `div` or, via `asChild`/`as`, an anchor (the docs article card is an anchor).
- [ ] `Chip` — variants `flagship` (mono 10px `--primary` on `primary/8`, `rounded-[4px]`, 3px 7px), `audience` (11px/600 `foreground-muted` on `bg-background-tertiary`, `rounded-[5px]`, 4px 9px), `quadrant` (11px/600 `--primary` on `primary/8`, `rounded-[5px]`, 4px 9px).
- [ ] `EvidenceBlock` — mono 12px/1.7 on `bg-background-tertiary`, `rounded-md`, padding 12px 14px, `overflow-x-auto`, `max-w-full`; `tone` prop selects `foreground-muted` (source) or `foreground` (output).
- [ ] `HairlineGrid` — `gap-px` over a `bg-border` background with `overflow-hidden` + `rounded-lg` + `border`, `grid-cols-[repeat(auto-fit,minmax(250px,1fr))]`; plus a `HairlineRows` export for the bordered row stack that puts a border on every child **except the last**.
- [ ] `CtaLink` — `primary` | `secondary` | `text` variants at `sm` (13px/600, 7px 14px) / `md` (14px/600, 10px 18px) / `lg` (15px/600, 13px 24px); primary hovers to `--primary-hover` with `active:scale-[0.98]`; all carry `focus-visible:ring-2 ring-ring ring-offset-2`; renders `Link` for internal hrefs and `a` + `target="_blank" rel="noopener noreferrer"` for external.
- [ ] Every radius uses `rounded-md/lg/xl` (resolving from `--radius`) except the design's literal 4px/5px chip radii.

### Technical Notes

Mirror the composition style of the six shared primitives in `components/ui/` (spec 052 / ADR-0026).
These are all server components — no `"use client"`.

### Verification

```bash
ls packages/skrebe-web/src/components/marketing/primitives/ | wc -l
```

**Expected:** 6 files.

---

## T-04: Docs utilities — headings, reading time, GitHub links

**Type**: feature · **Priority**: P1 · **Effort**: M · **Dependencies**: none · **Wave**: 1
**Files**: `src/lib/docs/{headings,reading-time,links,markdown-scan}.ts`, `src/lib/docs/__tests__/{headings,reading-time}.test.ts`
**Requirement**: FR-017, FR-019
**Status**: COMPLETED

> **As built:** `markdown-scan.ts` was added beyond the planned file list — see
> the Wave 1 confession for T-04.

### Description

Server-side helpers the article route needs: ToC headings, read time, and GitHub URLs.

### Acceptance Criteria

- [ ] `extractH2Headings(rawMdx): { id: string; text: string }[]` — matches ATX `## ` headings at line start, **skips fenced code blocks** (a `## ` inside ` ` ```is not a heading), and derives ids via the **existing**`headingTextToSlug`so they match the rendered`h2` ids exactly.
- [ ] `extractH2Headings` strips inline markdown from the label (`` `code` ``, `**bold**`, `[link](url)` → link text).
- [ ] `estimateReadingTime(rawMdx): number` — words at 200 wpm, `Math.max(1, Math.round(...))`, excluding front-matter and code fences.
- [ ] `links.ts` exports `REPO_URL`, `ISSUES_URL`, and `docEditUrl(quadrant, slug)` → `{REPO_URL}/blob/main/packages/skrebe-web/content/docs/{quadrant}/{slug}.mdx`.
- [ ] Unit tests cover: heading inside a code fence ignored; inline markdown stripped; ids match `headingTextToSlug`; zero headings → `[]`; short doc → 1 min.

### Technical Notes

Reusing `headingTextToSlug` is load-bearing — it is the only thing preventing rail-href / heading-id
drift. Do not reimplement slugification.

### Verification

```bash
pnpm -C packages/skrebe-web vitest run src/lib/docs/__tests__/headings.test.ts src/lib/docs/__tests__/reading-time.test.ts
```

**Expected:** all pass.

---

# Wave 2 — Shared shell

## T-05: Skip link + marketing layout

**Type**: feature · **Priority**: P1 · **Effort**: S · **Dependencies**: T-03 · **Wave**: 2
**Files**: `src/components/marketing/SkipLink.tsx`, `src/app/(marketing)/layout.tsx`
**Requirement**: FR-002
**Status**: COMPLETED

### Description

Add the audit's missing skip-to-content link and give `<main>` its anchor id.

### Acceptance Criteria

- [ ] `SkipLink` is the first focusable element in the marketing layout, before the header.
- [ ] `left: -9999px` until `:focus`, then `left: 16px; top: 8px; z-50+`, `bg-primary text-primary-foreground`, padding 8px 14px, `rounded-md`, 13px/600.
- [ ] Targets `#main`; layout renders `<main id="main" className="flex-1">`.
- [ ] Tabbing from page load reaches it first on both `/` and `/docs`.

### Verification

```bash
grep -n "SkipLink\|id=\"main\"" "packages/skrebe-web/src/app/(marketing)/layout.tsx"
```

**Expected:** both present, SkipLink before MarketingHeader.

---

## T-06: MarketingHeader

**Type**: refactor · **Priority**: P1 · **Effort**: M · **Dependencies**: T-01, T-03 · **Wave**: 2
**Files**: `src/components/marketing/MarketingHeader.tsx`, `src/components/marketing/__tests__/MarketingHeader.test.tsx`, `src/components/ThemeToggle.tsx`
**Requirement**: FR-001, FR-003
**Status**: COMPLETED

> **As built:** `src/components/ThemeToggle.tsx` was extended (not forked) per this
> task's Technical Notes — see the Wave 2 confession for T-06.

### Description

Restyle the header to the handoff spec and add the nav + theme toggle it currently lacks.

### Acceptance Criteria

- [ ] Sticky, `z-40`, `h-14`, `border-b border-border`, `bg-background/75` + `backdrop-blur-[10px]`, retaining the existing `supports-[backdrop-filter]` fallback; gutter `clamp(16px,4vw,40px)`.
- [ ] Left: `SkrebeIcon` 24×24 + "Papia Studio" 15px/700 `tracking-[-0.01em]` `whitespace-nowrap`, linking to `/`.
- [ ] Right, `gap: clamp(10px,2vw,20px)`: `Tools` → `/#tools`, `How it works` → `/#how`, `Docs` → `/docs` at 14px `foreground-muted` → `foreground`; then the theme toggle; then primary CTA `Open Skrebe` → `/skrebe` (13px/600, 7px 14px, `whitespace-nowrap`).
- [ ] Theme toggle: 32×32, `border border-border`, `rounded-md`, `text-foreground-muted` → `foreground` + `bg-background-tertiary` on hover, 16×16 lucide `Sun` when dark / `Moon` when light at stroke 1.8, `aria-label`/`title` = "Switch to light mode" / "Switch to dark mode".
- [ ] The existing `GithubIcon` link is dropped from the header (the design's header has no GitHub link; the footer keeps one).
- [ ] Header remains a **server** component; `ThemeToggle` is the only client child.
- [ ] Test asserts the three nav links + their hrefs, the CTA label `Open Skrebe`, and the toggle's accessible name.

### Technical Notes

Absolute hrefs (`/#tools`) rather than `usePathname()` — the App Router handles hash navigation on
the current route, which keeps the header server-rendered. The existing `ThemeToggle` needs a
`className` pass-through for the 32×32 bordered square (it currently ships a borderless `p-1.5`
variant); extend it rather than forking it.

### Verification

```bash
pnpm -C packages/skrebe-web vitest run src/components/marketing/__tests__/MarketingHeader.test.tsx
```

**Expected:** all pass.

---

## T-07: Footer

**Type**: refactor · **Priority**: P2 · **Effort**: S · **Dependencies**: T-03 · **Wave**: 2
**Files**: `src/components/marketing/Footer.tsx`
**Requirement**: FR-001
**Status**: COMPLETED

### Acceptance Criteria

- [ ] 4px 4:1:1 flag bar, full width and flush — no radius, no container padding, above the content row. Reuses `FlagBar` with a height override.
- [ ] Content row: 1180px, padding `26px` + `clamp(20px,4vw,40px)`, wraps, space-between, `gap: 16px`.
- [ ] `© {currentYear} Papia Studio` at 13px `foreground-faint`.
- [ ] Links `Docs` → `/docs`, `Tools` → `/#tools`, `GitHub` → repo (new tab) at 13px `foreground-muted` → `foreground`, `gap: 18px`. The icon-only GitHub link becomes a text link.
- [ ] Flag colors appear only in the flag bar.

### Verification

```bash
grep -n "FlagBar\|Tools\|GitHub" packages/skrebe-web/src/components/marketing/Footer.tsx
```

**Expected:** flag bar + 3 text links present.

---

# Wave 3 — Landing page

## T-08: Hero left column

**Type**: refactor · **Priority**: P1 · **Effort**: M · **Dependencies**: T-03, T-05, T-06, T-07 · **Wave**: 3
**Files**: `src/components/marketing/Hero.tsx`, `src/components/marketing/content.ts`
**Requirement**: FR-006
**Status**: COMPLETED

### Description

Rewrite the hero. **Deletes the `skrebe-demo.png` screenshot** (audit P3 ×2: not dark-aware, missing
LCP `priority`) and the centered wordmark layout.

### Acceptance Criteria

- [ ] Two-column flex, wraps to one; `gap: clamp(32px,5vw,56px)`; padding `clamp(48px,8vw,88px)` / `clamp(40px,6vw,72px)` + gutter; `items-center`; 1180px column. Left column `flex-[1_1_420px] min-w-[300px]`.
- [ ] Eyebrow row: 72×3px 4:1:1 flag bar (`rounded-[1px] overflow-hidden`) + `Eyebrow` "Kabuverdianu · ALUPEC"; `gap: 12px`, 22px below.
- [ ] `h1` "Bu ta papia." `<br>` "Nu ta skrebe." — `clamp(38px,5.4vw,60px)`, weight 800, `leading-none`, `tracking-[-0.045em]`, `text-wrap: balance`; 18px below.
- [ ] Lead `clamp(16px,1.5vw,18px)`/1.55 `foreground-muted`, `max-w-[46ch]`, `text-wrap: pretty`, copy verbatim; 30px below.
- [ ] CTA row (`gap: 14px`, wraps): `CtaLink` primary `lg` "Open Skrebe" → `/skrebe` + `CtaLink` text "See how the linter works →" → `/#how`; 22px below.
- [ ] Reassurance line 13px `foreground-faint`: "No account. No API key. Your text stays in your browser."
- [ ] `/images/skrebe-demo.png` is no longer referenced anywhere in `src/`.
- [ ] All copy lives in `content.ts`, not inline in JSX.

### Verification

```bash
! grep -rn "skrebe-demo" packages/skrebe-web/src/ && echo "screenshot removed"
```

**Expected:** `screenshot removed`.

---

## T-09: OrthographyCard

**Type**: feature · **Priority**: P1 · **Effort**: M · **Dependencies**: T-02, T-03 · **Wave**: 3
**Files**: `src/components/marketing/OrthographyCard.tsx`, `src/components/marketing/__tests__/OrthographyCard.test.tsx`
**Requirement**: FR-007
**Status**: COMPLETED

### Description

The hero's entire visual — the animated respelling card that replaces the screenshot.

### Acceptance Criteria

- [ ] Card `flex-[1_1_400px] min-w-[300px]`, `border border-border`, `rounded-xl`, `bg-background-secondary`, padding `clamp(20px,3vw,30px)`, `overflow-hidden`.
- [ ] Header row 11px mono `foreground-faint`, space-between: "as printed → as spoken" / "4 rules"; 20px below.
- [ ] Stage `relative h-[150px]`; four `absolute inset-0` panes, each `.ps-pane opacity-0`, `animation: ps-cyc 14s ease-in-out infinite` at delays `0s / 3.5s / 7s / 10.5s`.
- [ ] Each pane: printed spelling in mono `clamp(24px,2.6vw,30px)` `foreground-faint` `relative inline-block`, with a `.ps-strike` 2px `bg-destructive` bar at `top-[52%] -left-0.5 -right-0.5` animated `ps-strike 14s ease-in-out infinite` at the **same delay**; ALUPEC form `clamp(34px,4vw,46px)`/700/`tracking-[-0.03em]` `mt-2`; rule 13px `foreground-muted` `mt-2.5` with letters in mono.
- [ ] The four pairs exactly as specified: `chuva`→txuba, `coração`→korason, `peixe`→pexi, `obrigado`→obrigadu, with the handoff's rule strings.
- [ ] Footer above a `border-t border-border`, `mt-[22px] pt-4`, space-between, wraps: "Skrebe underlines all four as you type." (12px `foreground-faint`) / "The ALUPEC rules →" (12px/600) → `/dictionary`.
- [ ] Remains a **server** component; the delay is emitted as an inline `animationDelay` style (Tailwind's JIT cannot scan values from a JS array — same constraint the old `ToolGrid` documented).
- [ ] Test asserts: 4 panes rendered, all 8 word forms present, the 4 rule strings present, each pane carries its expected `animation-delay`, and the ALUPEC link points at `/dictionary`.

### Technical Notes

The static reduced-motion state comes from T-02's CSS, not from JS — verify by toggling
`prefers-reduced-motion` in devtools that pane 1 is legible and the strike is fully drawn.

### Verification

```bash
pnpm -C packages/skrebe-web vitest run src/components/marketing/__tests__/OrthographyCard.test.tsx
```

**Expected:** all pass.

---

## T-10: Three-verb strip

**Type**: feature · **Priority**: P2 · **Effort**: S · **Dependencies**: T-03 · **Wave**: 3
**Files**: `src/components/marketing/VerbStrip.tsx`, `src/components/marketing/content.ts`
**Requirement**: FR-008
**Status**: COMPLETED

### Acceptance Criteria

- [ ] Uses `HairlineGrid` (`minmax(250px,1fr)`, `gap-px` over `bg-border`, `border`, `rounded-lg`, `overflow-hidden`).
- [ ] Each cell `bg-background`, padding 24px 26px, `gap: 7px`: `Eyebrow` → verb 18px/600 `tracking-[-0.015em]` → 14px/1.55 `foreground-muted`.
- [ ] Three cells verbatim: PAPIA/Talk, SKREBE/Write, DICTIONARY/Look up with the handoff's lines.
- [ ] Section padding `0 gutter clamp(48px,7vw,80px)`, 1180px column.

---

## T-11: "How it works" band

**Type**: feature · **Priority**: P2 · **Effort**: M · **Dependencies**: T-03 · **Wave**: 3
**Files**: `src/components/marketing/HowItWorks.tsx`, `src/components/marketing/content.ts`
**Requirement**: FR-009
**Status**: COMPLETED

### Acceptance Criteria

- [ ] Full-bleed band `bg-background-secondary` with `border-t` **and** `border-b`; inner 1180px column, padding `clamp(48px,7vw,76px)` + gutter; `id="how"`.
- [ ] `h2` "Three steps, one paragraph at a time" `clamp(24px,3vw,30px)`/700/`tracking-[-0.025em]`; sub 16px/1.55 `foreground-muted` `max-w-[56ch]`.
- [ ] Three cards `grid-cols-[repeat(auto-fit,minmax(280px,1fr))]`, `gap: clamp(16px,2.5vw,24px)`; each `border rounded-xl bg-card` padding 26px `gap: 12px`: mono 12px step number `foreground-faint` → 17px/600 title → 14px/1.55 body.
- [ ] Cards 1–2 use `EvidenceBlock` with `tone="muted"` and `tone="foreground"` respectively (English source vs Kriolu output).
- [ ] Card 3 renders two severity rows: 6px dot + 12.5px/1.45 text — `bg-warning` dot with "`seis` · glossary prefers `sais`" (both tokens mono `foreground`), `bg-success` dot with "No forbidden characters".
- [ ] All copy verbatim from the handoff.

---

## T-12: The studio — tiered tool grid

**Type**: refactor · **Priority**: P1 · **Effort**: L · **Dependencies**: T-02, T-03 · **Wave**: 3
**Files**: `src/components/marketing/{StudioGrid,FeaturedToolCard,SupportingToolRow,Waveform,tools}.tsx|.ts`, `src/components/marketing/__tests__/StudioGrid.test.tsx`
**Requirement**: FR-010, FR-011
**Status**: COMPLETED

### Description

Replace the flat 6-card scattered grid with the tiered layout. **Removes the scattered-sticker
rotation entirely** (audit P2-3).

### Acceptance Criteria

- [ ] `tools.ts` restructured with a `tier: "featured" | "supporting"` discriminator, the handoff's new copy, per-tool action labels, and `Mark` pointing at the existing icon components (`SkrebeIcon`, `SonuMark`, `DictionaryIcon`, `MarketplaceIcon`, `KTxekaIcon`, `CliIcon`).
- [ ] Section `id="tools"`, 1180px, padding `clamp(48px,7vw,80px)` + gutter; header row wraps/space-between/baseline: `h2` "The studio" + 13px `foreground-faint` "Six tools. Two do the work, four support them."; `mb: clamp(24px,3vw,34px)`.
- [ ] Featured row flex, `gap: clamp(16px,2.5vw,20px)`, wraps: Skrebe `flex-[1.3_1_380px]`, Papia ASR `flex-[1_1_320px]`; both via `HoverCard` with `shadow-sm` → `shadow-md` and `border-primary/35` on hover, padding `clamp(22px,3vw,28px)`, column flex.
- [ ] Skrebe card: 34×34 `SkrebeIcon` + `h3` 19px/700/`tracking-[-0.015em]` + `Chip variant="flagship"` FLAGSHIP; body 15px/1.55 `max-w-[46ch]`; `Chip variant="audience"` ×2 (Translators, Diaspora); footer `mt-auto`: `CtaLink primary md` "Start writing" → `/skrebe` + text link "60-second tour →" → `/docs/tutorial/try-skrebe-in-60-seconds`.
- [ ] Papia ASR card: 34×34 `SonuMark` + `h3` "Papia ASR"; body; `Waveform`; footer `CtaLink secondary md` "Start talking" → `/papia` (`self-start`) + mono 12px `foreground-faint` "Space or Enter to record · Esc to cancel".
- [ ] `Waveform`: 6 bars, `w-[3px] h-full rounded-[2px] origin-bottom` in a 32px row with `gap: 3px`; **bar 4 `bg-accent`**, others `bg-primary`; `ps-wave 1.4s ease-in-out infinite` at `0/.18/.36/.54/.72/.9s` via inline `animationDelay`; `aria-hidden`.
- [ ] Supporting rows: one `border rounded-xl overflow-hidden` container; four rows via `HairlineRows` (border on all but the last); each flex/wraps/`gap: 14px`/padding 16px 20px/`bg-background`/`transition-colors duration-150`/hover `bg-background-tertiary`; 24×24 icon · `h3` 15px/600 `min-w-[150px]` · 14px `foreground-muted` at `flex-[1_1_220px]` · trailing action.
- [ ] Rows in order: Dictionary `Browse →` `/dictionary`; Marketplace `Browse →` `/marketplace`; VS Code extension `Install →` marketplace listing (new tab); papia CLI → `<code>npm i -g @papia/text-cli</code>` (mono 12px, `bg-background-tertiary`, `rounded-[4px]`, 5px 9px, `overflow-x-auto max-w-full`).
- [ ] External links carry `target="_blank" rel="noopener noreferrer"`.
- [ ] **No element carries a `rotate` or scatter `translate` transform.**
- [ ] Test asserts: 2 featured cards, 4 supporting rows, the `FLAGSHIP` chip, the three distinct CTA labels, and that no rendered element has a rotate transform.

### Technical Notes

This task supersedes `ToolGrid.tsx` and `ToolCard.tsx`; their deletion happens in T-14 so the landing
page never references a missing module mid-wave.

### Verification

```bash
pnpm -C packages/skrebe-web vitest run src/components/marketing/__tests__/StudioGrid.test.tsx
```

**Expected:** all pass.

---

## T-13: Docs + contribute band

**Type**: feature · **Priority**: P2 · **Effort**: M · **Dependencies**: T-03 · **Wave**: 3
**Files**: `src/components/marketing/DocsBand.tsx`, `src/components/marketing/content.ts`
**Requirement**: FR-012
**Status**: COMPLETED

### Acceptance Criteria

- [ ] `id="docs"`, `bg-background-secondary`, `border-t`; inner 1180px, padding `clamp(48px,7vw,76px)` + gutter; two flex columns `flex-[1_1_340px]` / `flex-[1_1_320px]`, `gap: clamp(28px,5vw,56px)`, wraps.
- [ ] Left: `h2` "Learn it by doing" `clamp(22px,2.6vw,28px)`/700/`tracking-[-0.025em]`; 16px/1.55 lead `max-w-[46ch]`; three rows `gap: 2px`, each `bg-background rounded-md` padding 12px 14px hover `bg-background-tertiary`, baseline flex `gap: 12px`: mono 11px index `foreground-faint` + 14px/600 title `foreground`.
- [ ] The three rows link to the **real** articles: `/docs/tutorial/try-skrebe-in-60-seconds`, `/docs/tutorial/translate-your-first-document`, `/docs/tutorial/setup-byok`.
- [ ] Right card `border rounded-xl bg-card` padding `clamp(22px,3vw,28px)`: `Eyebrow` HELP US IMPROVE; `h3` "Kriolu é nos. Nu skrebe." 18px/700/`tracking-[-0.015em]`; 15px/1.55 body; `CtaLink secondary md` "Suggest a fix" → GitHub issues (new tab) + text link "GitHub →" → repo (new tab).

---

## T-14: Compose the landing page and retire the old grid

**Type**: refactor · **Priority**: P1 · **Effort**: S · **Dependencies**: T-08, T-09, T-10, T-11, T-12, T-13 · **Wave**: 3
**Files**: `src/app/(marketing)/page.tsx`, delete `src/components/marketing/{ToolGrid,ToolCard}.tsx` and `src/components/marketing/__tests__/ToolGrid.test.tsx`
**Requirement**: FR-023
**Status**: COMPLETED

### Acceptance Criteria

- [ ] Page renders, in order: `Hero`, `VerbStrip`, `HowItWorks`, `StudioGrid`, `DocsBand`.
- [ ] The existing signed-in `redirect("/skrebe")` behind `isLocalMode()` is preserved unchanged.
- [ ] Existing `metadata` / OpenGraph block preserved.
- [ ] `ToolGrid.tsx`, `ToolCard.tsx` and `__tests__/ToolGrid.test.tsx` deleted; nothing imports them.
- [ ] `pnpm build:web` succeeds.

### Technical Notes

The deleted test's only assertion — every card emits a non-empty rotate/translate transform — is
false by design after P2-3; `StudioGrid.test.tsx` (T-12) replaces it.

### Verification

```bash
! grep -rn "ToolGrid\|ToolCard" packages/skrebe-web/src/ && pnpm -C packages/skrebe-web build 2>&1 | tail -3
```

**Expected:** no references; build succeeds.

---

# Wave 4 — Docs hub + article

## T-15: Docs hub — quadrants, article cards, New here box

**Type**: refactor · **Priority**: P1 · **Effort**: M · **Dependencies**: T-03 · **Wave**: 4
**Files**: `src/app/(marketing)/docs/page.tsx`, `src/components/marketing/docs/{QuadrantSection,ArticleCard,NewHereBox}.tsx`, `src/components/marketing/docs/__tests__/DocsHub.test.tsx`
**Requirement**: FR-013 (title block), FR-014, FR-015
**Status**: COMPLETED

### Description

Rebuild the hub body. Fixes audit P2-1 (card titles weren't headings) and removes description
truncation.

### Acceptance Criteria

- [ ] Title block wraps, `items-end`, space-between, `gap: 28px`, `mb: clamp(32px,5vw,52px)`; page padding `clamp(40px,6vw,72px)` / `clamp(48px,7vw,80px)` + gutter, 1180px.
- [ ] `h1` "Skrebe Docs" `clamp(32px,4.4vw,46px)`/800/`tracking-[-0.04em]`/`leading-[1.02]`; lead `clamp(16px,1.5vw,18px)`/1.5 `foreground-muted` `max-w-[52ch]`.
- [ ] Quadrant grid `grid-cols-[repeat(auto-fit,minmax(340px,1fr))]`, `gap: clamp(28px,4vw,48px)`, Diátaxis order.
- [ ] `QuadrantSection`: header row `h2` 20px/700/`tracking-[-0.02em]` + mono 11px `foreground-faint` count with correct singular/plural; `border-b` with `pb-3` above and `mb-3.5` below; 14px/1.55 `foreground-muted` description; cards `gap: 10px`.
- [ ] `ArticleCard`: **the anchor is the card** (`block`), `border rounded-lg bg-card` padding 16px 18px, `transition-[border-color,background] duration-150`, hover `border-primary/35` + `bg-background-secondary`; inner `<h3>` 14.5px/600 `text-foreground` (`mb-[5px]`) + `<p>` 13.5px/1.5 `foreground-muted`.
- [ ] **`line-clamp-2` is removed** — descriptions render in full.
- [ ] `NewHereBox` renders below the Explanation quadrant's cards (`mt-[18px]`), only while that quadrant holds exactly one article: `border rounded-lg bg-background-secondary` padding 16px 18px, `Eyebrow` NEW HERE, 13.5px/1.5 body, link "Try Skrebe in 60 seconds →" 13px/600.
- [ ] The quadrant `h2` no longer wraps a `Link` (it was a link to `/docs/{quadrant}`; the design has a plain heading) — heading structure is exactly **1 `h1` / 4 `h2` / 10 `h3`**.
- [ ] Counts and cards come from `listDocsByQuadrant()` — no hard-coded lists.
- [ ] Test asserts the 1/4/10 heading structure and that a long description renders untruncated.

### Verification

```bash
pnpm -C packages/skrebe-web vitest run src/components/marketing/docs/__tests__/DocsHub.test.tsx
```

**Expected:** all pass.

---

## T-16: Docs search shell

**Type**: feature · **Priority**: P1 · **Effort**: M · **Dependencies**: T-15 · **Wave**: 4
**Files**: `src/components/marketing/docs/DocsSearchShell.tsx`, `src/components/marketing/docs/__tests__/DocsSearchShell.test.tsx`
**Requirement**: FR-013
**Status**: COMPLETED

### Description

The hub's search field, wired to a real client-side filter over the docs index (no dead input).

### Acceptance Criteria

- [ ] `"use client"`. Props: `entries: {title, description, quadrant, href}[]` + `children` (the server-rendered quadrant grid).
- [ ] Field: `label` wrapper `flex-[0_1_300px] min-w-[260px]`, `border rounded-md bg-background-secondary`, padding 9px 12px, `gap: 9px`; 16×16 lucide `Search` `text-foreground-faint`; borderless transparent 14px input, placeholder "Search the docs"; trailing mono 11px `/` hint on `bg-background-tertiary` `rounded-[4px]` 2px 6px.
- [ ] `focus-within:border-ring` plus the app's `focus-within:ring-2 ring-ring` treatment.
- [ ] Empty query renders `children` (quadrants). Non-empty renders a flat result list instead: each result an `ArticleCard`-styled anchor showing title, full description and its quadrant label.
- [ ] Filter is case-insensitive over title **and** description.
- [ ] A "N results" line is rendered and announced via `aria-live="polite"`.
- [ ] Zero matches renders "No articles match “{query}”." — never a blank region.
- [ ] `/` anywhere on the hub focuses the input and does **not** type the slash, unless focus is already in an input/textarea/contenteditable. `Escape` clears the query and blurs.
- [ ] Test asserts: filter by title, filter by description, result count text, no-results message, `/` focuses the field, `Escape` clears.

### Technical Notes

Children-slot pattern — the quadrant grid stays server-rendered and never ships as client JS. The
keydown listener must be removed on unmount.

### Verification

```bash
pnpm -C packages/skrebe-web vitest run src/components/marketing/docs/__tests__/DocsSearchShell.test.tsx
```

**Expected:** all pass.

---

## T-17: ToC rail with scroll-spy

**Type**: feature · **Priority**: P1 · **Effort**: M · **Dependencies**: T-04 · **Wave**: 4
**Files**: `src/components/marketing/docs/TocRail.tsx`, `src/components/marketing/docs/__tests__/TocRail.test.tsx`
**Requirement**: FR-019
**Status**: COMPLETED

### Description

Closes audit P2-2 — long articles have no table of contents.

### Acceptance Criteria

- [ ] `"use client"`. Props: `headings: {id, text}[]`, `editUrl`.
- [ ] `Eyebrow` ON THIS PAGE, `mb-3`.
- [ ] Item container carries `border-l border-border`; each link 13px/1.45, padding 6px 12px, `border-l-2 border-transparent`, `-ml-px`.
- [ ] Active item `text-foreground` + `border-l-primary` + `aria-current="location"`; inactive `foreground-muted` → `foreground` on hover.
- [ ] Active state driven by `IntersectionObserver` over `h2[id]` with `rootMargin: "-80px 0px -70% 0px"`; observer disconnected on unmount.
- [ ] Below `border-t`, `mt-[18px] pt-3.5`, `gap: 8px`: "Edit this page" → `editUrl` and "Suggest a fix" → issues URL, both 12.5px `foreground-muted` → `foreground`, both new tab.
- [ ] **Returns `null` when `headings` is empty** — no empty bordered column.
- [ ] Test asserts: renders one link per heading with matching `href`; returns null for `[]`; marks the intersecting heading `aria-current="location"` (mock `IntersectionObserver`); disconnects on unmount.

### Verification

```bash
pnpm -C packages/skrebe-web vitest run src/components/marketing/docs/__tests__/TocRail.test.tsx
```

**Expected:** all pass.

---

## T-18: Article two-column shell

**Type**: refactor · **Priority**: P1 · **Effort**: L · **Dependencies**: T-04, T-17, T-19, T-20 · **Wave**: 4
**Files**: `src/components/marketing/docs/DocsReader.tsx`, `src/components/marketing/docs/NextArticleCard.tsx`, `src/app/(marketing)/docs/[quadrant]/[slug]/page.tsx`
**Requirement**: FR-016, FR-017, FR-020
**Status**: COMPLETED

### Acceptance Criteria

- [ ] Outer: 1180px, padding `clamp(28px,4vw,44px)` / `clamp(48px,7vw,80px)` + gutter, `flex flex-wrap items-start`, `gap: clamp(28px,4vw,56px)`. **`flex-wrap`, never `wrap-reverse`.**
- [ ] DOM order `<article>` then `<nav>`. `<article>` `flex-[1_1_560px] min-w-[300px] max-w-[720px]`. `<nav aria-label="On this page">` `flex-[0_1_210px] min-w-[190px] sticky top-20 self-start`.
- [ ] Breadcrumb 13px, wraps, `gap: 8px`: `Docs › {Quadrant} › {Title}`; links `foreground-muted`, trailing crumb `foreground-faint` and **not truncated** (existing `line-clamp-1` removed); separators `aria-hidden`.
- [ ] Meta row: `Chip variant="quadrant"` + 12.5px `foreground-faint` "Updated {Mon D, YYYY} · {N} min read", the date inside `<time datetime>`.
- [ ] `h1` `clamp(30px,3.8vw,40px)`/800/`leading-[1.08]`/`tracking-[-0.035em]`/`text-wrap: pretty`; lead `clamp(16px,1.5vw,18px)`/1.55 `foreground-muted`, `mb-8`.
- [ ] Route passes `extractH2Headings(doc.content)` and `estimateReadingTime(doc.content)` from T-04, and `docEditUrl(quadrant, slug)`.
- [ ] `NextArticleCard`: full-width anchor via `HoverCard`, `rounded-lg` padding 16px 18px space-between `gap: 16px`; left stack 11.5px `foreground-faint` "Next" + 14.5px/600 title; right `→` `foreground-faint` `aria-hidden`. Omitted when `next` is null.
- [ ] The old prev/next two-up footer grid is replaced by the single next-article card (per design).
- [ ] Read time and date render server-side — no hydration mismatch.

### Verification

```bash
pnpm -C packages/skrebe-web build 2>&1 | tail -3
```

**Expected:** build succeeds (all article routes statically generated).

---

## T-19: MDX components — P1 overflow fix and restyle

**Type**: bug · **Priority**: **P0** · **Effort**: M · **Dependencies**: none · **Wave**: 4
**Files**: `src/lib/docs/mdx-components.tsx`, `src/lib/docs/__tests__/mdx-components.test.tsx`
**Requirement**: FR-018
**Status**: COMPLETED

### Description

Fixes the audit's only page-breaking bug: an unstyled fallback `<pre>` drags
`document.documentElement.scrollWidth` to 1003px inside a 390px viewport, clipping content
off-screen on `/docs/tutorial/try-skrebe-in-60-seconds`.

### Acceptance Criteria

- [ ] **The fallback `<pre>` carries all four of `overflow-x-auto`, `whitespace-pre-wrap`, `[overflow-wrap:break-word]`, `max-w-full`** — plus the design's visual spec (mono 13px/1.6, `text-foreground`, `bg-background-secondary`, `border`, `rounded-lg`, padding 14px 16px).
- [ ] `extractCodeChild` normalizes `element.props.children` to a string before the `typeof` check, so the two ` ```text ` fences (`try-skrebe-in-60-seconds.mdx:55`, `polish-a-draft-in-5-minutes.mdx:30`) reach the highlighted `CodeBlock`.
- [ ] `CodeBlock`'s wrapper carries the same four overflow properties.
- [ ] `h2` 22px/700/`tracking-[-0.02em]` with **`scroll-mt-20`** (80px); ids still from `headingTextToSlug`; `h3`/`h4` scaled consistently.
- [ ] Body `p` 16px/1.65 `text-foreground`; inline `code` mono 13.5px on `bg-background-tertiary` `rounded-[4px]` 2px 5px.
- [ ] `ul`/`ol` 16px/1.6, `pl-5`, `gap: 8–10px`.
- [ ] Test asserts: a ` ```text ` fence routes to the highlighted path (not the fallback); the fallback `pre` renders with all four overflow properties.

### Technical Notes

Two independent fixes on purpose — the fallback must be safe on its own so the next unmatched fence
can't break the page again. Do not "fix" it by relying on `extractCodeChild` alone.

### Verification

```bash
pnpm -C packages/skrebe-web vitest run src/lib/docs/__tests__/mdx-components.test.tsx
```

**Expected:** all pass.

---

## T-20: Callout, Kbd, Steps, QuadrantChip restyle

**Type**: refactor · **Priority**: P2 · **Effort**: M · **Dependencies**: T-03 · **Wave**: 4
**Files**: `src/components/marketing/docs/{Callout,Kbd,Steps,QuadrantChip}.tsx`
**Requirement**: FR-018
**Status**: COMPLETED

### Acceptance Criteria

- [ ] `Callout`: `border` + `border-l-[3px]`, `rounded-lg`, padding 16px 18px; title 13.5px/600; body 14px/1.6 `foreground-muted`. Variants: `tip` → info (`border-l-primary`, `bg-primary/4`), `warning` → (`border-l-warning`, `bg-warning/6`), `note` → neutral (`border-l-border-muted`, `bg-background-secondary`), `constraint` → warning styling. Icons `aria-hidden`.
- [ ] **The `CalloutType` prop signature is unchanged** — the 15 existing usages across 8 MDX files (`note` ×7, `warning` ×5, `tip` ×3) render without editing a single content file.
- [ ] `Kbd`: mono 12px, `bg-background-tertiary`, `border`, `rounded-[4px]`, padding 2px 6px.
- [ ] `Steps`: `list-none`, `gap: 22px`; each `<li>` flex `gap: 16px`; numeral `aria-hidden` 24×24 circle `bg-primary/10 text-primary` 12px/600 centered `mt-0.5 flex-none`; content column **keeps `min-w-0`** (the P1 mechanism).
- [ ] `QuadrantChip` becomes the design's tag chip via `Chip variant="quadrant"` (11px/600 `--primary` on `primary/8`, `rounded-[5px]`, 4px 9px), replacing the four per-quadrant color variants.

### Technical Notes

`constraint` is defined but unused in content; mapping it to warning keeps the API total without
inventing a fourth visual the design doesn't specify.

### Verification

```bash
pnpm -C packages/skrebe-web build 2>&1 | tail -3 && grep -rc "type=\"constraint\"" packages/skrebe-web/content/docs/ | grep -v ":0" | wc -l
```

**Expected:** build succeeds; `0` (confirming no content file relies on `constraint`).

---

# Wave 5 — Verification

## T-21: Responsive and accessibility verification

**Type**: test · **Priority**: P1 · **Effort**: M · **Dependencies**: T-14, T-16, T-18 · **Wave**: 5
**Files**: — (verification pass; findings fixed in place)
**Requirement**: FR-022, FR-021
**Status**: COMPLETED

### Description

The audit's P1 regression test, plus the focus/heading contract, across all three surfaces.

### Acceptance Criteria

- [ ] Via the `playwright:playwright-cli` skill against `localhost:3001`, on `/`, `/docs`, and `/docs/tutorial/try-skrebe-in-60-seconds`, in **both** light and dark: `document.documentElement.scrollWidth === document.documentElement.clientWidth` at **390px**.
- [ ] No horizontal overflow at 320px, 390px, 768px, 1024px, 1440px on all three surfaces.
- [ ] Tab from page load reaches "Skip to main content" first on both surfaces; it becomes visible on focus and jumps to `#main`.
- [ ] Every interactive element shows the 2px ring on `focus-visible`.
- [ ] Hub heading structure is 1 `h1` / 4 `h2` / 10 `h3` in the rendered DOM.
- [ ] Anchoring an article `h2` (e.g. `#the-tour`) leaves the heading fully visible below the sticky header.
- [ ] ToC rail wraps **below** the article at 390px and reading order is article-then-nav.
- [ ] With `prefers-reduced-motion: reduce` forced: the orthography card shows a legible pane 1 with a fully drawn strike, and the waveform bars are static.
- [ ] Screenshots captured at 390px and 1440px, both themes, for all three surfaces.

### Verification

```bash
# with `pnpm dev:web` running
# via playwright-cli: for each surface/viewport/theme
#   document.documentElement.scrollWidth === document.documentElement.clientWidth
```

**Expected:** `true` in every combination.

---

## T-22: Quality gates

**Type**: task · **Priority**: P1 · **Effort**: S · **Dependencies**: T-21 · **Wave**: 5
**Files**: —
**Requirement**: FR-023
**Status**: COMPLETED

### Acceptance Criteria

- [ ] `pnpm lint` passes with no new warnings.
- [ ] `pnpm -C packages/skrebe-web test` passes (full suite, not just new tests).
- [ ] `pnpm build:web` succeeds; all docs routes still statically generated by `generateStaticParams`.
- [ ] No new unit test carries a hard wall-clock budget (project convention).
- [ ] **Font blast-radius spot-check:** `/skrebe` and `/papia` render correctly with the new Inter + JetBrains Mono tokens (T-01's one change that leaves the marketing surface).
- [ ] No `#main` placeholder href remains anywhere in `src/`.

### Verification

```bash
pnpm lint && pnpm -C packages/skrebe-web test && pnpm build:web && \
  ! grep -rn 'href="#main"' packages/skrebe-web/src/
```

**Expected:** all green; no placeholder hrefs.
