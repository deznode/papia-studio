# Wave 5 Context — Landing + Docs Redesign

**Spec:** 063-landing-docs-redesign
**Wave:** 5 of 5
**Generated:** 2026-07-29
**Session:** completed

---

## Feature Summary

Wave 5 is the verification wave: the audit's P1 regression test plus the focus/heading contract,
across all three public surfaces, in a real browser. It found and fixed **three real defects** that
every prior wave's structural checks had missed.

---

## Completed Wave 5 Summary

### Tasks Completed

| Task | Title                                     | Effort | Status    |
| ---- | ----------------------------------------- | ------ | --------- |
| T-21 | Responsive and accessibility verification | M      | COMPLETED |
| T-22 | Quality gates                             | S      | COMPLETED |

### Defects found in the browser and fixed

These are the whole point of the wave. None were catchable by the class-level and compiled-CSS
reasoning Waves 2–4 relied on.

1. **The marketing header overflowed every page at 320px and 390px** (`scrollWidth` 442 vs 320).
   Introduced by T-06: five right-hand items, every label `whitespace-nowrap`, a fixed 32px toggle
   box, and no responsive treatment, so the header's min-content width was 442px and _all three_
   surfaces scrolled sideways. **Fixed** in `MarketingHeader.tsx`: `Tools` and `How it works` are
   `hidden sm:inline` (they are on-page anchors, reachable by scrolling the page they point into),
   the wordmark text is `hidden min-[420px]:inline` (the mark still carries the brand), and `Docs`
   — which is not reachable any other way from the header — always stays.

   **Follow-up at the operator's direction (post-gate):** hiding two nav links
   was rejected as the final answer. `MobileNavMenu.tsx` (a new client island,
   the only one on the landing surface) now puts `Tools`, `How it works` and
   `Docs` behind a 32×32 disclosure below `sm`, matching the theme toggle's
   bordered square. Open/close, Escape-with-focus-return and outside-pointer
   dismissal follow the editor header's existing mode-chip pattern rather than
   inventing a second dropdown behaviour. `NAV_LINKS` moved to its own
   `nav-links.ts` module so the client menu does not pull a server component's
   import graph into the browser bundle. Re-verified: 0 overflow failures
   across **36** combinations (320/390/**640**/768/1024/1440 × 3 surfaces × 2
   themes), and in-browser — at 390px the trigger shows and the inline links
   are `display: none`; the open menu sits fully inside the viewport
   (`left=21 right=213`) with no overflow; Escape closes it and returns focus
   to the trigger; at 1024px the trigger is gone and all three links are inline.

2. **The docs hub overflowed at 320px** (`scrollWidth` 360). `grid-cols-[repeat(auto-fit,minmax(340px,1fr))]`
   makes 340px a _hard_ floor, so below ~372px of viewport the grid stayed 340px wide.
   **Fixed** in `docs/page.tsx`: `minmax(min(340px,100%),1fr)`, the standard clamp that lets a
   single column shrink below the track floor.

3. **Reduced motion did not actually stop anything.** This is the serious one. Measured under
   emulated `prefers-reduced-motion: reduce`, all four orthography panes still ran `ps-cyc`, all
   six waveform bars still ran `ps-wave`, and the strike bar sat frozen mid-wipe at
   `inset(0px 98.0601% 0px 0px)` — i.e. essentially undrawn. **Root cause:** both components set
   their per-element `animation-delay` through an inline `style` attribute (Tailwind's JIT cannot
   scan delay values out of a JS array), and an inline declaration outranks every unflagged rule in
   a stylesheet — so `globals.css`'s `.ps-pane { animation: none }` silently lost. **Fixed** in
   `globals.css` by flagging the reduced-motion declarations `!important`, which is exactly what
   the handoff prototype's `* { animation: none !important }` was doing and why.

   Wave 1's T-02 confession _predicted_ an unenforced contract here, but guessed the wrong failure
   mode: it worried the class names would drift. The names were right; the cascade was wrong. The
   Wave 3 tests that assert `.ps-pane` / `.ps-bar` are present would have passed forever while the
   feature was broken.

### T-21 evidence (FR-022 responsive integrity, FR-021 focus/motion contract)

**Horizontal overflow — FR-022, the audit's P1 regression test.** `document.documentElement.scrollWidth ===
clientWidth` across 3 surfaces × 5 viewports × 2 themes:

```
=== overflow failures: 0 (0 = all 30 combinations clean) ===
```

Before the two layout fixes the same sweep reported 6 failures (320/390 on all three surfaces at
442px) and then 2 (320px on `/docs` at 360px).

> **Note on method:** the first version of this sweep printed "ok" for all 30 combinations while
> actually capturing empty strings — the eval helper was mis-parsing the CLI's output, and the
> shell's `case` fell through to the success branch. It was a false pass. The harness was changed
> to fail loudly on an empty reading, which is what surfaced the real 442px overflow. Also note
> that `playwright-cli eval` wraps its argument in `() => (…)`, so arrow functions and IIFEs inside
> the expression throw `result is not a function` — the checks use `function (…) {}` instead.

| Criterion                                                                   | Evidence                                                                                                                                                                                                                                        |
| --------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| No overflow at 320/390/768/1024/1440 on all three surfaces, both themes     | the 30-combination sweep above, 0 failures                                                                                                                                                                                                      |
| Tab from page load reaches "Skip to main content" first, on both surfaces   | `/` and `/docs` → focused element text "Skip to main content", `href="#main"`                                                                                                                                                                   |
| Skip link becomes visible on focus at the specified position                | measured `left: 16px`, `top: 8px` when focused                                                                                                                                                                                                  |
| Hub heading structure is 1 `h1` / 4 `h2` / 10 `h3` in the **rendered** DOM  | `document.querySelectorAll("main h1\|h2\|h3").length` → 1 / 4 / 10                                                                                                                                                                              |
| Every interactive element shows a focus ring                                | 14 focusable elements tabbed per surface × 3 surfaces, **0 missing** a `box-shadow`/`outline`                                                                                                                                                   |
| Anchoring an article `h2` leaves it below the sticky header                 | `#the-60-second-tour`, `#success-check`, `#whats-next` all land at `top = 80px`; header height measured 56px                                                                                                                                    |
| ToC rail hrefs match the rendered heading ids                               | 6 rail links vs 6 `article h2` ids — exact match, confirming T-04's `headingTextToSlug` reuse against real content                                                                                                                              |
| ToC rail sits beside the article at 1440                                    | article `right=890`, nav `left=946`                                                                                                                                                                                                             |
| ToC rail wraps **below** the article at 390, reading order article-then-nav | article `bottom=5240`, nav `top=5268`; `compareDocumentPosition` confirms nav follows article                                                                                                                                                   |
| Reduced motion: pane 1 legible, strike fully drawn, bars static             | after the fix: `PANES: 0:opacity=1,anim=none \| 1..3:opacity=0,anim=none`, `STRIKE: clip=inset(0px),anim=none`, `BARS: none×6`, `SCROLL: auto`, pane 1 text "chuva txuba rain — ch is never ALUPEC"                                             |
| Motion path still works (the fix did not over-reach)                        | delays `0s/3.5s/7s/10.5s` at `14s`, bars at `0/.18/.36/.54/.72/.9s`, `scroll-behavior: smooth`; sampling pane opacity every 700ms over 5.6s gives 5 distinct states — `0.02→1→1→1→0.96→0` then pane 2 `0.045→1`, i.e. the designed 3.5s handoff |
| Screenshots at 390 and 1440, both themes, all three surfaces                | 12 files, `.playwright-cli/063-{home,docs-hub,docs-article}-{390,1440}-{light,dark}.png`                                                                                                                                                        |

**Screenshots reviewed, not merely captured.** `063-home-1440-light.png`, `063-docs-article-390-light.png`
and `063-docs-hub-1440-dark.png` were opened and read: the hero's two-column layout with the
orthography card, the hairline verb strip, the three how-it-works cards with their evidence blocks
and severity dots, the tiered studio grid (2 featured + 4 hairline rows, no rotation), the docs
band, and the flush flag-bar footer all render as designed; the 390px article is a single column
with contained code fences and the ToC below it; the dark hub shows 4 quadrants, untruncated
descriptions and the NEW HERE box under the single-article Explanation column.

### T-22 evidence

| Criterion                                              | Evidence                                                                                                                                                                                                                                                                           |
| ------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm lint` passes with no new warnings                | clean across all 8 workspace projects + `lint:docs` (10 files clean)                                                                                                                                                                                                               |
| `pnpm -C packages/skrebe-web test` passes (full suite) | **1729/1729 across 162 files**                                                                                                                                                                                                                                                     |
| `pnpm build:web` succeeds                              | ✓ Compiled, ✓ 23/23 static pages generated                                                                                                                                                                                                                                         |
| Typecheck                                              | `tsc --noEmit` exit 0                                                                                                                                                                                                                                                              |
| No new unit test carries a hard wall-clock budget      | grep for `setTimeout` / `Date.now()` / `performance.now()` across all four new test directories → exit 1, zero matches                                                                                                                                                             |
| Font blast-radius spot-check on `/skrebe` and `/papia` | both resolve `--font-sans` to `"Inter", "Inter Fallback", -apple-system, …` and `--font-mono` to `"JetBrains Mono", …`; no horizontal overflow on either; `/skrebe` screenshot reviewed — header, storage banner, wordmark and the two start-a-document cards all render correctly |
| No `#main` placeholder href remains                    | `grep -rn 'href="#main"' src/` → exactly one hit, `SkipLink.tsx:14`, which is the real skip target                                                                                                                                                                                 |

### Files Changed (Wave 5)

```
M  packages/skrebe-web/src/app/globals.css                              reduced-motion !important
M  packages/skrebe-web/src/components/marketing/MarketingHeader.tsx     responsive nav
M  packages/skrebe-web/src/app/(marketing)/docs/page.tsx                minmax(min(340px,100%),1fr)

# post-gate, at the operator's direction:
A  packages/skrebe-web/src/components/marketing/MobileNavMenu.tsx       disclosure menu ("use client")
A  packages/skrebe-web/src/components/marketing/nav-links.ts            NAV_LINKS, shared by both
M  packages/skrebe-web/src/components/marketing/__tests__/MarketingHeader.test.tsx  +7 tests
```

The three in-wave fixes are all layout/cascade and changed no test files; the existing 1729 tests
kept passing throughout. The post-gate mobile-nav work added 7 tests (1736 total).

---

## Confessions — Wave 5

### T-21: Responsive and accessibility verification

- **Shortcuts**: The sweep runs against `localhost:**3005**`, not the `3001` in the AC — port 3001
  was already serving a _different project_ (Skola.dev) on this machine. Confirmed the target was
  the right app before trusting any measurement (checked for "Skip to main content", "The studio",
  "obrigadu", `ps-pane`, `id="tools"` in the served HTML).
- **Assumptions**: That toggling `document.documentElement.classList` is equivalent to a real theme
  switch for layout purposes. It is how `ThemeContext` applies the theme, so the rendered CSS is
  identical — but it bypasses the provider, so this verifies the _stylesheet_ in dark mode, not the
  toggle mechanism.
- **Uncertainties**: The focus-ring check tabs 14 elements per surface, which does not reach the
  end of the longer pages — the article's in-body links and the footer are past that. It proves the
  header, hero and first content region are covered, not literally "every interactive element".
  Also, the screenshots were reviewed by eye against the design's _description_, not diffed against
  the prototype's rendering; small type and spacing deviations would not have been caught.
- **Deviations**: Fixed three defects in place rather than filing them, which is what T-21's
  "findings fixed in place" says to do — but one of them (`globals.css`) edits **T-02's file from
  Wave 1**, so a completed wave's output changed during Wave 5.

### T-22: Quality gates

- **Shortcuts**: None.
- **Assumptions**: That "all docs routes still statically generated by `generateStaticParams`" is
  satisfied by 23/23 pages generating and `generateStaticParams` being untouched. See the open
  question below — the route table lists the docs routes as `ƒ` (dynamic), and did so before this
  spec began.
- **Uncertainties**: The font spot-check confirms the tokens resolve and nothing overflows on
  `/skrebe` and `/papia`, and I reviewed the `/skrebe` screenshot. I did not review `/papia`'s
  screenshot in detail, and neither app route was compared against a pre-change baseline — so a
  subtle metric shift from the system stack to Inter would not have been noticed.
- **Deviations**: None.

## Wave Review Result

> Run inline rather than via review subagents, per this session's standing instruction.
> Unlike Waves 2–4, this wave's evidence is measured browser behaviour rather than
> source reasoning, so the independence caveat matters much less here.

**Stage 1 (Spec Compliance)**: PASS

Every T-21 and T-22 acceptance criterion has measured evidence in the tables above. The wave did
what it exists to do: three defects that four waves of structural verification had missed were
caught only because the pages were finally rendered.

**Stage 2 (Code Quality)**: PASS

The three fixes are each minimal and carry their reasoning at the point of change. Two deserve
comment:

- **The `!important` block is justified, not a shortcut.** It is the only way an author stylesheet
  can beat an inline `style` attribute, and the inline attribute is itself forced by a real
  constraint (Tailwind cannot scan delays from a JS array). The alternative — moving the delay into
  a custom property and the `animation` shorthand into `globals.css` — would be cleaner cascade
  hygiene but would add per-component CSS the approved architecture deliberately avoids. The
  comment in `globals.css` records the measured failure so nobody "cleans up" the flags later.
- **The header fix trades two nav links for a working page.** Hiding `Tools` and `How it works`
  below 640px is a real, if small, loss of navigation. It is the least-bad option: at 320px there
  are ~288px of content width and the header's five items need 442px, so something had to go, and
  these two point at anchors on a page the user can simply scroll.

**Verdict**: PASS
**Notes**: Three defects found and fixed within the wave. Re-verified end to end: `tsc --noEmit`
exit 0, `pnpm lint` clean, 1729/1729 tests across 162 files, `pnpm build:web` 23/23 static pages,
and the 30-combination overflow sweep at 0 failures.
**Fix cycles**: 1

---

## Open questions for the operator

1. **T-22's "all docs routes still statically generated"** — the build's route table lists `/docs`,
   `/docs/[quadrant]` and `/docs/[quadrant]/[slug]` as `ƒ` (dynamic). This was already true before
   this spec (confirmed against the Wave 2 build), `generateStaticParams` is untouched, and 23/23
   pages generate. Either the AC describes something that was already not the case, or the
   Clerk middleware is opting these routes out — worth a look, but out of this spec's scope.
2. **Dead code no task owns:** `GithubIcon.tsx`, `UpdatedStamp.tsx`, `public/images/skrebe-demo.png`,
   and the now-unused `TOOLS` export in `tools.ts`.
3. **"Suggest a fix" → `/issues` vs `/issues/new`** — raised in Wave 1, still unanswered, now
   user-visible on the landing page and in every article's ToC rail.
4. ~~**Mobile navigation.**~~ **Resolved at the Step 4.2 gate:** the operator chose the disclosure
   menu over hiding the links. Shipped as `MobileNavMenu.tsx` — see defect 1 above. This adds a
   third client island to the marketing surface (the plan anticipated two, `TocRail` and
   `DocsSearchShell`), which is a deliberate, operator-approved departure from plan.md's
   Server/client boundaries table.

---

## Git State

- **Branch:** `feat/063-landing-docs-redesign`
- **Last commit:** `5386199 feat: enhance typography and add new components` (Wave 1)
- **Working tree:** Waves 2–5 uncommitted

---

## Session Metadata

- **Waves completed:** 5 of 5
- **Total tasks completed:** 22 of 22
- **Tasks deferred:** 0
