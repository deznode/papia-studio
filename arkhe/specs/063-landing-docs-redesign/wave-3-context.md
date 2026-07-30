# Wave 3 Context — Landing + Docs Redesign

**Spec:** 063-landing-docs-redesign
**Wave:** 3 of 5
**Generated:** 2026-07-29
**Session:** completed

---

## Feature Summary

Recreate the high-fidelity design handoff at `.claude-design/design_handoff_landing_and_docs/`
across the three public surfaces, and close the actionable findings of the 2026-07-29 UX audit.
Wave 3 delivers the whole of `/`.

**Spec path:** `arkhe/specs/063-landing-docs-redesign/`

---

## Architecture Overview

**Utilities + shared primitives.** Off-scale design values inline as Tailwind arbitrary values;
repeated idioms as small server components under `components/marketing/primitives/`.

Wave 3 adds **no client components**. The whole landing page — including the animated orthography
card and the waveform — is server-rendered; both animations are CSS-only, and their reduced-motion
fallbacks come from `globals.css` (T-02) rather than a `useReducedMotion` hook.

---

## Completed Wave 3 Summary

### Tasks Completed

| Task | Title                                        | Effort | Status    |
| ---- | -------------------------------------------- | ------ | --------- |
| T-08 | Hero left column                             | M      | COMPLETED |
| T-09 | OrthographyCard                              | M      | COMPLETED |
| T-10 | Three-verb strip                             | S      | COMPLETED |
| T-11 | "How it works" band                          | M      | COMPLETED |
| T-12 | The studio — tiered tool grid                | L      | COMPLETED |
| T-13 | Docs + contribute band                       | M      | COMPLETED |
| T-14 | Compose the landing page and retire ToolGrid | S      | COMPLETED |

### Files Changed

```
M  packages/skrebe-web/src/app/(marketing)/page.tsx
M  packages/skrebe-web/src/components/marketing/Hero.tsx                    (rewritten)
M  packages/skrebe-web/src/components/marketing/tools.ts                    (restructured by tier)
A  packages/skrebe-web/src/components/marketing/content.ts
A  packages/skrebe-web/src/components/marketing/OrthographyCard.tsx
A  packages/skrebe-web/src/components/marketing/VerbStrip.tsx
A  packages/skrebe-web/src/components/marketing/HowItWorks.tsx
A  packages/skrebe-web/src/components/marketing/StudioGrid.tsx
A  packages/skrebe-web/src/components/marketing/FeaturedToolCard.tsx
A  packages/skrebe-web/src/components/marketing/SupportingToolRow.tsx
A  packages/skrebe-web/src/components/marketing/Waveform.tsx
A  packages/skrebe-web/src/components/marketing/DocsBand.tsx
A  packages/skrebe-web/src/components/marketing/__tests__/OrthographyCard.test.tsx
A  packages/skrebe-web/src/components/marketing/__tests__/StudioGrid.test.tsx
D  packages/skrebe-web/src/components/marketing/ToolGrid.tsx
D  packages/skrebe-web/src/components/marketing/ToolCard.tsx
D  packages/skrebe-web/src/components/marketing/__tests__/ToolGrid.test.tsx
```

### Test Status

- **Tests added:** 13 (6 OrthographyCard, 7 StudioGrid); 1 deleted (`ToolGrid.test.tsx`)
- **Tests passing:** 1704/1704 across 158 files
- **Typecheck:** `tsc --noEmit` exit 0
- **Lint:** `pnpm lint` clean (prettier auto-fixed during the wave)
- **Build:** `pnpm build:web` succeeds, 23/23 static pages
- **Placeholders:** `grep -rn "TODO\|FIXME\|NotImplementedError" src/components/marketing/ "src/app/(marketing)/"` → exit 1, zero matches

### Commits

```
(none — wave implemented on the working tree; branch head is still 5386199)
```

### Acceptance-criteria evidence (Gate 5)

**T-08 / FR-006**

| Criterion                                                                  | Evidence                                                      |
| -------------------------------------------------------------------------- | ------------------------------------------------------------- |
| Two-column wrap flex, `gap: clamp(32px,5vw,56px)`, padding, `items-center` | `Hero.tsx:17-19`                                              |
| Left column `flex-[1_1_420px] min-w-[300px]`                               | `Hero.tsx:21`                                                 |
| 72×3px flag bar `rounded-[1px] overflow-hidden` + `Eyebrow`, 12px gap      | `Hero.tsx:23-27`                                              |
| `h1` two lines, `clamp(38px,5.4vw,60px)`/800/`leading-none`/`-0.045em`     | `Hero.tsx:31-37`, copy from `content.ts:22`                   |
| Lead `clamp(16px,1.5vw,18px)`/1.55, `max-w-[46ch]`, `text-pretty`          | `Hero.tsx:39-41`, copy `content.ts:23`                        |
| CTA row `gap:14px`, primary `lg` → `/skrebe` + text → `/#how`              | `Hero.tsx:43-50`, `content.ts:24-25`                          |
| Reassurance 13px `foreground-faint`                                        | `Hero.tsx:52`, `content.ts:26`                                |
| Screenshot gone                                                            | `! grep -rn "skrebe-demo" src/` → "screenshot removed"        |
| All copy in `content.ts`                                                   | `Hero.tsx` renders only `HERO.*`; no literal prose in the JSX |

**T-09 / FR-007**

| Criterion                                                                         | Evidence                                                                             |
| --------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| Card `flex-[1_1_400px] min-w-[300px]`, `rounded-xl`, `bg-background-secondary`    | `OrthographyCard.tsx:24`                                                             |
| Header row 11px mono, space-between, 20px below                                   | `OrthographyCard.tsx:25-28` (`mb-5`)                                                 |
| Stage `relative h-[150px]`, four `absolute inset-0` `.ps-pane opacity-0`          | `OrthographyCard.tsx:32-38`                                                          |
| `ps-cyc 14s` at delays `0 / 3.5 / 7 / 10.5s`                                      | `OrthographyCard.tsx:5,39-42`; test "staggers the panes across the shared cycle"     |
| Printed spelling mono `clamp(24px,2.6vw,30px)` `relative inline-block`            | `OrthographyCard.tsx:45`                                                             |
| `.ps-strike` 2px `bg-destructive` at `top-[52%] -left-0.5 -right-0.5`, same delay | `OrthographyCard.tsx:49-56`                                                          |
| ALUPEC form `clamp(34px,4vw,46px)`/700/`-0.03em` `mt-2`                           | `OrthographyCard.tsx:58-60`                                                          |
| Rule 13px `foreground-muted` `mt-2.5`, letters in mono                            | `OrthographyCard.tsx:61-75`; test "renders each rule with its letters intact"        |
| The four pairs exactly as specified                                               | `content.ts:44-88`; tests "renders both spellings of all four pairs" + the rule test |
| Footer `border-t`, `mt-[22px] pt-4`, space-between, wraps                         | `OrthographyCard.tsx:78`                                                             |
| "The ALUPEC rules →" → `/dictionary`                                              | test "links to the ALUPEC rules in the dictionary"                                   |
| Server component; delays as inline `animationDelay`                               | no `"use client"`; `OrthographyCard.tsx:39-42`                                       |
| Reduced-motion contract holds                                                     | test "keeps the ps-pane / ps-strike contract with the reduced-motion CSS"            |

**T-10 / FR-008**

| Criterion                                                   | Evidence                                     |
| ----------------------------------------------------------- | -------------------------------------------- |
| `HairlineGrid` gap-trick, `minmax(250px,1fr)`, `rounded-lg` | `VerbStrip.tsx:8` → `HairlineGrid.tsx:17-27` |
| Cells `bg-background`, padding 24px 26px, `gap:7px`         | `VerbStrip.tsx:12-15`                        |
| Eyebrow → verb 18px/600 `-0.015em` → 14px/1.55 muted        | `VerbStrip.tsx:16-23`                        |
| The three cells verbatim                                    | `content.ts:93-110`                          |
| Section padding `0 gutter clamp(48px,7vw,80px)`, 1180px     | `VerbStrip.tsx:7`                            |

**T-11 / FR-009**

| Criterion                                                              | Evidence                                     |
| ---------------------------------------------------------------------- | -------------------------------------------- |
| Full-bleed band, `border-y`, `bg-background-secondary`, `id="how"`     | `HowItWorks.tsx:16-19`                       |
| Inner 1180px + gutter, padding `clamp(48px,7vw,76px)`                  | `HowItWorks.tsx:18,20`                       |
| `h2` `clamp(24px,3vw,30px)`/700/`-0.025em`; sub 16px/1.55 `max-w-56ch` | `HowItWorks.tsx:21-26`                       |
| Cards `minmax(280px,1fr)`, `gap: clamp(16px,2.5vw,24px)`               | `HowItWorks.tsx:28`                          |
| Card `border rounded-xl bg-card p-[26px] gap-3`                        | `HowItWorks.tsx:30-33`                       |
| mono 12px number → 17px/600 title → 14px/1.55 body                     | `HowItWorks.tsx:34-41`                       |
| Cards 1–2 `EvidenceBlock` source vs output tone                        | `HowItWorks.tsx:44`, `content.ts:117-137`    |
| Card 3 two severity rows, 6px dot + 12.5px/1.45, mono tokens           | `HowItWorks.tsx:46-66`, `content.ts:140-154` |
| Copy verbatim                                                          | `content.ts:114-154`                         |

**T-12 / FR-010, FR-011**

| Criterion                                                                          | Evidence                                                                     |
| ---------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| `tools.ts` has a `tier` discriminator + per-tool action labels                     | `tools.ts:26-49,52-118`                                                      |
| Section `id="tools"`, 1180px, padding `clamp(48px,7vw,80px)`                       | `StudioGrid.tsx:19-22`                                                       |
| Header row wraps/space-between/baseline, `mb: clamp(24px,3vw,34px)`                | `StudioGrid.tsx:23-28`                                                       |
| Featured row flex, `gap: clamp(16px,2.5vw,20px)`, wraps                            | `StudioGrid.tsx:31`                                                          |
| Skrebe `flex-[1.3_1_380px]`, Papia `flex-[1_1_320px]`                              | `StudioGrid.tsx:12-15`                                                       |
| Both cards `HoverCard shadow`, padding `clamp(22px,3vw,28px)`, column              | `FeaturedToolCard.tsx:24-28`                                                 |
| 34×34 mark + `h3` 19px/700/`-0.015em` + FLAGSHIP chip                              | `FeaturedToolCard.tsx:30-37`; test "badges Skrebe as the flagship"           |
| Body 15px/1.55 `max-w-46ch`; audience chips ×2                                     | `FeaturedToolCard.tsx:39-52`                                                 |
| Footer `mt-auto`, distinct CTA labels                                              | `FeaturedToolCard.tsx:57-80`; test "gives each tool a distinct action label" |
| Waveform: 6 bars, bar 4 `bg-accent`, delays, `aria-hidden`                         | `Waveform.tsx:2,5,20-33`; test "keeps the ps-bar contract"                   |
| Supporting rows via `HairlineRows`, no trailing border                             | `StudioGrid.tsx:41-45` → `HairlineGrid.tsx:38-48`                            |
| Row: 24×24 icon · `h3` 15px/600 `min-w-[150px]` · 14px `flex-[1_1_220px]` · action | `SupportingToolRow.tsx:12-24`                                                |
| Four rows in order with correct hrefs                                              | `tools.ts:82-118`; test "renders the two tiers at their designed counts"     |
| CLI row renders a command, not a link                                              | test "renders the CLI install command as a command, not a link"              |
| External actions carry `target`/`rel`                                              | test "sends external actions to a new tab with rel protection"               |
| **No rotate/scatter transform anywhere**                                           | test "no longer rotates or scatters any element" (walks every element)       |

**T-13 / FR-012**

| Criterion                                                       | Evidence                                                                                         |
| --------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| `id="docs"`, `bg-background-secondary`, `border-t`, padding     | `DocsBand.tsx:11-14`                                                                             |
| Inner 1180px, two columns `1_1_340px` / `1_1_320px`, gap, wraps | `DocsBand.tsx:16-18,20,48`                                                                       |
| `h2` `clamp(22px,2.6vw,28px)`/700/`-0.025em`; 16px/1.55 lead    | `DocsBand.tsx:21-26`                                                                             |
| Three rows `gap:2px`, `rounded-md`, 12px 14px, hover tertiary   | `DocsBand.tsx:28-44`                                                                             |
| Rows link to real articles                                      | `content.ts:166-181`; all four target `.mdx` files verified to exist in `content/docs/tutorial/` |
| Right card `border rounded-xl bg-card`, `clamp(22px,3vw,28px)`  | `DocsBand.tsx:48`                                                                                |
| Eyebrow / `h3` 18px/700 / 15px/1.55 body                        | `DocsBand.tsx:49-56`                                                                             |
| Secondary `Suggest a fix` → issues + text `GitHub →` → repo     | `DocsBand.tsx:57-73`, `content.ts:183-186`                                                       |

**T-14 / FR-023**

| Criterion                                                           | Evidence                                                   |
| ------------------------------------------------------------------- | ---------------------------------------------------------- |
| Page renders Hero, VerbStrip, HowItWorks, StudioGrid, DocsBand      | `(marketing)/page.tsx:33-41`                               |
| Signed-in `redirect("/skrebe")` behind `isLocalMode()` preserved    | `(marketing)/page.tsx:28-32` (untouched)                   |
| `metadata` / OpenGraph preserved                                    | `(marketing)/page.tsx:9-27` (untouched)                    |
| `ToolGrid`/`ToolCard`/`ToolGrid.test` deleted, nothing imports them | `git status` shows 3 `D`; grep for the module paths → none |
| `pnpm build:web` succeeds                                           | 23/23 static pages generated                               |

### Key Decisions

- **`EvidenceBlock`'s tone values are `source` / `output`, not tasks.md's `muted` / `foreground`.**
  T-11's AC names the props by their visual effect; the Wave 1 primitive names them by their
  meaning, which is what FR-009 actually describes ("the English source" / "the Kriolu output").
  Used the primitive's real API.
- **Flex bases live in `StudioGrid`, not `tools.ts`.** `flex-[1.3_1_380px]` is layout, and putting
  it in the data file would make a copy edit and a layout edit the same edit.
- **`FEATURED_TOOLS` / `SUPPORTING_TOOLS` are separate exports**, with `TOOLS` kept as the
  concatenation. The two tiers render through structurally different components, so a single array
  that every consumer has to re-filter would just move the split to the call sites.
- **The rule strings are pre-split into typed runs** (`{text, mark?: "mono" | "em"}`) rather than
  stored as markdown and parsed. These four pairs were reviewed for Kriolu correctness; a runtime
  parser would be a second place for the orthography to break.

### Notes

- `public/images/skrebe-demo.png` (60 KB) is now unreferenced anywhere in the repo. T-08's AC only
  requires it not be referenced from `src/`, so the file was left on disk — deleting it is a
  one-line cleanup nobody owns yet.
- `content.ts` deliberately contains `ç` and `ã` (in `coração`). These are the _Portuguese_
  spellings the card strikes through, so they are correct here — but they are exactly what an
  ALUPEC orthography audit flags. Anyone running `kriolu-code-auditor` over `src/` should expect
  and dismiss this hit.
- The landing page now carries `id="how"`, `id="tools"` and `id="docs"`, so the header's `/#tools`
  and `/#how` links (dead since Wave 2) resolve.
- `GithubIcon.tsx` is still orphaned — T-14 deleted `ToolGrid`/`ToolCard` as specified but nothing
  scoped `GithubIcon`'s removal.

---

## Confessions — Wave 3

### T-08: Hero left column

- **Shortcuts**: None.
- **Assumptions**: That rendering the `h1`'s two lines as two `block` spans is equivalent to the
  handoff's literal `<br>`. It is for layout and for `text-wrap: balance`, but it changes what a
  screen reader hears — two spans may be announced with a pause where `<br>` would not. Not
  verified with a screen reader.
- **Uncertainties**: **The hero has no test.** plan.md's test plan lists none for T-08 and the AC's
  own verification is a grep, so I did not invent one. Everything about this component's layout is
  therefore unverified until T-21.
- **Deviations**: None.

### T-09: OrthographyCard

- **Shortcuts**: None.
- **Assumptions**: That all four panes being present in the DOM (three at `opacity: 0`) is
  acceptable for assistive tech — a screen reader reads all four respellings in sequence, which I
  judged better than hiding three, but it is a judgement I made rather than one the spec settles.
- **Uncertainties**: I have not seen this animate. The 14s/3.5s timing, the strike wiping in _while_
  its pane is visible, and the reduced-motion static state are all verified structurally (delays,
  class names, DOM order) and never visually. The `.ps-pane:first-child` selector in particular
  depends on the panes being the stage's only children — the test now asserts that, but it asserts
  the _structure_, not that the CSS actually wins.
- **Deviations**: None.

### T-10: Three-verb strip

- **Shortcuts**: None.
- **Assumptions**: `HairlineGrid` hard-codes `minmax(250px,1fr)` (Wave 1's T-03 confession) and the
  verb strip is exactly the caller it was tuned for, so no override was needed.
- **Uncertainties**: None material.
- **Deviations**: None.

### T-11: "How it works" band

- **Shortcuts**: The gap between the `h2`/sub block and the card grid is `mt-8`, and the sub's own
  `mt-3`, are my values — the handoff specifies the band's outer padding and the inter-card gap but
  not these two internal rhythms.
- **Assumptions**: That `dotColor[row.severity]` is safe against Tailwind's JIT. Both class strings
  appear literally in the lookup const, which is what the scanner needs; I checked the reasoning but
  did not grep the built CSS for `bg-warning` / `bg-success` specifically.
- **Uncertainties**: Card 3 is distinguished from cards 1–2 by `step.evidence` being `null`, which
  is an implicit contract between the data and the component. Adding a fourth step with no evidence
  would silently render the severity rows again.
- **Deviations**: Used `tone="source"` / `tone="output"` rather than tasks.md's literal
  `tone="muted"` / `tone="foreground"` — see Key Decisions.

### T-12: The studio — tiered tool grid

- **Shortcuts**: `FeaturedToolCard` handles both cards through optional fields
  (`flagship?`, `audiences?`, `waveform?`, `hint?`). With exactly two callers this is thinner than
  two near-identical components, but a third featured tool with a different shape would push it
  toward a props-soup.
- **Assumptions**: That the `TOOLS` export is still wanted. Nothing imports it now that
  `ToolGrid.test.tsx` is gone — I kept it because the old module exported it and removing a public
  const felt out of scope, but it is currently dead.
- **Uncertainties**: **The `Audience` type narrowed from six values to two** (`Translators`,
  `Diaspora`) because those are the only two the design uses. That is a breaking change to an
  exported type; nothing else imports it today, but it silently discards "Researchers",
  "CV Community", "Everyone" and "Developers" as vocabulary.
- **Deviations**: None material. `FEATURED_FLEX` living in `StudioGrid` rather than `tools.ts` is a
  choice, not a departure — tasks.md does not say where the flex values go.

### T-13: Docs + contribute band

- **Shortcuts**: None.
- **Assumptions**: That "Suggest a fix" pointing at `ISSUES_URL` (`/issues`, not `/issues/new`) is
  right. This is the same open product question Wave 1's T-04 confession raised and it is still
  unanswered — now it is user-visible on the landing page.
- **Uncertainties**: The three article titles are duplicated in spirit between `content.ts` and the
  MDX front-matter. If an article is retitled, this band goes stale silently. Deriving them from
  `listDocs()` would fix that but is not what the spec asks for.
- **Deviations**: None.

### T-14: Compose the landing page and retire the old grid

- **Shortcuts**: None.
- **Assumptions**: That T-14's verification grep (`! grep -rn "ToolGrid\|ToolCard" src/`) means "no
  imports", not "the strings never appear" — several new files mention the old components in
  comments explaining _why_ they exist, and `FeaturedToolCard`/`StudioGrid` contain the substrings
  by name. I verified the real condition (no imports of the deleted modules) instead.
- **Uncertainties**: The deleted `ToolGrid.test.tsx` asserted the rotation that P2-3 removes, so
  deleting it is correct — but it was also the only test that asserted all six tools render.
  `StudioGrid.test.tsx` now covers that as 2 + 4.
- **Deviations**: I reworded a doc comment in `Hero.tsx` that named the screenshot file, because it
  defeated T-08's own verification grep. A comment should not be able to fail a regression check.

## Wave Review Result

> Run inline rather than via review subagents: this session carries a standing
> instruction not to spawn agents unless the operator asks. Both stages' criteria
> were applied against the actual diff. Independence is weaker than a fresh-context
> reviewer — worth a second pass at the Step 4.2 gate. Same caveat as Waves 1–2.

**Stage 1 (Spec Compliance)**: PASS

Every acceptance criterion for T-08 … T-14 has file:line or test evidence (tables above). Three
things checked rather than assumed:

- **All four `/docs/tutorial/...` targets exist.** `content.ts` and `tools.ts` between them link to
  four article routes; `ls content/docs/tutorial/` confirms every one has an `.mdx` file. A dead
  link here would have shipped as a 404 from the most prominent "start here" list on the site.
- **The screenshot is genuinely gone**, not just unrendered — `grep -rn "skrebe-demo" src/` is empty
  and no other file in the repo references it.
- **`tools.ts`'s restructure did not orphan an importer.** The only consumers were `ToolGrid.tsx`
  and its test, both deleted in the same task.

**Stage 2 (Code Quality)**: ISSUES → fixed → PASS

1. **Important — the CLI install command could widen the page at 320px.** The row's `<code>` had
   `max-w-full overflow-x-auto` but no `min-w-0`. As a flex item its `min-width` computes to `auto`
   (= min-content), which pins the box open and makes both other properties inert — the exact
   mechanism behind the audit's P1-1 `<pre>` overflow that this spec exists to fix. It happens not
   to overflow today only because the command is short enough to fit; a longer package name would
   have reintroduced the bug. **Fixed:** added `inline-block min-w-0` with the reasoning at the
   call site (`SupportingToolRow.tsx:26-33`).

Strengths: both animation components assert their `globals.css` class-name contract in tests
(`ps-pane`/`ps-strike`/`ps-bar`), closing the unenforced-contract risk Wave 1's T-02 confession
raised — including a DOM-order assertion so `.ps-pane:first-child` cannot silently stop selecting
pane 1; the no-rotation guard walks every rendered element rather than the cards it expects, so it
catches a scatter transform reintroduced anywhere; the orthography rules are asserted as reassembled
sentences, which is what a reader sees, rather than as the element soup they are built from.

Not fixed, flagged instead: the `Audience` type narrowing, the unused `TOOLS` export, the orphaned
`GithubIcon.tsx`, and the unreferenced `skrebe-demo.png`. All are recorded in Notes/Confessions.

**Verdict**: PASS
**Notes**: One Important issue found and fixed within the wave; re-verified with `tsc --noEmit`
(exit 0), `pnpm lint` (clean), 1704/1704 tests across 158 files, and a successful build
(23/23 static pages).
**Fix cycles**: 1

---

## Next Wave: Wave 4 — Docs hub + article

### Tasks

| Task | Title                                 | Effort | Dependencies Met?      |
| ---- | ------------------------------------- | ------ | ---------------------- |
| T-15 | Docs hub — quadrants, cards, New here | M      | Yes (T-03)             |
| T-16 | Docs search shell                     | M      | After T-15             |
| T-17 | ToC rail with scroll-spy              | M      | Yes (T-04)             |
| T-18 | Article two-column shell              | L      | After T-17, T-19, T-20 |
| T-19 | MDX components — **P0** overflow fix  | M      | Yes (none)             |
| T-20 | Callout, Kbd, Steps, QuadrantChip     | M      | Yes (T-03)             |

### Files to Modify

```
src/app/(marketing)/docs/page.tsx                        [E]
src/app/(marketing)/docs/[quadrant]/[slug]/page.tsx      [E]
src/components/marketing/docs/QuadrantSection.tsx        [C]
src/components/marketing/docs/ArticleCard.tsx            [C]  line-clamp-2 removed
src/components/marketing/docs/NewHereBox.tsx             [C]
src/components/marketing/docs/DocsSearchShell.tsx        [C]  "use client"
src/components/marketing/docs/TocRail.tsx                [C]  "use client"
src/components/marketing/docs/NextArticleCard.tsx        [C]
src/components/marketing/docs/DocsReader.tsx             [E]
src/components/marketing/docs/{Callout,Kbd,Steps,QuadrantChip}.tsx [E]
src/lib/docs/mdx-components.tsx                          [E]  P0 fix
src/lib/docs/__tests__/mdx-components.test.tsx           [C]
src/components/marketing/docs/__tests__/{DocsHub,DocsSearchShell,TocRail}.test.tsx [C]
```

### Prerequisites

- **T-19 is P0 and dependency-free** — it is the audit's only page-breaking bug (an unstyled
  fallback `<pre>` drives `scrollWidth` to 1003px in a 390px viewport). It is shippable alone.
- T-04's `extractH2Headings` / `estimateReadingTime` / `docEditUrl` are in place for T-17 and T-18.
- `Chip variant="quadrant"` (T-03) is what `QuadrantChip` becomes in T-20.
- `HoverCard` supports `asChild` — the hub's `ArticleCard` and the `NextArticleCard` are anchors.
- Wave 3's `min-w-0` finding on the CLI `<code>` is the same class of bug as T-19; apply the same
  reasoning to `CodeBlock`'s wrapper.

---

## Git State

- **Branch:** `feat/063-landing-docs-redesign`
- **Last commit:** `5386199 feat: enhance typography and add new components` (Wave 1)
- **Working tree:** Waves 2 and 3 uncommitted — 7 modified, 3 deleted, 13 added (+ 2 spec artifacts)

---

## Resume Instructions

To continue from Wave 4:

```bash
/core:develop @arkhe/specs/063-landing-docs-redesign/
```

---

## Session Metadata

- **Waves completed:** 3 of 5
- **Total tasks completed:** 14 of 22
- **Tasks deferred:** 0
- **Remaining waves:** 4-5
