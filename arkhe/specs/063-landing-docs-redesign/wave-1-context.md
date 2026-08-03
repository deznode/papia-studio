# Wave 1 Context — Landing + Docs Redesign

**Spec:** 063-landing-docs-redesign
**Wave:** 1 of 5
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

**Utilities + shared primitives.** Off-scale design values (14.5px, 13.5px, ~20 `clamp()`
expressions) stay as Tailwind arbitrary values inline next to the markup; the handful of repeated
idioms are extracted as small server components under `components/marketing/primitives/`. This
mirrors spec 052 / ADR-0026, which consolidated the entry-composer modals onto six shared
primitives in `components/ui/` for the same reason.

Everything is a server component except three deliberate client islands: the existing
`ThemeToggle`, `docs/TocRail` (IntersectionObserver scroll-spy) and `docs/DocsSearchShell` (query
state + `/` hotkey). The orthography card stays server-rendered because its reduced-motion fallback
is pure CSS — which is what Wave 1's motion work had to make true.

Global CSS is limited to the three keyframes (which must be global) plus the font tokens.

---

## Completed Wave 1 Summary

### Tasks Completed

| Task | Title                                                        | Effort | Status    |
| ---- | ------------------------------------------------------------ | ------ | --------- |
| T-01 | Load Inter + JetBrains Mono and define type tokens           | M      | COMPLETED |
| T-02 | Motion primitives — keyframes, reduced motion, smooth scroll | S      | COMPLETED |
| T-03 | Marketing primitives                                         | M      | COMPLETED |
| T-04 | Docs utilities — headings, reading time, GitHub links        | M      | COMPLETED |

### Files Changed

```
M  packages/skrebe-web/src/app/globals.css                                  (+113/-9)
M  packages/skrebe-web/src/app/layout.tsx                                   (+23/-1)
A  packages/skrebe-web/src/components/marketing/primitives/Chip.tsx
A  packages/skrebe-web/src/components/marketing/primitives/CtaLink.tsx
A  packages/skrebe-web/src/components/marketing/primitives/EvidenceBlock.tsx
A  packages/skrebe-web/src/components/marketing/primitives/Eyebrow.tsx
A  packages/skrebe-web/src/components/marketing/primitives/HairlineGrid.tsx
A  packages/skrebe-web/src/components/marketing/primitives/HoverCard.tsx
A  packages/skrebe-web/src/lib/docs/headings.ts
A  packages/skrebe-web/src/lib/docs/reading-time.ts
A  packages/skrebe-web/src/lib/docs/links.ts
A  packages/skrebe-web/src/lib/docs/markdown-scan.ts          ← beyond plan.md; see T-04 confession
A  packages/skrebe-web/src/lib/docs/__tests__/headings.test.ts
A  packages/skrebe-web/src/lib/docs/__tests__/reading-time.test.ts
```

### Test Status

- **Tests added:** 16 (9 headings, 7 reading-time)
- **Tests passing:** 1686/1686 across 156 files (`pnpm -C packages/skrebe-web test`)
- **Typecheck:** `tsc --noEmit` exit 0
- **Lint:** `pnpm lint` clean (4 prettier errors auto-fixed during the wave)
- **Build:** `pnpm build:web` succeeds, 23 routes

### Commits

```
(none — wave implemented on the working tree; branch head is still aea1a43)
```

### Acceptance-criteria evidence (Gate 5)

**T-01 / FR-004**

| Criterion                                                                     | Evidence                                                                                                                       |
| ----------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| Inter + JetBrains Mono via `next/font/google`, `display: "swap"`              | `src/app/layout.tsx:2,11-21`                                                                                                   |
| Variable classes on `<html>`, `suppressHydrationWarning` retained             | `src/app/layout.tsx:59-60`                                                                                                     |
| `--font-sans` / `--font-mono` mapped into `@theme`, system stacks as fallback | `src/app/globals.css:342-349`                                                                                                  |
| `body`'s hard-coded Inter stack replaced by the token                         | `src/app/globals.css:364`                                                                                                      |
| Utilities resolve to the tokens                                               | built CSS: `.font-sans{font-family:var(--font-sans)}`, `body{…font-family:var(--font-sans)…}`                                  |
| No external font request                                                      | 13 self-hosted `.woff2` in `.next/static/media/`; no `fonts.gstatic.com` reference outside the pre-existing `@vercel/og` chunk |

**T-02 / FR-005**

| Criterion                                 | Evidence                                                                                              |
| ----------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| `ps-cyc` keyframes verbatim               | `src/app/globals.css:393-414`                                                                         |
| `ps-strike` keyframes verbatim            | `src/app/globals.css:418-428`                                                                         |
| `ps-wave` keyframes verbatim              | `src/app/globals.css:430-439`                                                                         |
| `html { scroll-behavior: smooth }`        | `src/app/globals.css:359-361`                                                                         |
| Reduced motion disables all three         | `src/app/globals.css:443-467`                                                                         |
| Pane 1 pinned visible, strike fully wiped | `src/app/globals.css:453-456`, `:464-466`; built CSS: `ps-pane:first-child{opacity:1;transform:none}` |
| No fourth animation introduced            | only 3 new `@keyframes`; `tooltip-fade-in` is pre-existing                                            |

**T-03 / FR-021**

| Criterion                                                                         | Evidence                                                                                       |
| --------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| `Eyebrow` 11px/700 uppercase 0.2em faint                                          | `primitives/Eyebrow.tsx:20`                                                                    |
| `HoverCard` card-hover rule + `asChild` anchor support                            | `primitives/HoverCard.tsx:29-40`                                                               |
| `Chip` flagship / audience / quadrant                                             | `primitives/Chip.tsx:18-26`                                                                    |
| `EvidenceBlock` mono 12px/1.7, `overflow-x-auto`, `max-w-full`, tone prop         | `primitives/EvidenceBlock.tsx:27-31`                                                           |
| `HairlineGrid` gap-trick + `HairlineRows` no-trailing-border stack                | `primitives/HairlineGrid.tsx:17-27`, `:38-48`                                                  |
| `CtaLink` 3 variants × 3 sizes, `active:scale-[0.98]`, focus ring, external `rel` | `primitives/CtaLink.tsx:20-40`, `:63-70`, `:74-84`                                             |
| Radii via `rounded-md/lg/xl` except literal 4px/5px chips                         | `Chip.tsx:15-17` comment documents why                                                         |
| Alpha tints compile as designed                                                   | built CSS: `.bg-primary\/8{background-color:color-mix(in oklab,var(--primary)8%,transparent)}` |

**T-04 / FR-017, FR-019**

| Criterion                                                                         | Evidence                                                                                            |
| --------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| `extractH2Headings` skips fenced blocks                                           | `headings.ts:44-48`; tests "ignores a '## ' line inside a fenced code block", "…tilde-fenced block" |
| Ids via the existing `headingTextToSlug`                                          | `headings.ts:1,54`; test "derives ids with the same headingTextToSlug the renderer uses"            |
| Inline markdown stripped                                                          | `headings.ts:14-28`; test "strips inline code, bold and link markup"                                |
| `estimateReadingTime` 200 wpm, `max(1, round(…))`, excludes front-matter + fences | `reading-time.ts:14-30`; 7 tests                                                                    |
| `links.ts` exports `REPO_URL`, `ISSUES_URL`, `docEditUrl`                         | `links.ts:4,7,10-12`                                                                                |
| Zero headings → `[]`; short doc → 1 min                                           | tests "returns an empty array…", "floors at 1 minute…"                                              |

### Key Decisions

- **next/font variables are named `--font-inter` / `--font-jetbrains-mono`, not `--font-sans` /
  `--font-mono`.** Naming them `--font-sans` puts next/font's generated class and `globals.css`'s
  `:root` in a same-specificity fight on the same element, and makes FR-004's "define `--font-sans`
  from those variables" self-referential. Composing in CSS also preserves the `-apple-system` system
  stack instead of next/font's auto-generated Arial-metric fallback.
- **The font `@theme` block is deliberately not `inline`.** The file's existing block is
  `@theme inline`, which inlines values into utilities and does not emit the custom property. Fonts
  need both — the `font-sans` utility _and_ a readable `var(--font-sans)`. Verified both in output.
- **Reduced motion is scoped to the three `.ps-*` classes**, not the prototype's blanket
  `* { animation: none !important }`, so the app's existing tooltip and CodeMirror transitions are
  untouched.
- **`markdown-scan.ts` holds the fence/front-matter rules once** rather than duplicating a subtle
  regex across the two docs helpers that both depend on it.

### Notes

- `mdx-components.tsx:142` is confirmed to be the audit's P1-1 bug — `return <pre>{children}</pre>`
  with no overflow properties at all — and `extractCodeChild` bails at `:41` when `children` is not
  a `string`. Both are Wave 4 (T-19).
- `.ps-pane`, `.ps-strike` and `.ps-bar` are now a **contract** between `globals.css` and Wave 3's
  `OrthographyCard` / `Waveform`. Nothing enforces it yet — see the T-02 confession.
- The `next/font` change reaches `/skrebe` and `/papia`, which previously fell back to the system
  stack on machines without Inter installed. Visual spot-check is T-22.

---

## Confessions — Wave 1

### T-01: Load Inter + JetBrains Mono and define type tokens

- **Shortcuts**: None.
- **Assumptions**: That `next/font/google` can reach Google at build time — verified here (13
  `.woff2` emitted), but it makes the build non-hermetic offline. Also that variable fonts are
  acceptable in place of enumerated static weights: the AC names "Inter (400–800)" and
  "JetBrains Mono (400, 500)", and the variable files cover those ranges continuously in one file
  each, but no `weight` array literally appears in the code.
- **Uncertainties**: I did not visually diff rendered Inter against the prototype at any weight.
  App routes (`/skrebe`, `/papia`) now inherit Inter where some machines previously rendered the
  system stack — a real, if intended, visual change that is unverified until T-22.
- **Deviations**: Two, both away from tasks.md's literal wording and toward spec.md FR-004.
  (1) next/font's `variable` is `--font-inter` / `--font-jetbrains-mono`, not `--font-sans` /
  `--font-mono` (see Key Decisions — the literal wording is self-referential and drops the system
  fallback chain). (2) The new `@theme` block is not `inline`, unlike the file's existing one.

### T-02: Motion primitives — keyframes, reduced motion, smooth scroll

- **Shortcuts**: None.
- **Assumptions**: That scoping the reduced-motion guard to `.ps-*` rather than the prototype's
  blanket `*` selector is what's wanted. FR-005 says "all three are disabled", so I read it as
  scoped — but it does mean pre-existing app animations still run under `prefers-reduced-motion`,
  exactly as they did before this spec.
- **Uncertainties**: The class names `.ps-pane`, `.ps-strike`, `.ps-bar` are an unenforced contract
  with Wave 3. If `OrthographyCard` uses a different class, reduced-motion users get four invisible
  panes and nothing fails — the FR-007 "renders visible and legible" criterion would silently
  break. T-09/T-12 should assert the class names, and I have not added that guard.
- **Deviations**: Added `html { scroll-behavior: auto }` inside the reduced-motion block, which is
  not in plan.md's snippet. Smooth scrolling is motion; leaving it enabled contradicts FR-005.

### T-03: Marketing primitives

- **Shortcuts**: `HairlineGrid` hard-codes `minmax(250px,1fr)` — correct for the verb strip, the
  only hairline grid in the design. A future second caller must override via `className` and rely on
  twMerge picking the right winner.
- **Assumptions**: That radix `Slot` (`asChild`) is safe in a server component — `Button.tsx`
  already does this, so the pattern is established, but no test exercises `HoverCard` as an anchor.
  Also that Tailwind's `/8` and `/35` alpha shorthand is an acceptable substitute for the design's
  `oklch(from var(--primary) l c h / 0.08)`; plan.md explicitly permits it and the compiled
  `color-mix(in oklab, …)` was checked.
- **Uncertainties**: **This is the weakest part of the wave — the six primitives have no direct
  tests.** They are verified only by typecheck, lint, and reading compiled CSS; their behaviour is
  asserted indirectly by Wave 2–4 consumers. plan.md's test plan lists no primitives test file, so
  I did not invent one, but a reviewer should decide whether that's acceptable. Separately, I am
  unsure `CtaLink`'s `gap-2` is right: it exists for a trailing glyph, but the design puts the "→"
  inside the label string, so it may never apply.
- **Deviations**: None material.

### T-04: Docs utilities — headings, reading time, GitHub links

- **Shortcuts**: None.
- **Assumptions**: `ISSUES_URL` is `{REPO_URL}/issues`, following the spec's literal "GitHub
  issues" wording. A button labelled "Suggest a fix" arguably wants `/issues/new`; this is a
  product call I did not make unilaterally. Also, fence detection toggles on any ```or`~~~`line
  and does not require the closing fence to match the opener's character or length — looser than
  CommonMark. No file in`content/docs/` mixes fence styles, so it cannot misfire today.
- **Uncertainties**: The underscore-emphasis stripper uses lookbehind/lookahead to protect
  `snake_case`. The test covers it; no real heading does, so it is untested against production
  content.
- **Deviations**: Added `src/lib/docs/markdown-scan.ts`, absent from plan.md's file plan. Both
  helpers need identical answers to "where does the body start" and "is this line inside a fence",
  and both ACs depend on those answers — duplicating the regex invites drift. `tasks.md` T-04's
  `Files` line was updated to record it.

## Wave Review Result

> Run inline rather than via review subagents: this session carries a standing
> instruction not to spawn agents unless the operator asks. Both stages' criteria
> (`reviews/REVIEW-SPEC.md`, `reviews/REVIEW-QUALITY.md`) were applied against the
> actual diff. Independence is therefore weaker than a fresh-context reviewer —
> worth a second pass at the Step 4.2 gate if that matters.

**Stage 1 (Spec Compliance)**: PASS

Every acceptance criterion for T-01 … T-04 has file:line evidence (table above). No
requirement implemented-in-name-only; no work built that the spec did not ask for.
Two things checked rather than assumed:

- **`ThemeContext` does not clobber the font classes.** `next/font` puts its variable
  classes on `<html>`, and the theme system also mutates `<html>` — but via
  `classList.toggle("dark", …)` and `dataset.brand`
  (`src/context/ThemeContext.tsx:57,63-65`), not by assigning `className`. The fonts
  survive every theme and brand switch. This was the highest-risk interaction in T-01
  and it is safe.
- **Reduced motion actually wins.** `html { scroll-behavior: smooth }` sits inside
  `@layer base`, while the `prefers-reduced-motion` block is unlayered — so it
  outranks the base rule by cascade layer, independent of source order. Confirmed in
  the built CSS (`scroll-behavior:auto` and `ps-pane:first-child{opacity:1;transform:none}`
  both present).

**Note, not a defect:** T-03's AC specifies `ease-out`, while the handoff and FR-021
say `150ms ease`. Kept `ease-out` — Tailwind v4 has no bare `ease` utility (its
default timing function is a cubic-bezier, not `ease`), so `ease-out` is the intended
idiomatic mapping and is what tasks.md asked for. Flagging in case the operator wants
literal `ease` via an arbitrary property.

**Stage 2 (Code Quality)**: ISSUES → fixed → PASS

1. **Important — `CtaLink` let callers strip `rel="noopener noreferrer"`.**
   `{...rest}` was spread _after_ `target`/`rel`, so any caller passing its own `rel`
   or `target` would silently override the pair — contradicting FR-011 ("external
   actions carry `target="_blank" rel="noopener noreferrer"`") and the component's
   whole reason for centralising the choice. **Fixed:** `rest` now spreads first
   (`primitives/CtaLink.tsx:74-81`), so the safety attributes always win.

Strengths: the gap-trick rationale in `HairlineGrid` and the literal-4px/5px-radius
rationale in `Chip` are documented at the point of decision, so neither reads as a
mistake later; `markdown-scan.ts` removes the one place these two docs helpers could
have drifted apart; the T-04 tests are behavioural and each fence/front-matter test is
built to fail if the exclusion is removed (40-word body vs 400-word fence) rather than
merely passing.

**Verdict**: PASS
**Notes**: One Important issue found and fixed within the wave; re-verified with
`tsc --noEmit` (exit 0), `eslint` (clean), 1686/1686 tests, and a successful build.
**Fix cycles**: 1

---

## Next Wave: Wave 2 — Shared shell

### Tasks

| Task | Title                        | Effort | Dependencies Met? |
| ---- | ---------------------------- | ------ | ----------------- |
| T-05 | Skip link + marketing layout | S      | Yes (T-03)        |
| T-06 | MarketingHeader              | M      | Yes (T-01, T-03)  |
| T-07 | Footer                       | S      | Yes (T-03)        |

### Files to Modify

```
src/components/marketing/SkipLink.tsx        [C]
src/app/(marketing)/layout.tsx               [E]  SkipLink first; <main id="main">
src/components/marketing/MarketingHeader.tsx [E]  56px, 1180px, nav, toggle, primary CTA
src/components/marketing/Footer.tsx          [E]  flush 4px flag bar, 1180px, 3 links
src/components/marketing/__tests__/MarketingHeader.test.tsx [C]
```

### Prerequisites

- `CtaLink`, `Eyebrow` and the font tokens are in place — Wave 2 consumes all three.
- `links.ts` supplies the footer's `REPO_URL`.
- The header's `Tools` / `How it works` hrefs must be absolute (`/#tools`, `/#how`) so
  `MarketingHeader` can stay a server component (plan.md, Server/client boundaries §2).

---

## Git State

- **Branch:** `feat/063-landing-docs-redesign`
- **Last commit:** `aea1a43 chore(docker): update .dockerignore to include additional package directories and cache files`
- **Diff stat:** 127 insertions, 9 deletions, 2 files modified + 12 files added (untracked)

---

## Resume Instructions

To continue from Wave 2:

```bash
/core:develop @arkhe/specs/063-landing-docs-redesign/
```

The skill will auto-detect this context file and offer to continue from Wave 2.

---

## Session Metadata

- **Waves completed:** 1 of 5
- **Total tasks completed:** 4 of 22
- **Tasks deferred:** 0
- **Elapsed waves:** 1
- **Remaining waves:** 2-5
