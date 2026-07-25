# Skrebe Editor — Right Activity Strip & Panel System: Space-Usage Audit

**Date:** 2026-06-11
**Type:** UX/UI audit — for hand-off to the design team
**Scope (agreed):** the editor's **right-side activity strip + its six panels** (Proofread, Issues, History, Review Log, Glossary, Dictionary). The left Drafts rail and the editor's text-shaping internals are out of frame except where they bound the panel space.
**Lens:** _"make better use of the space."_
**Method:** traced every panel to source; captured the live editor (monolingual draft, 83 words, 3 issues) at 1440×900 and 1920×1080 across panel states; scored against the Papia Studio design system (`.claude/skills/papia-studio-design/README.md`) and standard density/disclosure heuristics.

> **Note for design:** this is a findings + options document, not a decision. Several findings sit in genuine tension with deliberate brand rules (single-column layout, Obsidian-style reading measure). Those tensions are flagged honestly so you can make the call.

---

## TL;DR

The right-panel system is **correct and consistent** but **spends screen space poorly**, and the cost grows with viewport width. Three structural choices compound:

1. **The canvas is capped** (monolingual = a centered ~720px reading card) while…
2. **the panels are a fixed `w-80` (320px)** that never widen, never narrow, can't be resized, and…
3. **only one of six panels is visible at a time** (mutually-exclusive `activeRightPanel`).

Net effect on a 1920px screen: **~530px of dead horizontal gutter**, a panel showing 3 truncated rows over ~700px of vertical void, and ~332px of right-edge chrome (strip + panel) committed to surface a single panel's worth of content. See Figure 1.

The single highest-leverage move is to **let width flow** — a fluid canvas + resizable/persistent panels — before touching the information architecture. A dual-pane rail is the ambitious unlock but trades against the brand's single-column rule.

---

## Figure 1 — Wasted space at 1920px (Issues open)

![Annotated editor at 1920px showing dead gutters, capped card, and a mostly-empty fixed panel](assets/right-panel-audit/annotated-03-issues-1920.png)

1. ~266px dead gutter left of the card · 2. ~268px dead gutter right of the card · 3. card caps ~720px with ~62% vertical void · 4. panel fixed at `w-80`, mostly empty · 5. issue titles truncate `…` despite abundant free width.

## Figure 2 — Same problem at 1440px (the common laptop width)

![Annotated editor at 1440px showing vertical void, exclusive panels, truncation](assets/right-panel-audit/annotated-02-issues-1440.png)

1. ~57% of the canvas is empty below a 5-line draft · 2. 3 issues, the rest of the `w-80` panel is void · 3. titles truncate · 4. six panels share the strip — only one can be open at once.

## Figure 3 — F2: one document, two canvas widths (same 1440px viewport)

The **rendered** view centers a narrow reading card; flipping the `</>` toggle to **code** view makes the same text full-width and left-aligned. Nothing about the document changed — only the chrome's mind about how wide a line should be.

| Rendered view (centered card)                                                                      | Code view (full-width mono)                                                                                              |
| -------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| ![Rendered monolingual view — centered narrow card](assets/right-panel-audit/05-rendered-1440.png) | ![Code/source view — full-width left-aligned monospace with line numbers](assets/right-panel-audit/06-codeview-1440.png) |

_(Clean, un-annotated captures for re-use, all in `assets/right-panel-audit/`: `01-closed-1440.png`, `02-issues-1440.png`, `03-issues-1920.png`, `04-glossary-empty-1440.png`, `05-rendered-1440.png`, `06-codeview-1440.png`.)_

---

## The system as built (one-paragraph recap)

A VS-Code-style **activity bar**: a `w-12` vertical icon strip (`PanelIconStrip.tsx`) toggles one docked `<aside>` panel at a time. State is a single union — `RightPanel = "none" | "issues" | "proofread" | "history" | "glossary" | "wordlist" | "reviewlog"` (`types.ts:5-12`) — and `togglePanel` is strictly _open-this-or-close-all_ (`editor/[id]/page.tsx`, ~`1553`). Each panel (`IssuesPanel`, `ProposalRail`, `GlossaryPanel`, `WordListPanel`, `VersionHistoryPanel`, `ReviewLogPanel`) renders at `w-80` expanded / `w-0` collapsed. The strip is **mode-invariant** (identical in monolingual and bilingual) with a hairline separating Proofread from the shared-knowledge panels. Mobile swaps the strip for a bottom `MobileTabBar` + `BottomSheet` panels — out of scope here but noted where parity matters.

---

## Findings (ranked by space impact)

| #      | Finding                                                                                                                                                                                                                                     | Severity    | Evidence                              |
| ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------- | ------------------------------------- |
| **F1** | **Capped canvas + symmetric dead gutters.** Monolingual mode is a centered ~720px card; the unused width is split into two gutters that _grow_ as the viewport widens. At 1920px that's ~530px of nothing.                                  | **High**    | Fig 1 ①②, Fig 2                       |
| **F2** | **View-mode width is inconsistent.** Rendered view = narrow centered card; code view (`</>`) = full-width left-aligned monospace. Same document, two different canvas widths, no rationale surfaced to the user.                            | **High**    | Fig 3                                 |
| **F3** | **Panels are a hard `w-80` forever.** They never widen on large screens, never narrow on small, can't be dragged, and don't persist a preference. Titles truncate (`"Consider using 'an' instead of '…'"`) even with 600px+ of free screen. | **High**    | Fig 1 ④⑤, Fig 2 ②③                    |
| **F4** | **One panel at a time.** `activeRightPanel` is exclusive, so a translator polishing prose cannot see **Issues + Glossary** (or Issues + Dictionary) together — although a wide screen clearly has room for two columns.                     | **High**    | Fig 2 ④; `togglePanel` page.tsx ~1553 |
| **F5** | **Two-layer chrome for one payload.** `w-12` strip + `w-80` panel = ~332px reserved to display a single panel's content. The strip is a second navigation layer on top of panels that could carry their own tabs.                           | **Med**     | Fig 1 dim-line                        |
| **F6** | **Vertical void.** Every panel is a top-aligned list; the lower 60–70% goes unused (no secondary content, no contextual actions, just a thin count row pinned to the bottom).                                                               | **Med**     | Fig 1 ③④, Fig 2 ①②                    |
| **F7** | **Empty states still reserve full width.** An empty Glossary/Dictionary panel commits the entire `w-80` column to a small centered CTA.                                                                                                     | **Low–Med** | Fig: `04-glossary-empty-1440.png`     |
| **F8** | **Scent > substance at this width.** The strip advertises counts (Issues 3, Dictionary 1, …); opening pays 332px of chrome to reveal a few short rows. The information scent over-promises relative to what the narrow panel can show.      | **Low**     | Fig 1, Fig 2                          |

### Space-budget math (1920×1080, Issues open)

```
1920px total width
  256  left Drafts rail        (out of scope, fixed)
  266  dead gutter             ← reclaimable
  720  document card           (content ~210px tall → ~62% vertical void)
  268  dead gutter             ← reclaimable
  320  Issues panel (w-80)     (3 rows → ~700px void)
   48  icon strip (w-12) + scrollbar
 ----
 ~534px (28% of width) is dead gutter that no element claims.
```

---

## Design-system reading (what this honors vs. fights)

The audit is scored against `papia-studio-design/README.md`. Honest two-sided read:

- **In tension with the brand — but defensibly so.** The system prescribes _"Single max-width column. `max-w-5xl mx-auto`… No multi-column dashboards"_ and an Obsidian-style reading measure. So **F1 (capped canvas) is partly by-design**: a ~720px measure is good for _reading/polishing Kriolu prose_. The problem is not the cap itself — it's that **closing panels reclaims width into dead gutters instead of into the document or a second useful column.** Any fix must respect reading comfort while killing the gutters.
- **Genuinely off-brand.** **F3 truncation** violates _"hierarchy from spacing, not cramming"_ — fixed 320px forces ellipsis on content the screen could show in full. **F2 (two canvas widths for one doc)** has no brand basis and reads as an inconsistency. **F7** (full-width empty state) misses the brand's calm-density intent.
- **A brand decision design must make.** **F4/F5 (exclusivity + two-layer chrome)** can only be relaxed by allowing a second column — which **directly contradicts the "no multi-column dashboards" rule.** That rule was written for marketing/list surfaces; whether the _editor workbench_ is exempt is a call for design, not engineering. Flagged, not assumed.

---

## Options for the design team

Presented as a menu (composable), cheapest-first. None are mutually exclusive; A+B is a natural first release, C is the ambitious follow-up.

### Option A — Resizable + persistent panel width _(small, brand-safe)_

Add a drag handle to the panel's left edge; clamp `min 280px / max ~480px`; remember per-user. Kills **F3** truncation; gives power users room without forcing it on everyone.
_Pros:_ tiny change, no IA shift, fully on-brand. _Cons:_ doesn't touch the gutters (**F1**) or exclusivity (**F4**).

### Option B — Fluid canvas that absorbs freed width _(addresses the headline)_

Make the editor column grow to fill the space the panels _don't_ use, up to a comfortable reading max (e.g. `clamp(720px, …, 1040px)`), and **share one width rule between rendered and code view**. Closing a panel flows width back into the document, not into a gutter.
_Pros:_ directly answers "use the space better"; fixes **F1, F2, F6**; stays single-column (brand-safe). _Cons:_ needs a reading-measure decision (how wide is too wide for Kriolu prose?).

```
  Today (1920, panel open)        Option B (panel open)         Option B (panel closed)
  ┌────┬─────┬──────┬─────┬──┐    ┌────┬───────────┬─────┬──┐   ┌────┬───────────────────┬──┐
  │drft│░gap░│ card │panel│▮▮│    │drft│  card↔     │panel│▮▮│   │drft│   card grows wide  │▮▮│
  │    │░░░░░│ 720  │ 320 │  │    │    │  fills gap │ 320 │  │   │    │   ~1040 max        │  │
  └────┴─────┴──────┴─────┴──┘    └────┴───────────┴─────┴──┘   └────┴───────────────────┴──┘
         ↑ dead                          gap absorbed                 gap absorbed
```

### Option C — Dual-pane right rail _(ambitious; needs a brand exception)_

On ≥1440px, allow a **pinned primary + a secondary panel** side-by-side (e.g. pin Issues, open Glossary beside it). Converts the dead gutter into a second working column.
_Pros:_ fixes **F4, F5**; turns "use the space" into a feature (cross-reference while editing). _Cons:_ **contradicts the "no multi-column dashboards" brand rule** → explicit design sign-off required; more state to manage; mobile already collapses to sheets so it's desktop-only.

```
  Option C (≥1440)
  ┌────┬───────────────┬────────┬────────┬──┐
  │drft│   document     │ Issues │Glossary│▮▮│   ← two panels, no dead gutter
  └────┴───────────────┴────────┴────────┴──┘
```

### Option D — Collapse the two-layer chrome _(orthogonal)_

Fold the activity strip into tabs _inside_ one wider panel container (drop the separate `w-12` rail), recovering **F5**'s ~48px and simplifying the mental model. Keeps exclusivity unless paired with C.
_Pros:_ less chrome, one nav layer. _Cons:_ loses the always-visible count badges the strip provides; re-introduces a tab-overflow problem with six items.

**Suggested framing for design:** ship **A + B** first (brand-safe, answers the literal ask), then evaluate **C** as a deliberate workbench exception to the single-column rule. **D** is a separate simplification to weigh independently.

---

## Open questions for design

1. **Reading measure:** what's the comfortable max line length for Kriolu prose in the editor — and should rendered & code view share it (F2)?
2. **Is the editor a "dashboard"?** Does the brand's _no-multi-column_ rule apply to the workbench, or is the editor an explicit exception (gates Option C)?
3. **Which pairings matter?** If we allowed two panels, which combos are real (Issues+Glossary? Issues+Dictionary? Proofread+Issues)? That decides whether C is worth it vs. just A+B.
4. **Persistence scope:** per-user, per-document, or per-mode for panel width / pinned panel?
5. **Empty-state treatment (F7):** should an empty panel auto-collapse to the strip, or shrink to content height instead of holding full width?

---

## Appendix — components & states covered

| Panel          | File                         | Width  | Notes                                                           |
| -------------- | ---------------------------- | ------ | --------------------------------------------------------------- |
| Activity strip | `PanelIconStrip.tsx`         | `w-12` | 6 items + hairline; mode-invariant; count badges                |
| Issues         | `IssuesPanel.tsx`            | `w-80` | filter tabs; titles truncate                                    |
| Proofread      | `proofread/ProposalRail.tsx` | `w-80` | docked variant; run-CTA / "all set" / cards                     |
| History        | `VersionHistoryPanel.tsx`    | `w-80` | snapshot list + diff                                            |
| Review Log     | `ReviewLogPanel.tsx`         | `w-80` | filter tabs + stats                                             |
| Glossary       | `GlossaryPanel.tsx`          | `w-80` | empty-state holds full width (F7)                               |
| Dictionary     | `WordListPanel.tsx`          | `w-80` | My-Words / Browse tabs                                          |
| State / mount  | `editor/[id]/page.tsx`       | —      | `activeRightPanel` exclusive (~1553); panels mounted ~2567–2736 |
| Union type     | `types.ts:5-12`              | —      | `RightPanel`                                                    |

**Viewports captured:** 1440×900, 1920×1080. **Panel states captured:** none-open, Issues-open, Glossary-open (empty). Mobile (`MobileTabBar` + `BottomSheet`) noted but out of scope.
