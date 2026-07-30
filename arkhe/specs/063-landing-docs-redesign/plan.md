# Landing + Docs Redesign Implementation Plan

**Spec:** 063-landing-docs-redesign
**Status:** Architecture approved
**Created:** 2026-07-29

---

## Design Assets

**Source:** User provided (high-fidelity design handoff)
**Exports / Reference:** `.claude-design/design_handoff_landing_and_docs/` — path is relative to the
**repo root** (`/Users/jcosta/Projects/papia-studio/`), _not_ to `packages/skrebe-web/`.

> ⚠️ **The bundle is gitignored** (`.gitignore:211` ignores `.claude-design`), so it is **untracked
> and local-only**. It will not exist in a fresh clone, in CI, or in a worktree created from a clean
> checkout. Before resuming this spec, confirm the bundle is present:
>
> ```bash
> ls "$(git rev-parse --show-toplevel)/.claude-design/design_handoff_landing_and_docs/"
> # expect: README.md  Landing Page.dc.html  Docs.dc.html  Landing Redesign (options).dc.html  assets/  reference/
> ```
>
> If it is missing, ask the operator for the bundle — every measurement in this plan traces back to
> it, and the `.dc.html` prototypes are the only pixel reference.

**Notes:** `README.md` is normative. `Landing Page.dc.html` and `Docs.dc.html` are the pixel
references (read in full; every measurement mapped). `Landing Redesign (options).dc.html` is context
only. `reference/colors_and_type.css` is a verbatim copy of the app's token sheet — lookup only.
`assets/*.svg` are **not** copied in: all six already exist as React components in
`src/components/icons/` with identical path data.
**Status:** Ready

---

## Selected Approach — Utilities + shared primitives

Off-scale design values (14.5px, 13.5px, 12.5px, 11.5px, ~20 `clamp()` expressions) are expressed as
**Tailwind arbitrary values inline**, next to the markup they style. The handful of idioms the design
repeats are extracted as **small React components** under `components/marketing/primitives/`.

**Rationale:** this is the codebase's own established pattern — spec 052 / ADR-0026 consolidated the
entry-composer modals onto six shared primitives in `components/ui/` for exactly this reason. It keeps
utility-first convention (no competing CSS vocabulary), keeps design values adjacent to markup, and
makes retuning an idiom a single edit instead of 5–8. The only new global CSS is the three keyframes,
which _must_ be global.

**Rejected:**

- _Utilities only, no primitives_ — the card-hover string would repeat 8× across 4 files; retuning
  `primary/35` would mean hunting every copy.
- _CSS component layer_ (`@layer components`) — diverges from utility-first convention and separates
  design values from the components that own them.

---

## Technical Architecture

### Server / client boundaries

Everything is a **server component** except three deliberate client islands:

| Client island            | Why                               | Payload                                         |
| ------------------------ | --------------------------------- | ----------------------------------------------- |
| `ThemeToggle` (existing) | `useTheme`                        | already client                                  |
| `docs/TocRail`           | `IntersectionObserver` scroll-spy | `{id, text}[]` — ~6 strings                     |
| `docs/DocsSearchShell`   | query state + `/` hotkey          | 10 entries (title, description, quadrant, href) |

Three consequences worth stating:

1. **The orthography card is a server component.** The reduced-motion fallback is pure CSS — a
   `@media (prefers-reduced-motion: reduce)` block forces pane 1 to `opacity: 1; transform: none`.
   No `useReducedMotion` hook, no client boundary, no hydration flash, and the static state is
   correct in the initial HTML.
2. **`MarketingHeader` stays a server component.** Rather than `usePathname()` to decide whether
   `Tools` / `How it works` are same-page fragments, the hrefs are always absolute (`/#tools`,
   `/#how`) — the App Router handles hash navigation on the current route, and
   `html { scroll-behavior: smooth }` supplies the animation. `ThemeToggle` remains the only client
   child.
3. **`DocsSearchShell` uses the RSC children-slot pattern.** The server hub page renders the quadrant
   grid and passes it as `children`; the client shell renders `children` when the query is empty and
   its own result list when not. The quadrant grid never ships as client JS.

### Data flow

```
/  (server)
└── Hero ── OrthographyCard          (CSS-only animation, no JS)
    VerbStrip
    HowItWorks
    StudioGrid ─┬─ FeaturedToolCard ×2 ── Waveform
                └─ SupportingToolRow ×4
    DocsBand
        ↑ all copy + hrefs from marketing/tools.ts and marketing/content.ts

/docs  (server)
└── listDocsByQuadrant()  ──►  DocsSearchShell (client)
                                 ├── children = QuadrantSection ×4 (server-rendered)
                                 │                 └── ArticleCard ×N  +  NewHereBox
                                 └── result list (client, filters the flat index)

/docs/[quadrant]/[slug]  (server)
└── getDocBySlug(raw mdx) ─┬─► extractH2Headings(raw)  ──►  TocRail (client)
                           ├─► estimateReadingTime(raw) ──►  meta row
                           └─► MDXRemote + mdxComponents  ──►  <article>
    getNeighbors()  ──►  NextArticleCard
```

Heading ids are derived server-side with the **same** `headingTextToSlug` the MDX renderer uses, so
the rail's `href`s and the rendered `h2` ids cannot drift.

### File plan

`[C]` create · `[E]` enhance · `[D]` delete

```
src/app/
  layout.tsx                              [E] next/font Inter + JetBrains_Mono → CSS vars
  globals.css                             [E] --font-sans/--font-mono + @theme wiring;
                                              ps-cyc / ps-strike / ps-wave; reduced-motion
                                              guard; scroll-behavior: smooth
  (marketing)/
    layout.tsx                            [E] SkipLink first; <main id="main">
    page.tsx                              [E] compose the six landing sections
    docs/page.tsx                         [E] hub: title block, search shell, quadrants
    docs/[quadrant]/[slug]/page.tsx       [E] pass headings + readingTime to DocsReader

src/components/marketing/
  primitives/
    Eyebrow.tsx                           [C] 11px/700 uppercase 0.2em foreground-faint
    HoverCard.tsx                         [C] the card hover rule (border→primary/35, shadow-md)
    Chip.tsx                              [C] variants: flagship | audience | quadrant
    EvidenceBlock.tsx                     [C] mono block on bg-background-tertiary
    HairlineGrid.tsx                      [C] gap-1px-over-border grid + bordered row stack
    CtaLink.tsx                           [C] primary | secondary | text, 3 sizes
  SkipLink.tsx                            [C]
  MarketingHeader.tsx                     [E] 56px, 1180px, nav, toggle, primary CTA
  Footer.tsx                              [E] flush 4px flag bar, 1180px, 3 links
  Hero.tsx                                [E] rewrite → left column (drops the screenshot)
  OrthographyCard.tsx                     [C] 4 panes, strike bars, static fallback
  VerbStrip.tsx                           [C]
  HowItWorks.tsx                          [C]
  StudioGrid.tsx                          [C] replaces ToolGrid
  FeaturedToolCard.tsx                    [C]
  SupportingToolRow.tsx                   [C]
  Waveform.tsx                            [C] 6 bars, bar 4 in --accent
  DocsBand.tsx                            [C]
  content.ts                              [C] hero/verb/how-it-works/band copy + link map
  tools.ts                                [E] tier field, new copy, per-tool action labels
  ToolGrid.tsx                            [D] → StudioGrid
  ToolCard.tsx                            [D] superseded by Featured/Supporting
  __tests__/
    ToolGrid.test.tsx                     [D] → StudioGrid.test.tsx
    StudioGrid.test.tsx                   [C] tier structure + no-rotation guard
    OrthographyCard.test.tsx              [C] 4 panes, delays, copy
    MarketingHeader.test.tsx              [C] nav, CTA label, toggle a11y
  docs/
    DocsReader.tsx                        [E] two-column shell + rail + meta + next card
    TocRail.tsx                           [C] "use client" — scroll-spy
    DocsSearchShell.tsx                   [C] "use client" — filter + "/" hotkey
    QuadrantSection.tsx                   [C] h2 + count + description + cards
    ArticleCard.tsx                       [C] anchor-is-the-card, h3 title, full description
    NewHereBox.tsx                        [C]
    NextArticleCard.tsx                   [C]
    Callout.tsx                           [E] 3-variant restyle, props unchanged
    Kbd.tsx                               [E] restyle to design spec
    Steps.tsx                             [E] 24px numeral, primary/0.1, keep min-w-0
    QuadrantChip.tsx                      [E] → the design's tag chip
    __tests__/
      DocsSearchShell.test.tsx            [C]
      TocRail.test.tsx                    [C]
      DocsHub.test.tsx                    [C] heading structure + no truncation

src/lib/docs/
  mdx-components.tsx                      [E] P1 fallback-pre fix + extractCodeChild + restyle
  headings.ts                             [C] extractH2Headings(rawMdx)
  reading-time.ts                         [C] estimateReadingTime(rawMdx)
  links.ts                                [C] editUrl(quadrant, slug), ISSUES_URL, REPO_URL
  __tests__/
    headings.test.ts                      [C]
    reading-time.test.ts                  [C]
    mdx-components.test.tsx               [C] P1 regression guard
```

### Key mechanisms

**P1-1 fix (two parts).** `extractCodeChild` currently bails when `element.props.children` is not a
`string`; MDX passes a single-child array for some fences, which is why the two ` ```text ` fences
(`try-skrebe-in-60-seconds.mdx:55`, `polish-a-draft-in-5-minutes.mdx:30`) fall through. Normalize
children to a string before the type check so those fences reach `CodeBlock`. **Independently**, give
the fallback `<pre>` all four overflow properties — the fallback must be safe on its own, because the
next unmatched fence shouldn't be able to break the page again.

**Callout variant mapping.** The design defines three variants; the component has four `type` props
and MDX content uses three of them (`note` ×7, `warning` ×5, `tip` ×3; `constraint` is unused). Map
`tip` → info, `warning` → warning, `note` → neutral, and `constraint` → warning styling. The prop
signature is unchanged, so **no MDX file is edited**.

**Reduced motion.** `ps-cyc` / `ps-strike` / `ps-wave` are disabled, and a companion rule pins pane 1
visible:

```css
@media (prefers-reduced-motion: reduce) {
  .ps-pane {
    animation: none;
    opacity: 0;
  }
  .ps-pane:first-child {
    opacity: 1;
    transform: none;
  }
  .ps-strike,
  .ps-bar {
    animation: none;
  }
  .ps-strike {
    clip-path: inset(0 0 0 0);
  }
}
```

**Hairline dividers.** `HairlineGrid` implements the gap trick (`gap: 1px` over a `var(--border)`
background with `overflow: hidden`) for the verb strip, and a bordered row stack with
`[&>*:not(:last-child)]:border-b` for the supporting rows — so no trailing border on the last row.

**Radii.** Every radius goes through `rounded-md` / `rounded-lg` / `rounded-xl` (which resolve from
`--radius`), never a literal px — the Kabuverdianu brand theme raises `--radius` to 10px.

---

## Implementation Phases

| Wave  | Theme                                                                                                                                             | Rationale                                                                                                |
| ----- | ------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| **1** | Foundation — fonts, tokens, keyframes, primitives, shell (header / footer / skip link / layout)                                                   | Everything downstream depends on the primitives and the keyframes; the shell is shared by both surfaces. |
| **2** | Landing page — hero + orthography card, verb strip, how-it-works, studio grid, docs band                                                          | The largest visual surface; self-contained once Wave 1 lands.                                            |
| **3** | Docs — hub (search, quadrants, cards, New here) and article (two-column, ToC rail, meta, next card)                                               | Shares the shell; independent of Wave 2.                                                                 |
| **4** | MDX + audit closeout — P1 `pre` fix, `extractCodeChild`, Callout/Kbd/Steps restyle, tests, responsive verification at 320/390/1440 in both themes | The regression guard for the audit's only page-breaking bug, plus the full test sweep.                   |

Waves 2 and 3 are independent of each other and can run in parallel after Wave 1.

## Risks

| Risk                                                                                         | Mitigation                                                                                                                                                                             |
| -------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `next/font` in the **root** layout changes typography on every app route, not just marketing | Self-hosted, `display: swap`, same family names the design system already documents. Visual spot-check of `/skrebe` and `/papia` before sign-off.                                      |
| Deleting `ToolGrid` / `ToolCard` breaks an unseen import                                     | Verified: the only importers are `(marketing)/page.tsx` and `ToolGrid.test.tsx`, both rewritten in this spec.                                                                          |
| `oklch(from …)` relative colors have narrower browser support than the rest of the sheet     | Already the codebase's established pattern (used throughout `globals.css` and existing components) — no new exposure. Tailwind's `/35` alpha shorthand is used where it is equivalent. |
| Sticky ToC + `scroll-margin-top` interaction drifts if the header height changes             | Both derive from the same 56px header; `scroll-mt-20` (80px) = header + 24px, documented at both call sites.                                                                           |
| Client-side search diverges from the server index                                            | The shell receives the index as props from the same `listDocs()` call that renders the quadrants — one source, no second fetch.                                                        |

## Out of scope

Application routes (`/skrebe`, `/papia`, `/dictionary`, `/glossary`, `/settings`, `/marketplace`);
`/docs/[quadrant]` beyond inheriting the shared shell; the 10 MDX content files; the prototype's
`Hub`/`Article` segmented control; the Panu di Terra texture.
