# Wave 2 Context — Landing + Docs Redesign

**Spec:** 063-landing-docs-redesign
**Wave:** 2 of 5
**Generated:** 2026-07-29
**Session:** completed

---

## Feature Summary

Recreate the high-fidelity design handoff at `.claude-design/design_handoff_landing_and_docs/`
across the three public surfaces — `/` (orthography hero + tiered tool grid), `/docs` (Diátaxis
quadrants + client-side search), `/docs/[quadrant]/[slug]` (two-column article + sticky ToC rail) —
and close the actionable findings of the 2026-07-29 UX audit (P1-1 mobile `<pre>` overflow, P2-1 hub
headings, P2-2 missing ToC, P2-3 ToolGrid hover, P3 skip link / CTA labels / hero screenshot).

**Spec path:** `arkhe/specs/063-landing-docs-redesign/`

---

## Architecture Overview

**Utilities + shared primitives.** Off-scale design values stay as Tailwind arbitrary values inline
next to the markup; repeated idioms are extracted as small server components under
`components/marketing/primitives/`.

Everything is a server component except three deliberate client islands: the existing `ThemeToggle`,
`docs/TocRail` and `docs/DocsSearchShell`. Wave 2 upholds this — `MarketingHeader`, `Footer`,
`SkipLink` and the marketing layout are all server components, and `ThemeToggle` is the header's
only client child.

---

## Completed Wave 2 Summary

### Tasks Completed

| Task | Title                        | Effort | Status    |
| ---- | ---------------------------- | ------ | --------- |
| T-05 | Skip link + marketing layout | S      | COMPLETED |
| T-06 | MarketingHeader              | M      | COMPLETED |
| T-07 | Footer                       | S      | COMPLETED |

### Files Changed

```
M  packages/skrebe-web/src/app/(marketing)/layout.tsx                        (+9/-3)
M  packages/skrebe-web/src/components/ThemeToggle.tsx                        (+25/-9)   ← beyond tasks.md; see T-06 confession
M  packages/skrebe-web/src/components/marketing/Footer.tsx                   (+31/-14)
M  packages/skrebe-web/src/components/marketing/MarketingHeader.tsx          (+74/-39)
A  packages/skrebe-web/src/components/marketing/SkipLink.tsx
A  packages/skrebe-web/src/components/marketing/__tests__/MarketingHeader.test.tsx
```

### Test Status

- **Tests added:** 6 (`MarketingHeader.test.tsx`)
- **Tests passing:** 1692/1692 across 157 files (`pnpm -C packages/skrebe-web test`)
- **Typecheck:** `tsc --noEmit` exit 0
- **Lint:** `pnpm lint` clean (2 prettier errors auto-fixed during the wave)
- **Build:** `pnpm build:web` succeeds, 23 routes, 23/23 static pages generated

### Commits

```
(none — wave implemented on the working tree; branch head is still 5386199)
```

### Acceptance-criteria evidence (Gate 5)

**T-05 / FR-002**

| Criterion                                                             | Evidence                                                                                                                                            |
| --------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| First focusable element, before the header                            | `(marketing)/layout.tsx:13` — `<SkipLink />` precedes `<MarketingHeader />` at `:14`                                                                |
| `left:-9999px` until `:focus`, then `left:16px`                       | `SkipLink.tsx:15`; built CSS: `.left-\[-9999px\]{left:-9999px}`, `.focus\:left-4:focus{left:calc(var(--spacing)*4)}` with `--spacing:.25rem` → 16px |
| `top:8px`, `z-index:60`                                               | `SkipLink.tsx:15`; built CSS: `.z-\[60\]{z-index:60}`                                                                                               |
| `bg-primary text-primary-foreground`, padding 8px 14px, `rounded-md`  | `SkipLink.tsx:15`                                                                                                                                   |
| 13px/600                                                              | `SkipLink.tsx:15`; built CSS: `.text-\[13px\]{font-size:13px}`                                                                                      |
| Targets `#main`; layout renders `<main id="main" className="flex-1">` | `SkipLink.tsx:14`, `(marketing)/layout.tsx:15`                                                                                                      |
| Page frame is `min-h-screen bg-background text-foreground` (FR-001)   | `(marketing)/layout.tsx:11`                                                                                                                         |

**T-06 / FR-001, FR-003**

| Criterion                                                                 | Evidence                                                                                                                                                                                                                       |
| ------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Sticky, `z-40`, `h-14` (56px), `border-b border-border`                   | `MarketingHeader.tsx:22`; built CSS: `.h-14{height:calc(var(--spacing)*14)}` → 56px                                                                                                                                            |
| `bg-background/75` + `blur(10px)`, `supports-[backdrop-filter]` fallback  | `MarketingHeader.tsx:22`; built CSS: `supports-\[backdrop-filter\]\:bg-background\/75{…75%…}` + `.bg-background\/95` fallback                                                                                                  |
| Header gutter `clamp(16px,4vw,40px)`                                      | built CSS: `px-\[clamp\(16px,4vw,40px\)\]{padding-inline:clamp(16px,4vw,40px)}`                                                                                                                                                |
| Left: `SkrebeIcon` 24×24 + "Papia Studio" 15px/700 `-0.01em` nowrap → `/` | `MarketingHeader.tsx:23-32`; built CSS: `letter-spacing:-.01em`; test "renders the wordmark linking home"                                                                                                                      |
| Right gap `clamp(10px,2vw,20px)`                                          | `MarketingHeader.tsx:34`; built CSS: `gap-\[clamp\(10px,2vw,20px\)\]{gap:clamp(10px,2vw,20px)}`                                                                                                                                |
| `Tools`→`/#tools`, `How it works`→`/#how`, `Docs`→`/docs`, 14px muted→fg  | `MarketingHeader.tsx:15-19,35-44`; test "renders the three nav links with cross-route absolute hrefs"                                                                                                                          |
| Toggle 32×32, `border-border`, `rounded-md`, `foreground-muted`           | `MarketingHeader.tsx:48-51`; test "overrides the shared toggle's sidebar styling into the 32x32 bordered square" (asserts `h-8`/`w-8`/`border-border`/`p-0` win and `p-1.5`/`border-transparent`/`text-foreground-faint` lose) |
| 16×16 lucide `Sun` when dark / `Moon` when light, stroke 1.8              | `ThemeToggle.tsx:38-48` (`h-4 w-4`, `strokeWidth={1.8}` from `MarketingHeader.tsx:50`)                                                                                                                                         |
| `aria-label`/`title` = "Switch to light/dark mode"                        | `ThemeToggle.tsx:23,33-34`; test "gives the theme toggle a state-describing accessible name"                                                                                                                                   |
| Primary CTA `Open Skrebe` → `/skrebe`, 13px/600, 7px 14px, `rounded-md`   | `MarketingHeader.tsx:53-55` via `CtaLink` `primary`/`sm` (`CtaLink.tsx:23,30,35`)                                                                                                                                              |
| `GithubIcon` dropped from the header                                      | test "drops the GitHub icon link from the header"; `grep -rn GithubIcon src/` → only its own definition                                                                                                                        |
| Header remains a **server** component                                     | no `"use client"` in `MarketingHeader.tsx`; only client import is `ThemeToggle`                                                                                                                                                |
| Uses the existing `ThemeContext`, no new provider                         | `ThemeToggle.tsx:4` imports `useTheme` from `@/context/ThemeContext`                                                                                                                                                           |

**T-07 / FR-001**

| Criterion                                                   | Evidence                                                                                                    |
| ----------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| 4px 4:1:1 flag bar, full width, flush, no radius            | `Footer.tsx:15` — `<FlagBar className="h-1" />` sits **outside** the max-w container                        |
| Content row 1180px, padding `26px` + `clamp(20px,4vw,40px)` | `Footer.tsx:16`; built CSS: `max-width:1180px`, `padding-block:26px`, `padding-inline:clamp(20px,4vw,40px)` |
| Wraps, space-between, `gap:16px`, `items-center`            | `Footer.tsx:16`                                                                                             |
| `© {currentYear} Papia Studio` at 13px `foreground-faint`   | `Footer.tsx:17-19`                                                                                          |
| `Docs` / `Tools` / `GitHub`, 13px muted→fg, `gap:18px`      | `Footer.tsx:20-34`; built CSS: `.gap-\[18px\]{gap:18px}`                                                    |
| GitHub is a text link in a new tab with `rel`               | `Footer.tsx:28-33`                                                                                          |
| Flag colors appear only in the flag bar                     | `FlagBar.tsx` is the only consumer of `--flag-*`; nothing in `Footer.tsx` uses them                         |

### Key Decisions

- **The header is full-bleed with a gutter, not a 1180px column.** `plan.md`'s one-line file-plan
  annotation says "56px, 1180px, nav, toggle, primary CTA", but both the pixel reference
  (`Landing Page.dc.html:31` — `padding:0 clamp(16px,4vw,40px)`, no `max-width`) and FR-001's
  separate "Header gutter is `clamp(16px, 4vw, 40px)`" bullet describe a full-width bar. T-06's
  acceptance criteria never mention 1180px. Followed the prototype.
- **`ThemeToggle` was extended, not forked**, exactly as T-06's Technical Notes direct. The only
  thing `className` could not express was lucide's `strokeWidth`, so a single optional
  `strokeWidth?: number` prop was added (undefined → lucide's default 2, so the sidebar is
  unchanged on that axis).
- **The toggle's `title` now matches its `aria-label`.** It was the constant "Toggle Theme"; FR-003
  requires both to be the state string. One `label` binding now feeds both, so what a screen reader
  announces and what a pointer user sees cannot disagree.
- **Nav hrefs are absolute (`/#tools`), not bare fragments.** This is what keeps the header a server
  component — no `usePathname()` — and it is also correct on `/docs*`, where `#tools` would anchor
  into the wrong page.

### Notes

- `GithubIcon.tsx` is now **orphaned** — the header dropped it and the footer's GitHub link became
  text. `grep -rn "GithubIcon" src/` returns only its own definition. No task owns its deletion;
  T-14 already deletes `ToolGrid`/`ToolCard` and is the natural place to sweep it.
- The header's `Tools` / `How it works` targets (`#tools`, `#how`) do not exist yet — Wave 3's T-11
  (`id="how"`) and T-12 (`id="tools"`) create them. The links resolve to the page top until then.
- `SkipLink`'s reachability claim ("tabbing from page load reaches it first") is asserted only by
  DOM order here. Real tab order is browser behaviour and is verified in T-21.

---

## Confessions — Wave 2

### T-05: Skip link + marketing layout

- **Shortcuts**: None.
- **Assumptions**: That `#main` is the right target given `<main>` is inside a `flex` column — it
  is, but the jump lands at the top of `<main>`, i.e. below the sticky 56px header, which is the
  intended behaviour and not something I verified visually.
- **Uncertainties**: **There is no test for this component at all.** plan.md's Wave 2 test plan
  names only `MarketingHeader.test.tsx`, so I did not invent one, and jsdom does not model real
  tab order anyway — a DOM-order assertion would be a weak proxy for the actual AC. That means
  T-05's headline criterion ("first focusable element") rests entirely on T-21's Playwright pass.
  If T-21 is skipped or deferred, this ships unverified.
- **Deviations**: Used `position: fixed` where the prototype uses `position: absolute`
  (`Landing Page.dc.html:31`). Every literal value in the AC is unchanged; `fixed` additionally
  keeps the link on-screen if focus reaches it after a scroll, where `absolute` would render it
  above the viewport. Deliberate, and the only place Wave 2 departs from the pixel reference.

### T-06: MarketingHeader

- **Shortcuts**: None.
- **Assumptions**: That twMerge resolves every one of the header's overrides in the caller's
  favour (`h-8 w-8 p-0 border-border text-foreground-muted` over the sidebar variant's
  `p-1.5 border-transparent text-foreground-faint`). I did **not** leave this as an assumption —
  the added test asserts the resolved class list in both directions. Separately, I assume the
  `whitespace-nowrap` on both the wordmark and the CTA is enough to prevent header overflow at
  320px; that is a viewport claim T-21 owns, not something this wave measured.
- **Uncertainties**: The nav puts a `<button>` (the toggle) inside `<nav>`, which is what the
  prototype does but is arguably not navigation. Harmless, and changing it would break the
  `gap: clamp(10px,2vw,20px)` rhythm the design specifies across all five right-hand items.
- **Deviations**: Two.
  (1) **Modified `src/components/ThemeToggle.tsx`, which is not in T-06's `Files` list** — but is
  explicitly directed by its Technical Notes ("extend it rather than forking it"). Added an
  optional `strokeWidth` prop and `inline-flex items-center justify-center` to the base classes,
  and made `title` track `aria-label`. **This is an app-wide component**: `Sidebar.tsx:280` is the
  other consumer, and its tooltip text changes from "Toggle Theme" to the state string. The
  centering change is cosmetically neutral there (it removes the inline line-box gap under the
  SVG). `Sidebar.test.tsx` mocks `ThemeToggle`, so nothing caught this — it is a real, if small,
  blast radius outside the marketing surface. `tasks.md` T-06's `Files` line was updated to record
  it.
  (2) Header is full-bleed rather than a 1180px column — see Key Decisions; this contradicts
  plan.md's shorthand but matches the prototype, FR-001's header bullet, and T-06's AC.

### T-07: Footer

- **Shortcuts**: None.
- **Assumptions**: That `FlagBar`'s default `h-1` already **is** the design's 4px, so the AC's
  "reuses `FlagBar` with a height override" needed no actual override. I pass `className="h-1"`
  anyway — redundant today, but it pins the 4px at the call site so a future change to `FlagBar`'s
  default cannot silently retune the footer.
- **Uncertainties**: `FlagBar` is a client component (`"use client"`, it re-exports
  `FlagBarFooter` which uses `useTheme`). Rendering it from the server footer therefore ships a
  small client chunk for a purely decorative strip. This is pre-existing — the old footer did the
  same — and splitting the file was out of scope, but it is the one client boundary in Wave 2 that
  the architecture section does not account for.
- **Deviations**: None.

## Wave Review Result

> Run inline rather than via review subagents: this session carries a standing
> instruction not to spawn agents unless the operator asks. Both stages' criteria
> (`reviews/REVIEW-SPEC.md`, `reviews/REVIEW-QUALITY.md`) were applied against the
> actual diff. Independence is therefore weaker than a fresh-context reviewer —
> worth a second pass at the Step 4.2 gate if that matters. Same caveat as Wave 1.

**Stage 1 (Spec Compliance)**: PASS

Every acceptance criterion for T-05 … T-07 has file:line or built-CSS evidence (tables above). No
requirement implemented in name only; nothing built that the spec did not ask for. Two things
checked rather than assumed:

- **The `supports-[backdrop-filter]` fallback is real, not decorative.** The compiled sheet emits
  both `.bg-background\/95` (no-support fallback) and
  `supports-\[backdrop-filter\]\:bg-background\/75`, matching the polarity of the app's existing
  `AppHeader.tsx:15` pattern — more opaque when the blur cannot run.
- **`plan.md` and the prototype disagree about the header width.** Resolved in the prototype's
  favour, with the reasoning recorded, rather than silently picking one.

**Stage 2 (Code Quality)**: ISSUES → fixed → PASS

1. **Important — the 32×32 square rested on an unasserted twMerge resolution.** The header passes
   `h-8 w-8 p-0 border-border text-foreground-muted` to a component whose base classes set the
   opposite of three of those. The square exists only if twMerge picks the caller's value in every
   case; nothing tested that, and a future reorder of `ThemeToggle`'s base string could silently
   restore `p-1.5` and break the box. **Fixed:** added a test asserting the resolved class list in
   both directions — the overrides present, the base values absent
   (`__tests__/MarketingHeader.test.tsx:74-90`).
2. **Minor — redundant `rounded-md` on `SkrebeIcon`.** The mark's own 32×32 `rect` already carries
   `rx="7"` and nothing overflows it, so the class did nothing and read as a real radius decision.
   **Fixed:** removed, with a comment saying why (`MarketingHeader.tsx:23`).

Strengths: nav hrefs are declared once in a `NAV_LINKS` const with the server-component rationale
attached, so the "why absolute?" question cannot be re-litigated by a future edit; the confession
about `ThemeToggle`'s app-wide blast radius is accurate and was checked against every consumer
(`Sidebar.tsx:280` is the only one, and its test mocks the component — so no test would have caught
a regression there); `SkipLink` documents why it uses `:focus` rather than `:focus-visible`, which
is the kind of thing that gets "corrected" into a bug later.

Not fixed, flagged instead: `GithubIcon.tsx` is now dead code, and `SkipLink` has no unit test.
Both are recorded in Notes/Confessions with an owner (T-14 and T-21 respectively).

**Verdict**: PASS
**Notes**: One Important and one Minor issue found and fixed within the wave; re-verified with
`tsc --noEmit` (exit 0), `pnpm lint` (clean), 1692/1692 tests across 157 files, and a successful
build (23/23 static pages).
**Fix cycles**: 1

---

## Next Wave: Wave 3 — Landing page

### Tasks

| Task | Title                     | Effort | Dependencies Met?            |
| ---- | ------------------------- | ------ | ---------------------------- |
| T-08 | Hero left column          | M      | Yes (T-03, T-05, T-06, T-07) |
| T-09 | OrthographyCard           | M      | Yes (T-02, T-03)             |
| T-10 | Three-verb strip          | S      | Yes (T-03)                   |
| T-11 | "How it works" band       | M      | Yes (T-03)                   |
| T-12 | The studio — tiered grid  | L      | Yes (T-02, T-03)             |
| T-13 | Docs + contribute band    | M      | Yes (T-03)                   |
| T-14 | Compose + retire old grid | S      | After T-08 … T-13            |

### Files to Modify

```
src/components/marketing/Hero.tsx                 [E]  rewrite → left column, drops the screenshot
src/components/marketing/OrthographyCard.tsx      [C]  4 panes, strike bars, static fallback
src/components/marketing/VerbStrip.tsx            [C]
src/components/marketing/HowItWorks.tsx           [C]  id="how"
src/components/marketing/StudioGrid.tsx           [C]  id="tools" — replaces ToolGrid
src/components/marketing/FeaturedToolCard.tsx     [C]
src/components/marketing/SupportingToolRow.tsx    [C]
src/components/marketing/Waveform.tsx             [C]  6 bars, bar 4 in --accent
src/components/marketing/DocsBand.tsx             [C]
src/components/marketing/content.ts               [C]  all landing copy
src/components/marketing/tools.ts                 [E]  tier field, new copy, action labels
src/app/(marketing)/page.tsx                      [E]  compose the six sections
src/components/marketing/{ToolGrid,ToolCard}.tsx  [D]
src/components/marketing/__tests__/ToolGrid.test.tsx [D] → StudioGrid.test.tsx
src/components/marketing/__tests__/{StudioGrid,OrthographyCard}.test.tsx [C]
```

### Prerequisites

- All six primitives (`Eyebrow`, `HoverCard`, `Chip`, `EvidenceBlock`, `HairlineGrid`, `CtaLink`)
  are in place and consumed by T-08 … T-13.
- The `.ps-pane` / `.ps-strike` / `.ps-bar` class-name contract from T-02 is **unenforced** —
  T-09 and T-12 must use exactly those names or the reduced-motion fallback silently fails
  (Wave 1's T-02 confession). T-09's test should assert them.
- The header's `/#tools` and `/#how` anchors are live links with no targets until T-11 and T-12
  add `id="how"` and `id="tools"`.
- `GithubIcon.tsx` is dead code awaiting T-14's cleanup sweep.

---

## Git State

- **Branch:** `feat/063-landing-docs-redesign`
- **Last commit:** `5386199 feat: enhance typography and add new components` (Wave 1)
- **Diff stat:** 4 files modified (+93/-46 before the review fixes), 2 files added (untracked)

---

## Resume Instructions

To continue from Wave 3:

```bash
/core:develop @arkhe/specs/063-landing-docs-redesign/
```

The skill will auto-detect this context file and offer to continue from Wave 3.

---

## Session Metadata

- **Waves completed:** 2 of 5
- **Total tasks completed:** 7 of 22
- **Tasks deferred:** 0
- **Elapsed waves:** 2
- **Remaining waves:** 3-5
