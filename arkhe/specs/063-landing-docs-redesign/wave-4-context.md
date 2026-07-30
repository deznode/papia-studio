# Wave 4 Context — Landing + Docs Redesign

**Spec:** 063-landing-docs-redesign
**Wave:** 4 of 5
**Generated:** 2026-07-29
**Session:** completed

---

## Feature Summary

Wave 4 rebuilds both docs surfaces — the hub (`/docs`) and the article
(`/docs/[quadrant]/[slug]`) — and closes the audit's **only page-breaking bug** (P1-1, the unstyled
fallback `<pre>`), plus P2-1 (hub card titles were not headings) and P2-2 (no table of contents).

**Spec path:** `arkhe/specs/063-landing-docs-redesign/`

---

## Architecture Overview

Wave 4 adds exactly the **two client islands the plan allows**: `docs/TocRail` (IntersectionObserver
scroll-spy) and `docs/DocsSearchShell` (query state + `/` hotkey). Everything else stays server-
rendered. `DocsSearchShell` uses the RSC slot pattern with **two** slots — `header` (the title
block) and `children` (the quadrant grid) — so neither ships as client JS.

---

## Completed Wave 4 Summary

### Tasks Completed

| Task | Title                                 | Effort | Status    |
| ---- | ------------------------------------- | ------ | --------- |
| T-15 | Docs hub — quadrants, cards, New here | M      | COMPLETED |
| T-16 | Docs search shell                     | M      | COMPLETED |
| T-17 | ToC rail with scroll-spy              | M      | COMPLETED |
| T-18 | Article two-column shell              | L      | COMPLETED |
| T-19 | MDX components — **P0** overflow fix  | M      | COMPLETED |
| T-20 | Callout, Kbd, Steps, QuadrantChip     | M      | COMPLETED |

### Files Changed

```
M  packages/skrebe-web/src/app/(marketing)/docs/page.tsx                          (rewritten)
M  packages/skrebe-web/src/app/(marketing)/docs/[quadrant]/[slug]/page.tsx
M  packages/skrebe-web/src/lib/docs/mdx-components.tsx                            (P0 fix + restyle)
M  packages/skrebe-web/src/components/marketing/docs/DocsReader.tsx               (rewritten)
M  packages/skrebe-web/src/components/marketing/docs/Callout.tsx
M  packages/skrebe-web/src/components/marketing/docs/Kbd.tsx
M  packages/skrebe-web/src/components/marketing/docs/Steps.tsx
M  packages/skrebe-web/src/components/marketing/docs/QuadrantChip.tsx
A  packages/skrebe-web/src/components/marketing/docs/QuadrantSection.tsx
A  packages/skrebe-web/src/components/marketing/docs/ArticleCard.tsx
A  packages/skrebe-web/src/components/marketing/docs/NewHereBox.tsx
A  packages/skrebe-web/src/components/marketing/docs/DocsSearchShell.tsx          "use client"
A  packages/skrebe-web/src/components/marketing/docs/TocRail.tsx                  "use client"
A  packages/skrebe-web/src/components/marketing/docs/NextArticleCard.tsx
A  packages/skrebe-web/src/components/marketing/docs/__tests__/DocsHub.test.tsx
A  packages/skrebe-web/src/components/marketing/docs/__tests__/DocsSearchShell.test.tsx
A  packages/skrebe-web/src/components/marketing/docs/__tests__/TocRail.test.tsx
A  packages/skrebe-web/src/lib/docs/__tests__/mdx-components.test.tsx
```

### Test Status

- **Tests added:** 25 (7 DocsHub, 9 DocsSearchShell, 5 TocRail, 5 mdx-components)
- **Tests passing:** 1729/1729 across 162 files
- **Typecheck:** `tsc --noEmit` exit 0
- **Lint:** `pnpm lint` clean
- **Build:** `pnpm build:web` succeeds, 23/23 static pages
- **Placeholders:** grep over `src/components/marketing/`, `src/lib/docs/`, `src/app/(marketing)/` → exit 1, zero matches

### Commits

```
(none — wave implemented on the working tree; branch head is still 5386199)
```

### Acceptance-criteria evidence (Gate 5)

**T-19 / FR-018 — the P0 fix (verified by mutation, not just by test-passing)**

| Criterion                                                                          | Evidence                                                                                                                                                                                                                         |
| ---------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Fallback `<pre>` carries all four containment properties                           | `mdx-components.tsx:189`; test "gives the fallback pre every containment property it needs" asserts each of the four by name                                                                                                     |
| Fallback carries the design's visual spec (mono 13px/1.6, border, radius, padding) | `mdx-components.tsx:189`                                                                                                                                                                                                         |
| `extractCodeChild` normalises children to a string before the type check           | `mdx-components.tsx:45-58,70-71`                                                                                                                                                                                                 |
| The array-shaped fence now reaches `CodeBlock`                                     | test "routes an array-wrapped fence to the highlighted path, not the fallback" — **re-ran this test against the pre-fix `typeof text !== "string"` implementation and confirmed it fails**, so the guard is real and not vacuous |
| A fence holding real elements still falls back                                     | test "still falls back when the fence holds real elements"                                                                                                                                                                       |
| `CodeBlock`'s wrapper carries containment                                          | `mdx-components.tsx:23` (`max-w-full min-w-0`, inner `pre` scrolls) — see Key Decisions for the deviation                                                                                                                        |
| `h2` 22px/700/`-0.02em` with `scroll-mt-20`, ids from `headingTextToSlug`          | `mdx-components.tsx:87-92`; test "offsets anchored headings below the sticky header" asserts both the class and the id                                                                                                           |
| Body `p` 16px/1.65; inline `code` mono 13.5px, `rounded-[4px]`, 2px 5px            | `mdx-components.tsx:123,170-175`                                                                                                                                                                                                 |
| `ul`/`ol` 16px, `pl-5`, gap 8px                                                    | `mdx-components.tsx:125-136`                                                                                                                                                                                                     |

**T-15 / FR-013 (title block), FR-014, FR-015**

| Criterion                                                                      | Evidence                                                                                                          |
| ------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------- |
| Title block wraps, `items-end`, space-between, `gap:28px`, `mb`                | `DocsSearchShell.tsx:76` (the shell owns this row — see Key Decisions)                                            |
| Page padding + 1180px column                                                   | `docs/page.tsx:38-40`                                                                                             |
| `h1` `clamp(32px,4.4vw,46px)`/800/`-0.04em`/`leading-[1.02]`; lead             | `docs/page.tsx:44-51`                                                                                             |
| Quadrant grid `minmax(340px,1fr)`, `gap: clamp(28px,4vw,48px)`, Diátaxis order | `docs/page.tsx:54-65` (order from `QUADRANTS`)                                                                    |
| `QuadrantSection` header row, count with correct plural, borders               | `QuadrantSection.tsx:28-36`; test "pluralises the article count correctly"                                        |
| `ArticleCard`: anchor **is** the card, `h3` 14.5px/600 + `p` 13.5px            | `ArticleCard.tsx:16-27`; test "wraps each card in a single anchor covering the whole card"                        |
| **`line-clamp-2` removed** — descriptions render in full                       | test "renders long descriptions in full"                                                                          |
| `NewHereBox` only while Explanation holds exactly one article                  | `QuadrantSection.tsx:56`; test "shows the New here box only under a single-article Explanation" (both directions) |
| Quadrant `h2` no longer wraps a `Link`                                         | test "makes the quadrant heading a plain heading, not a link"                                                     |
| Heading structure is 1 `h1` / 4 `h2` / 10 `h3`                                 | test "has a 1 / 4 / 10 heading structure"                                                                         |
| Counts and cards from `listDocsByQuadrant()` — no hard-coded lists             | `docs/page.tsx:25`                                                                                                |

**T-16 / FR-013**

| Criterion                                                 | Evidence                                                                                                     |
| --------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| `"use client"`, props `entries` + slots                   | `DocsSearchShell.tsx:1,29-38`                                                                                |
| Field styling, 16×16 `Search`, borderless input, `/` hint | `DocsSearchShell.tsx:78-98`                                                                                  |
| `focus-within:border-ring` + `ring-2 ring-ring`           | `DocsSearchShell.tsx:78`                                                                                     |
| Empty query renders `children`; non-empty renders results | tests "renders the server-rendered quadrant grid…", "filters by title and replaces the grid with results"    |
| Case-insensitive over title **and** description           | tests "filters by description too, not just title", "is case-insensitive"                                    |
| "N results" announced via `aria-live="polite"`            | test "announces the result count"                                                                            |
| Zero matches renders a message, never a blank region      | test "says so when nothing matches, rather than rendering a blank region"                                    |
| `/` focuses the field and does not type the slash         | test "focuses the field on '/' without typing the slash" (asserts `defaultPrevented` **and** an empty value) |
| `/` is not hijacked while typing in a field               | test "does not hijack '/' while the user is already typing in a field"                                       |
| `Escape` clears and blurs                                 | test "clears the query on Escape and restores the grid"                                                      |
| Listener removed on unmount                               | `DocsSearchShell.tsx:70`                                                                                     |

**T-17 / FR-019**

| Criterion                                                                  | Evidence                                                                   |
| -------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| `"use client"`, props `headings` + `editUrl`                               | `TocRail.tsx:1,23-29`                                                      |
| `Eyebrow` ON THIS PAGE `mb-3`; `border-l` item container                   | `TocRail.tsx:61,63`                                                        |
| Link 13px/1.45, padding 6px 12px, `border-l-2`, `-ml-px`                   | `TocRail.tsx:70`                                                           |
| Active: `text-foreground` + `border-l-primary` + `aria-current="location"` | test "marks the intersecting heading as the current location"              |
| `IntersectionObserver` with `rootMargin: "-80px 0px -70% 0px"`             | `TocRail.tsx:48`                                                           |
| Observer disconnected on unmount                                           | test "disconnects the observer on unmount"                                 |
| Footer links, both new tab                                                 | test "links out to edit and report, both in a new tab"                     |
| **Returns `null` for `[]`**                                                | test "returns null when there are no headings" (asserts empty `innerHTML`) |
| One link per heading with matching `href`                                  | test "renders one link per heading with a matching href"                   |

**T-18 / FR-016, FR-017, FR-020**

| Criterion                                                      | Evidence                                                                                                  |
| -------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| Outer 1180px, padding, `flex flex-wrap items-start`, gap       | `DocsReader.tsx:46-48`                                                                                    |
| **`flex-wrap`, never `wrap-reverse`**                          | `DocsReader.tsx:47`                                                                                       |
| DOM order `<article>` then `<nav>`; the stated flex bases      | `DocsReader.tsx:49,105-108`                                                                               |
| Breadcrumb 13px, wraps, `gap:8px`, separators `aria-hidden`    | `DocsReader.tsx:50-76`                                                                                    |
| Trailing crumb **not truncated** (`line-clamp-1` removed)      | `DocsReader.tsx:75`                                                                                       |
| Meta row: `QuadrantChip` + "Updated {date} · {N} min read"     | `DocsReader.tsx:78-88`                                                                                    |
| Date inside `<time datetime>`                                  | `DocsReader.tsx:83-85`                                                                                    |
| `h1` `clamp(30px,3.8vw,40px)`/800/`leading-[1.08]`/`-0.035em`  | `DocsReader.tsx:90`                                                                                       |
| Route passes headings, reading time and edit URL from T-04     | `[slug]/page.tsx:50-52`                                                                                   |
| `NextArticleCard` via `HoverCard`, omitted when `next` is null | `DocsReader.tsx:99`, `NextArticleCard.tsx:12-30`                                                          |
| Old prev/next two-up grid replaced                             | `DocsReader.tsx` no longer imports `ChevronLeft`/`ChevronRight`; route destructures only `next`           |
| Read time and date render server-side                          | `DocsReader.tsx:26-33` is a plain function in a server component — no `Date.now()`, no hydration mismatch |
| Build succeeds                                                 | 23/23 static pages                                                                                        |

**T-20 / FR-018**

| Criterion                                                                     | Evidence                                                                                 |
| ----------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| `Callout` `border` + `border-l-[3px]`, `rounded-lg`, 16px 18px                | `Callout.tsx:48`                                                                         |
| Title 13.5px/600; body 14px/1.6 `foreground-muted`                            | `Callout.tsx:52-54`                                                                      |
| Variant mapping incl. `constraint` → warning                                  | `Callout.tsx:22-41`                                                                      |
| **`CalloutType` signature unchanged** — no MDX file edited                    | `Callout.tsx:4` identical to before; `git status` shows no changes under `content/docs/` |
| Icons `aria-hidden`                                                           | `Callout.tsx:50`                                                                         |
| `Kbd` mono 12px, `bg-background-tertiary`, `border`, `rounded-[4px]`, 2px 6px | `Kbd.tsx:9`                                                                              |
| `Steps` `list-none`, `gap:22px`, `li` flex `gap:16px`                         | `Steps.tsx:10-12`                                                                        |
| Numeral `aria-hidden` 24×24 `bg-primary/10 text-primary` 12px/600             | `Steps.tsx:13-19`                                                                        |
| Content column **keeps `min-w-0`**                                            | `Steps.tsx:23-25`, with a comment naming it as the P1 mechanism                          |
| `QuadrantChip` becomes `Chip variant="quadrant"`                              | `QuadrantChip.tsx:16`                                                                    |
| No content file relies on `constraint`                                        | `grep -rc 'type="constraint"' content/docs/` → no non-zero hits                          |

### Key Decisions

- **`CodeBlock`'s wrapper does not take all four properties literally.** It gets `max-w-full min-w-0`
  and keeps `overflow-hidden` (to clip the highlighted block to its radius) with the inner `pre`
  as the scroller. `whitespace-pre-wrap` on a syntax-highlighted block would reflow its lines, and
  `overflow-x-auto` on the same element as `overflow-hidden` is self-contradictory. The **fallback**
  `<pre>` — which has no inner scroller and is the element that actually broke — takes all four
  literally, which is what the AC's "must be safe on its own" is protecting.
- **`DocsSearchShell` owns the title row.** The field sits _inside_ that row while the results
  replace what sits _below_ it, so one component has to straddle both. It takes the title block as
  a second server-rendered slot (`header`) rather than rendering it, keeping the `h1` out of the
  client bundle.
- **The ToC's active heading is computed from an accumulated set**, not from the current callback's
  entries. An IntersectionObserver callback only carries headings whose intersection _changed_, so
  reading `entries[0]` highlights whichever heading last crossed the boundary — which reads as the
  rail jumping backwards when scrolling up.
- **The live region is always mounted.** Inserting an `aria-live` element at the same moment its
  content first appears is unreliably announced; the region now exists from first render and only
  its text changes.

### Notes

- **The docs routes are listed as `ƒ` (dynamic) in the build output.** This is **pre-existing** —
  the Wave 2 build, before any Wave 4 change, printed the same `ƒ /docs`, `ƒ /docs/[quadrant]`,
  `ƒ /docs/[quadrant]/[slug]`. `generateStaticParams` is untouched and 23/23 pages still generate.
  T-22's AC says "still statically generated", so this needs the operator's read: either the AC
  describes something that was already not true, or the middleware is opting these routes out.
- `src/components/marketing/docs/UpdatedStamp.tsx` is now **orphaned** — `DocsReader` renders the
  date inline inside a `<time>` element so it can sit in the same sentence as the read time. Joins
  `GithubIcon.tsx` on the dead-code list.
- `getNeighbors` still computes `prev`; the route now destructures only `next`. The helper is
  shared, so it was left alone.

---

## Confessions — Wave 4

### T-15: Docs hub

- **Shortcuts**: The `DocsHub` test renders `QuadrantSection` ×4 with a fixture rather than the real
  page, because the page is an async server component that reads the filesystem. The 1/4/10 heading
  count therefore proves the _component_ structure against a 10-article fixture, not that
  `content/docs/` currently holds exactly 10 articles.
- **Assumptions**: That the `NewHereBox` copy is mine to write. The handoff specifies the box, its
  eyebrow and its link label, but the body sentence is not in the README — I wrote it.
- **Uncertainties**: None material.
- **Deviations**: None.

### T-16: Docs search shell

- **Shortcuts**: The filter is a substring match, not fuzzy or token-aware. "seconds Skrebe" matches
  nothing even though both words appear in a title. The AC only asks for case-insensitive matching
  over title and description.
- **Assumptions**: That `type="search"` is acceptable. It gives the right role for testing and
  semantics, but some browsers render a native clear button inside the field that the design does
  not show.
- **Uncertainties**: The `/` hotkey listens on `window` for the whole hub. If a future dialog opens
  on this page with a non-input focus target, `/` will steal focus to the search field. The
  typing-guard covers inputs, textareas and contenteditable, which is the realistic set today.
- **Deviations**: The title block moved _into_ this component as a `header` slot — see Key
  Decisions. tasks.md describes the field's own styling but not who owns the row it sits in.

### T-17: ToC rail

- **Shortcuts**: None.
- **Assumptions**: That `-70%` as the bottom `rootMargin` gives the intended feel. It is the
  handoff's value, but I have never watched it track a real scroll — the test drives the observer
  callback by hand, so it verifies the _logic_, not the _feel_.
- **Uncertainties**: The rail observes `document.getElementById(...)` in an effect. If MDX content
  ever renders headings asynchronously, the observer would attach to nothing and the rail would
  silently never highlight. Today MDX is server-rendered so the ids exist before hydration.
- **Deviations**: None.

### T-18: Article two-column shell

- **Shortcuts**: `formatUpdated` uses `toLocaleDateString("en-US", …)` with an explicit UTC time
  zone. Hard-coding the locale is what keeps server and client output identical; it also means the
  date is always US-formatted regardless of the reader.
- **Assumptions**: That dropping `prev` entirely is right. The design shows only a next card, and
  the breadcrumb goes back — but a reader mid-quadrant now has no one-click way backwards.
- **Uncertainties**: **The two-column layout is untested and unseen.** Every claim about it — that
  the rail wraps _below_ the article at 390px, that the sticky offset clears the header, that
  reading order is article-then-nav — is structural reasoning about the classes I wrote, not
  observed behaviour. This is the single largest untested surface in the wave and it is exactly
  what T-21 exists to check.
- **Deviations**: Added a `headings.length > 0` guard around the `<nav>` in `DocsReader` as well as
  the `null` return inside `TocRail`. The AC only asks for the latter, but an empty `nav` still
  claims a 210px flex basis, so a short article would render its text column narrower for a rail
  that is not there.

### T-19: MDX components — the P0 fix

- **Shortcuts**: None.
- **Assumptions**: That `flattenText` returning `null` for anything that is not a string, number or
  array-of-those is the right boundary. A fence containing real elements still takes the fallback —
  which is now safe, so that is a correct outcome rather than a bug.
- **Uncertainties**: The first test ("routes a bare-string fence to the highlighted path") asserts
  the _absence_ of a fallback `<pre>`, because `CodeBlock` is async and renders nothing
  synchronously in jsdom. On its own that assertion would pass even if the component rendered
  nothing at all; it is only meaningful next to the third test, which proves the fallback _does_
  appear when it should. I checked this by mutation rather than trusting it: reverting
  `flattenText` to the old `typeof` check makes the array test fail and the others pass, which is
  the discrimination the guard needs.
- **Deviations**: `CodeBlock`'s wrapper does not take `whitespace-pre-wrap` or a literal
  `overflow-x-auto` — see Key Decisions.

### T-20: Callout, Kbd, Steps, QuadrantChip

- **Shortcuts**: No test was added for any of these four. plan.md lists none, and the meaningful
  assertion (that all 15 MDX usages still render) is covered by the build.
- **Assumptions**: That dropping the `Lock` icon for `constraint` is fine. Mapping `constraint` to
  warning styling implies the warning icon; the distinct lock glyph is gone. Nothing uses
  `constraint` today.
- **Uncertainties**: `Callout`'s `bg-primary/4` and `bg-warning/6` are unusual alpha steps. They
  compile (Tailwind accepts arbitrary opacity values), but I did not check them in the built sheet,
  and at 4% the tint may be invisible in dark mode.
- **Deviations**: `Kbd` lost its `min-w-[1.75rem]` and inset shadow. The design specifies only the
  border, background, radius, padding and type; the old key-cap shadow is not in it. Single-character
  keys will now be narrower than before.

## Wave Review Result

> Run inline rather than via review subagents: this session carries a standing
> instruction not to spawn agents unless the operator asks. Both stages' criteria
> were applied against the actual diff. Same independence caveat as Waves 1–3.

**Stage 1 (Spec Compliance)**: PASS

Every acceptance criterion for T-15 … T-20 has file:line or test evidence. Three things checked
rather than assumed:

- **The P0 fix was verified by mutation.** Reverting `extractCodeChild` to the pre-fix
  `typeof text !== "string"` check makes exactly one test fail — the array-shaped fence — and
  restoring it makes it pass. The guard discriminates; it is not a test that would pass either way.
- **No MDX content file was edited.** `Callout`'s prop signature is byte-identical, and
  `git status` shows nothing under `content/docs/`.
- **The dynamic-route observation is pre-existing**, confirmed against the Wave 2 build output
  captured earlier in this session, so it is not a Wave 4 regression.

**Stage 2 (Code Quality)**: ISSUES → fixed → PASS

1. **Important — the result-count live region was mounted at the same moment it got content.**
   `aria-live` regions inserted simultaneously with their text are unreliably announced; several
   screen readers only watch regions that existed before the mutation. So the "N results"
   announcement the AC asks for would have been silent in practice. **Fixed:** the region is now
   always mounted and only its text changes, `sr-only` while the query is empty
   (`DocsSearchShell.tsx:101-113`).
2. **Important — the ToC's active heading was read from a single callback's entries.** An
   IntersectionObserver callback carries only the headings whose intersection _changed_, so
   `entries[0]` is whichever heading last crossed the boundary — not the topmost visible one. The
   rail would appear to jump backwards while scrolling up. **Fixed:** intersection state is
   accumulated in a `Set` and the active id is the first heading in document order still in it
   (`TocRail.tsx:36-58`).
3. **Minor — an empty `<nav>` still claimed a 210px flex basis.** `TocRail` correctly returns
   `null` for a heading-less article, but its wrapper in `DocsReader` rendered regardless, so a
   short article's text column was narrowed for a rail that was not there. **Fixed:** guarded the
   wrapper too (`DocsReader.tsx:101-112`).

Strengths: the P0 guard was validated by breaking it rather than by watching it pass, which is the
only way to know a regression test regresses; `DocsSearchShell`'s two-slot design keeps the entire
quadrant grid and the `h1` out of the client bundle while still letting one component own a layout
that straddles them; the `/` hotkey test asserts `defaultPrevented` _and_ that the field's value
stays empty, so it catches the "focused but also typed a slash" failure the AC calls out;
`Steps.tsx` names `min-w-0` as the P1 mechanism at the line itself, so it is not removed as
dead-looking CSS later.

Not fixed, flagged instead: the orphaned `UpdatedStamp.tsx`, the pre-existing dynamic docs routes,
and the fact that the entire two-column article layout is verified structurally rather than
visually. All recorded in Notes/Confessions and owned by T-21/T-22.

**Verdict**: PASS
**Notes**: Two Important and one Minor issue found and fixed within the wave; re-verified with
`tsc --noEmit` (exit 0), `pnpm lint` (clean), 1729/1729 tests across 162 files, and a successful
build (23/23 static pages).
**Fix cycles**: 1

---

## Next Wave: Wave 5 — Verification

### Tasks

| Task | Title                                     | Effort | Dependencies Met?      |
| ---- | ----------------------------------------- | ------ | ---------------------- |
| T-21 | Responsive and accessibility verification | M      | Yes (T-14, T-16, T-18) |
| T-22 | Quality gates                             | S      | After T-21             |

### What Wave 5 must actually check

Everything below is currently **unverified in a browser** — Waves 2–4 verified structure, classes
and compiled CSS, never rendered pixels:

- No horizontal overflow at 320/390/768/1024/1440 on `/`, `/docs`, and
  `/docs/tutorial/try-skrebe-in-60-seconds`, in **both** themes — the P1-1 regression test.
- Tab from page load reaches "Skip to main content" first, and it becomes visible on focus.
- The orthography card's 14s cycle, and its reduced-motion static state (legible pane 1, fully
  drawn strike); the waveform static under reduced motion.
- The ToC rail wraps **below** the article at 390px, and the sticky offset clears the header when
  anchoring an `h2`.
- Font blast radius: `/skrebe` and `/papia` under the new Inter + JetBrains Mono tokens (T-01's one
  change that leaves the marketing surface).

### Open questions for the operator

1. **T-22's "all docs routes still statically generated"** — they are listed `ƒ` (dynamic) and were
   before this spec. Is the AC wrong, or is this a real pre-existing regression to chase?
2. **Dead code, unowned by any task:** `GithubIcon.tsx`, `UpdatedStamp.tsx`,
   `public/images/skrebe-demo.png`, and the now-unused `TOOLS` export.
3. **"Suggest a fix" → `/issues` vs `/issues/new`** — raised in Wave 1, still unanswered, now
   user-visible on both the landing page and every article's ToC rail.

---

## Git State

- **Branch:** `feat/063-landing-docs-redesign`
- **Last commit:** `5386199 feat: enhance typography and add new components` (Wave 1)
- **Working tree:** Waves 2–4 uncommitted

---

## Resume Instructions

```bash
/core:develop @arkhe/specs/063-landing-docs-redesign/
```

---

## Session Metadata

- **Waves completed:** 4 of 5
- **Total tasks completed:** 20 of 22
- **Tasks deferred:** 0
- **Remaining waves:** 5
