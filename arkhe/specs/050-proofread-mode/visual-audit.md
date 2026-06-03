<!-- cspell:words Skrebe Kriolu ALUPEC Sotavento Barlavento Menlo wordlist tchiga storia stoória ckreioleu fazer eesforsu mantell liingua kreioleu alupec avó papia kel calque -->

# Spec 050 — Proofread Mode Visual Audit

**Date:** 2026-06-02
**Branch:** `feat/050-proofread-mode`
**Status:** Audit only — no fixes applied. Drives a follow-up mock-and-refactor pass.

## Method

1. Seeded a monolingual `DocumentBundle` (mode: `monolingual`, no source) at `/editor/<id>` against the running `localhost:3001`.
2. Captured live screenshots at each state via Playwright (1280×900 desktop):
   - `01-editor-monolingual` — empty + populated editor
   - `02-inline-quick-polish` — captured via toolbar `Proofread → Selection` (with cursor inside paragraph 1)
   - `03-review-rail` — whole-doc Proofread → rail with ORTHOGRAPHY proposals
   - `04-outdated-rerun` — captured as side effect of B5 accept (paragraph hash changed → card flipped to `Outdated` + `Re-run`)
3. Compared to design handoff frames in `.claude-design/skrebe-proofread/design_handoff_proofread_mode/screenshots/`.
4. Cross-checked against `proofread.css` (visual source of truth) and the spec §Visual Direction table.

## Fidelity scope

Per user direction: **keep the app shell** (left sidebar, right icon strip, status bar) — the editor must feel consistent with `/dictionary`, `/glossary`, `/papia`. Inside the shell, align proofread chrome to the mock's _spirit_: cleaner reading surface, less translation-mode bleed-through, faithful rail/overlay treatments.

---

## A. Editor surface (mock 01)

| #   | Element                          | Mock expects                                                                                                    | Live ships                                                                                 | Severity     | Source                                                                                    |
| --- | -------------------------------- | --------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ | ------------ | ----------------------------------------------------------------------------------------- |
| A1  | Bilingual pane chrome leaks      | None — single, unframed reading surface                                                                         | `KRIOLU / SOTAVENTO` eyebrow + `+ Add English source` button at top of the editor pane     | **Blocker**  | `SplitView.tsx:270` `targetOnlyHeader` renders unconditionally for any single-pane bundle |
| A2  | `Sotavento / Barlavento` toggle  | Not shown in mock (variant is a translation concern)                                                            | Always visible in header beside the MONOLINGUAL badge                                      | **Major**    | `Header.tsx` variant control                                                              |
| A3  | Editor body font                 | Inter sans, **17px / 1.72** (prose-first; deliberately larger than 16px app default per spec §Visual Direction) | Monospace (SF Mono / Menlo), 16px                                                          | **Major**    | `extensions.ts:87,93-95`                                                                  |
| A4  | CodeMirror line-number gutter    | None — naked prose                                                                                              | `lineNumbers()` always on (`1..N`); empty lines between paragraphs render as numbered gaps | **Major**    | `extensions.ts:72`                                                                        |
| A5  | Document container               | Centered card: `bg-card`, `--radius-xl`, padding `36×40`, `shadow-sm`, max-width ~720–820px                     | Edge-to-edge CodeMirror, no card wrapper, no horizontal centering                          | **Major**    | `EditorView.tsx` / `SplitView.tsx`                                                        |
| A6  | `← All drafts` back link         | Present beside title                                                                                            | Absent (only the sidebar drafts list gives navigation back)                                | Minor        | `Header.tsx`                                                                              |
| A7  | `Saved locally` indicator        | Inline in page header, success green                                                                            | Lives only in bottom status bar (`MODIFIED 01:16 PM`)                                      | Minor        | `Header.tsx` / status bar                                                                 |
| A8  | Toolbar `[Proofread]` row        | Primary-tinted Proofread, REGISTER small-caps label, `Skip style rewrites` checkbox, right-aligned ✦ hint       | All present, correctly styled                                                              | **Match** ✅ | `ProofreadToolbar.tsx`                                                                    |
| A9  | MONOLINGUAL badge                | Primary-tint soft pill, ~10px uppercase                                                                         | Renders correctly                                                                          | **Match** ✅ | `Header.tsx:360-376` `MonolingualBadge`                                                   |
| A10 | `Check (1)` + `Export` in header | Not in mock (proofread substitutes for Check)                                                                   | Both present                                                                               | Minor        |                                                                                           |
| A11 | Right icon strip                 | None in mock                                                                                                    | Present                                                                                    | Minor — keep |                                                                                           |

### Quick wins (A — low risk)

- **A1 (Blocker):** Gate `targetOnlyHeader` rendering on `!isMonolingual` (or pass `isMonolingual` through `SplitView`). The `+ Add English source` affordance doesn't make sense in monolingual mode — converting a monolingual draft to bilingual should be a deliberate command, not a chrome button.
- **A2:** Hide variant toggle when `isMonolingual` (variant lives on `meta.dialect_preference` and matters for the _linter_ only; demote into a small affordance inside the toolbar if we keep it).
- **A10:** Hide `Check (1)` button when `isMonolingual` — the proofread rail subsumes it.

### Larger refactor (A — needs design pass)

- **A3 + A4 + A5:** Either branch `createEditorExtensions()` on `mode === "monolingual"` (drop `lineNumbers()`, swap font to Inter 17px / 1.72, set `.cm-content` padding to `36px 40px`), or wrap the monolingual editor in a centered card container in `EditorView.tsx`. **This is the highest-impact visual win** — it transforms the surface from "code editor with Kriolu" into "manuscript with proofread annotations".

---

## B. Inline Quick-Polish overlay (mock 02)

Reproduced by clicking inside paragraph 1, then `Proofread → Selection` from the toolbar menu. (The ✦ gutter click path is a separate trigger — also wired, but the toolbar Selection path is what produced reliable reproduction in this audit.)

| #   | Element                         | Mock expects                                                                                                                         | Live ships                                                                                                                                                                            | Severity        |
| --- | ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------- |
| B1  | Trigger → overlay renders       | Diff replaces paragraph text + popover appears within ~6s                                                                            | Works via `Proofread → Selection` ✅. Whole-document trigger also works ✅. Outstanding question: the **gutter ✦ click** path — couldn't reproduce a render via that in audit session | Major to retest |
| B2  | ✦ gutter visual                 | Spark/sparkle glyph in a 26×26 button, primary-tint bg + primary border, opacity 0→1 on row hover                                    | Renders as a small primary-tint square with a `+` glyph — **the icon is `+`, not the `✦` sparkle the toolbar hint references**                                                        | **Major**       |
| B3  | Popover anchor position         | Anchored **below the diff line**, popover surface, `--shadow-md`, `--radius-lg`, max-width 520                                       | Popover is anchored **top-LEFT of the viewport** (around x≈120, y≈30, well above the editor and overlapping the toolbar). Looks like the diff-anchor positioning is unwired           | **Blocker**     |
| B4  | Mini ✓ / ✕ on hover-over-change | Hovering a `del` or `ins` span surfaces a floating 22×22 ✓ / ✕ pair centered above the span (✓ = success tint, ✕ = destructive tint) | Hovering the `del` / `ins` spans does **nothing visible**. The popover even teases "Hover a change for ✓ / ✕" so the contract is advertised but the feature is unimplemented          | **Major**       |
| B5  | Completion toast                | After every span resolves (Accept all), a `Paragraph polished` success toast appears                                                 | No toast on Accept all. The buffer mutates correctly (`avó → bó`) and the rail card flips to `Outdated`, but the success affirmation is missing                                       | **Major**       |
| B6  | Popover dismiss on Accept all   | Resolving every span (or Accept all) commits the resulting text and **closes the overlay** (spec)                                    | Popover **stays open** after Accept all — still shows "1 change" + rationale + Accept all / Reject. User has to dismiss with the Reject button or click away                          | **Major**       |
| B7  | Chips in popover header         | Up to 3 distinct rule chips + change-count badge (e.g., `Digraph` `Glossary` + `2 changes`)                                          | Single literal `"3"` badge appears as a chip in the popover top-left, followed by `"1 change"` count. The "3" is the `ruleIds[0]` value the LLM returned (literal string `"3"`)       | **Major**       |

### Root cause notes

- **B3 (popover anchoring):** likely lives in `ProofreadPopover.tsx` / its CSS — the positioning code probably uses fixed coordinates relative to the document or viewport instead of computing position from the diff line's bounding box. Should anchor to the CM6 line node returned by `view.coordsAtPos(spanStart)`.
- **B4 (mini ✓ / ✕):** the spec's per-span hover toolbar appears unimplemented. The "Hover a change for ✓ / ✕" copy in the popover should be removed if we ship without it, OR build the mini toolbar. The latter is the higher-value path because it's the _only_ way to accept-one-deny-others without leaving the inline overlay.
- **B5 (toast):** simple — call `toast.success("Paragraph polished")` at the end of the apply path (`applyProposalInEditor` or wherever Accept all completes). The `Looks good.` pill for zero-changes paragraphs is also missing.
- **B6 (popover persists):** same handler as B5 should dispatch `clearProposalEffect` on completion.
- **B7 (literal "3" chip):** see C2/C3. Same root cause.

---

## C. Review rail (mock 03)

| #   | Element                                      | Mock expects                                                                                                                                                       | Live ships                                                                                                                                                                                                                                                | Severity                  |
| --- | -------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------- |
| C1  | Rail header layout                           | `PROOFREAD` eyebrow + count pill (primary tint) · `Accept all` · `Reject all` · ✕                                                                                  | Matches structure ✅                                                                                                                                                                                                                                      | **Match**                 |
| C2  | Card chrome chips                            | Anchor `#N` mono + **up to 3 distinct rule chips** (e.g., `Digraph Glossary` / `Style Fluency`) + diff body + rationale + `Accept` · `Ignore` · `Edit then accept` | Anchor + ONE category chip (`orthography`) + a literal `"3"` chip (the raw `ruleIds[0]` value) + body + actions. Confirmed via DOM query: `chips = ["orthography", "3"]`. The LLM is returning string literals like `"3"` as ruleIds and they surface raw | **Major**                 |
| C3  | Chip casing                                  | Title-case labels per `proofread.css`: `Digraph`, `Glossary`, `Style`, `Calque`, `Orthography`                                                                     | UPPERCASE applied via Tailwind `uppercase` class — `ORTHOGRAPHY` instead of `Orthography`                                                                                                                                                                 | Minor (couples with C2)   |
| C4  | Diff body word spacing                       | Each segment (del + ins pair) surrounded by whitespace — `tchiga` (struck) `txiga` (green) with a normal gap                                                       | Insertions and deletions **crash into each other** without whitespace: `stoória`, `ckreioleu`, `fazer→fazer`, `eesforsu`, `mantell`, `liingua`. Hard to parse                                                                                             | **Major**                 |
| C5  | Card focus + hover states                    | `hover` = `primary/30` border; `focused` = `primary` border + 2px ring; `selected` = `primary/50`                                                                  | Wired correctly per `ProposalCard.tsx:86-98`                                                                                                                                                                                                              | **Match** ✅              |
| C6  | Footer kbd hint                              | `j k move · y accept · n ignore · Esc close` in monospace kbd style                                                                                                | Renders ✅                                                                                                                                                                                                                                                | **Match**                 |
| C7  | Rail width                                   | 380px                                                                                                                                                              | Looks right                                                                                                                                                                                                                                               | **Match**                 |
| C8  | Cards ordered by document position           | Yes                                                                                                                                                                | Yes ✅                                                                                                                                                                                                                                                    | **Match**                 |
| C9  | Bilingual pane chrome (A1) when rail is open | Should be hidden in monolingual mode                                                                                                                               | Still showing `+ Add English source` even with the proofread rail open — doubly weird alongside a proofread proposal queue                                                                                                                                | **Blocker** (A1 sub-case) |

### Root cause hunts

- **C2 + C3 + B7 (chip surfacing):** In `ProposalCard.tsx:77-84` the chips are derived as `clamp3([...categories, ...ruleIds-not-in-categories])`. With the API returning `categories: ["orthography"]` and `ruleIds: ["3"]`, the result is the literal two-element chip list. Recommended fix bundle:
  - Tighten the response schema to validate ruleId format (e.g., `^[a-z][a-z0-9._-]+$` and length ≥ 3) so the LLM can't pollute the chip set with bare digits.
  - Map ruleIds to friendly labels (`alupec.digraph` → `Digraph`, etc.) via a lookup before chipping.
  - Drop the `uppercase` Tailwind class; use sentence-case to match `proofread.css`.
- **C4 (diff word spacing):** The API returns `segments[]` from `fast-diff`, which can split on non-word boundaries. The `InlineDiff` renderer likely doesn't preserve whitespace between adjacent `del + ins` segments. Either normalize segments to word boundaries before rendering, OR add a CSS rule `.diff-del + .diff-ins { margin-left: 2px }` (matches the spec's "2px ins margin" guidance) and preserve trailing/leading spaces in each segment.

---

## D. Outdated state (mock 04)

Captured as a side effect of B5 — accepting the popover's `Accept all` mutated paragraph 1's text (`avó → bó`), which changed the paragraph hash, which correctly flipped the rail card to the Outdated state.

| #   | Element                                  | Mock expects                                                          | Live ships                                                                                                                                                                                                             | Severity           |
| --- | ---------------------------------------- | --------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------ |
| D1  | Card flips to `🔒 Outdated`              | Top-right `🔒 Outdated` label appears                                 | Renders correctly ✅                                                                                                                                                                                                   | **Match**          |
| D2  | `Re-run` replaces Accept                 | `↻ Re-run` button replaces `Accept / Ignore / Edit then accept`       | Renders correctly ✅                                                                                                                                                                                                   | **Match**          |
| D3  | Card opacity drop (~55%)                 | Visible dim of the whole card                                         | Hard to tell from the screenshot — opacity-55 may be applied (`ProposalCard.tsx:93`) but contrast against the white card background is subtle. Worth verifying with the DOM inspector that the class actually resolves | Minor              |
| D4  | Stale diff body still shows old proposal | Card still displays the original `del + ins` for context, just dimmed | Shown ✅ (but compounds with C4 spacing issue)                                                                                                                                                                         | **Match**          |
| D5  | Sibling cards unaffected                 | Edits in paragraph A don't flip cards for paragraphs B, C…            | Not directly tested in this audit (single-paragraph doc). Per the spec history (task 1443) this was verified during FR-004 implementation                                                                              | Untested-but-trust |
| D6  | `Accept all` skips outdated with toast   | `Skipped N outdated cards — re-run to refresh.`                       | Not exercised in this audit (would need another fresh-then-edit cycle)                                                                                                                                                 | Untested           |

### Action

D is largely working. Two minor follow-ups:

- **D3:** confirm the opacity-55 class is actually applied vs. a Tailwind purge dropping it; check `bg-card`'s base color — pure white with 55% opacity over a white background is nearly invisible.
- **D6:** add a Playwright check in the eval harness for the `Skipped N outdated cards` toast.

---

## E. Cross-cutting / UX clarity

| #   | Observation                                                                                                          | Recommendation                                                                                                |
| --- | -------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| E1  | `[Proofread]` is the primary action but stays solid primary-tinted even when fetching or when the rail is busy       | Add a `busy` state (spinner) while fetching and a `count` badge when the rail has proposals                   |
| E2  | When the rail opens, bottom status bar still shows `0/N APPROVED` + `TM PAUSED` — translation-flow chrome            | Hide `APPROVED` + `TM` segment when `isMonolingual` (these don't apply to proofread)                          |
| E3  | The toolbar hint `✦ HOVER A PARAGRAPH TO QUICK POLISH` is right-aligned, far from the actual ✦ buttons in the gutter | Inline the hint next to Proofread on first run, or use a tooltip on the first ✦ hover                         |
| E4  | MONOLINGUAL badge is sandwiched between the title and the variant toggle                                             | Move badge to right side of title row (post-A2 variant-toggle removal will free that space)                   |
| E5  | No `MONOLINGUAL` chip on the draft card in `/skrebe`                                                                 | Add the chip on the draft card so the mode is discoverable before opening                                     |
| E6  | Mobile parity not audited in this pass                                                                               | Re-audit at 375px viewport in the follow-up: `ProposalSheet` snap, ✦ tap-target, popover anchoring per FR-009 |

---

## Severity rollup

### Blockers (must fix before further iteration)

- **A1 / C9** `+ Add English source` button leaks into monolingual mode — semantically wrong
- **B3** Popover anchors at top-LEFT of viewport instead of below the diff line — first-time users will think the overlay broke

### Major (visible quality hits, fix in the refactor PR)

- **A2** Sotavento / Barlavento variant toggle visible in monolingual mode
- **A3 + A4 + A5** Editor body is monospace + line-numbered + edge-to-edge instead of prose Inter 17px / 1.72 in a centered card
- **B1 (gutter path)** ✦ gutter click → overlay reliability needs re-verification (toolbar path works; gutter path didn't render in audit session)
- **B2** Gutter ✦ icon is `+`, not the sparkle the spec + toolbar hint reference
- **B4** Mini ✓ / ✕ on hover-over-change is advertised by the popover hint but unimplemented
- **B5** No `Paragraph polished` toast on Accept all
- **B6** Popover doesn't dismiss after Accept all
- **B7 / C2 / C3** Rule chips: literal `"3"` surfacing as a chip + UPPERCASE label casing diverges from mock
- **C4** Diff segments visually overlap — proposed substitutions are unreadable

### Minor (polish, do once majors are in)

A6, A7, A10, D3, D6, E1–E5

### Match (no change needed)

A8 (toolbar), A9 (MONOLINGUAL badge), C1 (rail header), C5 (focus rings), C6 (kbd hint), C7 (width), C8 (order), D1 (outdated label), D2 (Re-run button), D4 (stale diff persists)

---

## Suggested follow-up flow

1. **New session — mock pass:** open this audit + the four screenshots, design a refined mock for the monolingual editor surface inside the app shell (addresses A3 / A4 / A5 with a card + Inter 17px treatment; resolves A1 / A2 by branching the chrome; lands chip labels + diff spacing for C2 / C3 / C4 / B7; specs B3 popover anchor + B4 mini toolbar + B5 toast).
2. **Mock review with user** before any refactor.
3. **Refactor PR plan** that lands the changes in order:
   - W1: A1 / A2 / A10 + E2 (cheap mode-branch on chrome — single PR, fully reversible)
   - W2: B5 + B6 + C2 + C3 + C4 + B7 (visual + small behavior fixes inside existing components — popover dismiss, toast, chip schema tightening, diff spacing)
   - W3: B3 + B4 (overlay positioning + per-span mini toolbar — touches `ProofreadPopover.tsx` + CM6 decoration model)
   - W4: A3 + A4 + A5 (the bigger editor-surface change — likely needs a `monolingual` flag through `EditorView` → `Editor` → `createEditorExtensions`)
   - W5: B1 gutter-path verification + D6 outdated-toast eval + mobile parity (E6)
4. **Update spec.md §Visual Direction** with whatever monolingual-mode token table this lands on, so future contributors don't rediscover the same gaps.

---

## Reference artifacts

- Live screenshots: `.playwright-cli/050-audit-*.png`
  - `050-audit-01-editor-text.png` — editor surface (A)
  - `050-audit-overlay-selection.png` — inline overlay + popover + rail (B + C)
  - `050-audit-mini-toolbar.png` — hover over `del` span (B4 negative result)
  - `050-audit-after-accept.png` — outdated state (D)
- Design mocks: `.claude-design/skrebe-proofread/design_handoff_proofread_mode/screenshots/`
- Visual contract: `.claude-design/skrebe-proofread/design_handoff_proofread_mode/proofread.css`
- Implementation root: `packages/skrebe-web/src/components/proofread/`, `packages/skrebe-web/src/lib/editor/proofread-overlay.ts`, `packages/skrebe-web/src/app/(app)/editor/[id]/page.tsx`

---

## Refactor delta (2026-06-02)

W1–W5 of the [`refactor-plan.md`](./refactor-plan.md) shipped on `feat/050-proofread-refactor` (commits `1406732` / `945c94f` / `becd685` / `52eceac` / `88fdb9a`). This table maps every audit ID from the rollup above to its resolving wave (or to a deferred slot when out of refactor scope).

| ID  | Severity (original)       | Resolved in       | Notes                                                                                                                                                                                                         |
| --- | ------------------------- | ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A1  | **Blocker**               | W1                | `+ Add English source` chrome suppressed in monolingual mode via `{!isMonolingual && targetOnlyHeader}` in `SplitView.tsx`. JSDoc on the targetOnlyHeader gates documents the contract.                       |
| A2  | Major                     | W1 (**OVERRIDE**) | Dialect toggle **kept** — Sotavento / Barlavento is an authoring concern that survives mode. Captured as a deliberate deviation in spec.md §Visual Direction (post-refactor) and in `refactor-plan.md` §0.W1. |
| A3  | Major                     | W4                | Editor body switched to **Inter 17px / line-height 1.72** via the `monolingual` flag threaded through `EditorView → Editor → createEditorExtensions.ts`.                                                      |
| A4  | Major                     | W4                | `lineNumbers()` removed from monolingual by default; restored via the new `/settings` toggle (default off).                                                                                                   |
| A5  | Major                     | W4                | Centered card wrapper introduced inside `SplitView.tsx` for monolingual mode (`bg-card`, `--radius-xl`, padding `36×40`, `shadow-sm`, max-width ~720–820px) on a `bg-background-secondary` rail.              |
| A6  | Minor                     | DEFERRED          | `← All drafts` back link not added; sidebar drafts list remains the only navigation back. Low priority; reconsider if usability testing surfaces it.                                                          |
| A7  | Minor                     | DEFERRED          | `Saved locally` indicator remains in the bottom status bar only (not inlined into the page header).                                                                                                           |
| A8  | Match ✅                  | —                 | Toolbar layout already correct.                                                                                                                                                                               |
| A9  | Match ✅                  | —                 | `MonolingualBadge` already correct.                                                                                                                                                                           |
| A10 | Minor                     | W1                | `Check` hidden in monolingual; `Export` retained.                                                                                                                                                             |
| A11 | Minor (keep)              | W5                | Right icon strip now drives the **activity bar IA** — mode-aware items + hairline separator + sparkle ✦ in monolingual.                                                                                       |
| B1  | Major to retest           | W4 + W6 smoke     | Gutter ✦ click path re-wired by the W3/W4 push-based coordinate pipeline; re-verified in the W6/T-37 Playwright smoke flows (post-bugfix F2).                                                                 |
| B2  | Major                     | W5                | Gutter ✦ icon swapped from `+` to the shared `SparkleIcon` component (same source as the activity-bar ✦).                                                                                                     |
| B3  | **Blocker**               | W3                | Popover anchor pipeline pushed into CM6 via `ViewPlugin` (`view.update` recomputes on geometry changes); reduced-motion path skips `requestAnimationFrame` debounce.                                          |
| B4  | Major                     | W3                | Per-span hover mini ✓ / ✕ widget implemented via CM6 decoration + event delegation. The popover's contract is now backed by behavior.                                                                         |
| B5  | Major                     | W2                | `Paragraph polished` `sonner` toast fires on Accept all.                                                                                                                                                      |
| B6  | Major                     | W2                | Popover dismisses (`removeHunkEffect`) on Accept all.                                                                                                                                                         |
| B7  | Major                     | W2                | Chip schema tightened: title-case labels, up to 3 distinct rule chips + change-count badge; raw `ruleIds[0]` literals are filtered before render.                                                             |
| C1  | Match                     | —                 | Rail header layout already correct.                                                                                                                                                                           |
| C2  | Major                     | W2                | Card chrome chips constrained to the same schema as B7.                                                                                                                                                       |
| C3  | Minor                     | W2                | Title-case applied (no Tailwind `uppercase` class).                                                                                                                                                           |
| C4  | Major                     | W2                | Inline diff gains horizontal gap between `del`/`ins` segments — proposed substitutions readable.                                                                                                              |
| C5  | Match ✅                  | —                 | Card focus / hover already correct.                                                                                                                                                                           |
| C6  | Match                     | —                 | Footer kbd hint already correct.                                                                                                                                                                              |
| C7  | Match                     | —                 | Rail width still 380px (docked variant inherits via `ProposalRail` flush styling).                                                                                                                            |
| C8  | Match                     | —                 | Cards still ordered by document position.                                                                                                                                                                     |
| C9  | **Blocker** (A1 sub-case) | W1 + W5           | Bilingual pane chrome no longer leaks into monolingual; activity bar enforces mutual exclusion across `RightPanel` slots at the type level.                                                                   |
| D1  | Match                     | —                 | `🔒 Outdated` label already renders correctly.                                                                                                                                                                |
| D2  | Match                     | —                 | `↻ Re-run` already replaces Accept.                                                                                                                                                                           |
| D3  | Minor                     | DEFERRED          | Card opacity drop visually subtle on the white background — not changed by the refactor. Revisit if user feedback flags it.                                                                                   |
| D4  | Match                     | —                 | Stale diff persists in the card body.                                                                                                                                                                         |
| D5  | Untested-but-trust        | —                 | Sibling-card isolation untouched by the refactor (FR-004 paragraph-hash isolation still holds).                                                                                                               |
| D6  | Untested                  | W2 + W7 smoke     | `Skipped N outdated cards — re-run to refresh.` toast wired in Accept all; covered in the W7 Playwright smoke flows.                                                                                          |
| E1  | Minor                     | DEFERRED          | `[Proofread]` button still primary-tinted while fetching; busy spinner + count badge deferred to a polish pass post-merge.                                                                                    |
| E2  | Minor                     | W1                | Bottom status bar `APPROVED` + `TM` segments suppressed in monolingual.                                                                                                                                       |
| E3  | Minor                     | W5                | Toolbar ✦ hint replaced by the activity-bar sparkle slot — the IA itself surfaces the affordance.                                                                                                             |
| E4  | Minor                     | W1                | MONOLINGUAL badge no longer sandwiched (single header collapses the spatial conflict).                                                                                                                        |
| E5  | Minor                     | W1                | `MONOLINGUAL` / `BILINGUAL` chip on every draft card in `/skrebe` via `BundleListItem.mode`.                                                                                                                  |
| E6  | Minor                     | W5                | Mobile parity: `MobileTabBar` mode swap, popover anchoring widened with `viewportWidth` + `placement`, `ProposalSheet` 50/90 snap.                                                                            |

### Known follow-up (out of refactor scope)

- **Bilingual document creation flow** — covered in [spec.md §Visual Direction (monolingual, post-refactor)](./spec.md) and tracked as a Skrebe-side IA gap. The `[+ New]` button on `/skrebe` always produces a monolingual bundle; there is no first-class entry point for starting a new English → Kriolu translation today. To be addressed by a separate spec (Home create modes / kebab options / `New bilingual` menu item), not by this refactor PR.
