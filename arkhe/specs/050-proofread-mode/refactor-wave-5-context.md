<!-- cspell:words Skrebe Kriolu ALUPEC oklch popover Sotavento Barlavento Dexie monolingual proofread proofreader Inter Modulith Sonu Sonu's lineNumbers MobileTabBar ProposalRail PanelIconStrip SparkleIcon -->

# Spec 050 Refactor — Wave 5 Context

**Wave goal:** Turn the right activity strip into a real VS Code–style activity bar — exactly one panel docked at a time, with the first slot mode-derived: Proofread (sparkle ✦) in monolingual, Issues in bilingual. Move `ProposalRail` out of its free-floating mount into the docked panel slot alongside `IssuesPanel`, `VersionHistoryPanel`, `GlossaryPanel`, `WordListPanel`, `ReviewLogPanel`. Auto-open the dock after a whole-doc run that yields ≥1 proposal. Coerce `activeRightPanel` on mode flip. Mobile parity: `MobileTabBar` swaps the Issues tab for Proofread in monolingual; `ProposalSheet` behavior unchanged.

**Status:** Implementation complete, quality gates green (1339 unit tests passing across 115 files, typecheck exit 0, lint exit 0, 0 placeholders in changed + new files). Browser A/B against the prototype HTML deferred to the W7 end-of-branch Playwright smoke — every structural change is unit-exercised, but the visual sit-down ("does the dock feel like part of the activity bar?", "is the sparkle ✦ size + alignment right at the 768px and 1280px breakpoints?", "does the post–whole-doc auto-open feel natural or jarring?") needs a real DOM.

**Branch:** `feat/050-proofread-refactor`
**Driven by:** `arkhe/specs/050-proofread-mode/refactor-plan.md` §2.W5
**Previous wave:** W4 (editor surface — Inter 17px / 1.72 leading, centered card, `lineNumbers` setting) shipped as `52eceac`.

---

## 1. Files changed (W5 only — diff against W4 HEAD `52eceac`)

| File                                                                           | Why                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| ------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `packages/skrebe-web/src/types.ts`                                             | Extended `RightPanel` union with `"proofread"`. Mutually exclusive with the other six values; same encoding pattern as `issues`/`history`/etc.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `packages/skrebe-web/src/components/icons/SparkleIcon.tsx` _(new)_             | 4-point star SVG (`fill="currentColor"`). Single source of truth shared between the activity-bar Proofread slot (W5), the mobile tab bar (W5), and the CM6 paragraph gutter widget (`proofread-overlay.ts`, which uses the U+2726 `✦` text char). Tuned to read as the same mark across DOM contexts.                                                                                                                                                                                                                                                                                                                                                      |
| `packages/skrebe-web/src/components/PanelIconStrip.tsx`                        | Replaced the static `PANEL_ITEMS` array with mode-aware derivation: `firstItem = isMonolingual ? PROOFREAD_ITEM : ISSUES_ITEM`, then a hairline `<div className="mt-1 mb-2 h-px w-6 bg-border" />` separator, then four mode-invariant common items (`history`, `reviewlog`, `glossary`, `wordlist`). Proofread badge severity = `"info"` (existing primary-tinted style); badge count comes from a new `proofreadProposalCount` prop.                                                                                                                                                                                                                     |
| `packages/skrebe-web/src/components/MobileTabBar.tsx`                          | Split the old `PRIMARY_TABS` into `ISSUES_TAB` + `PROOFREAD_TAB` + `COMMON_PRIMARY_TABS = [glossary, wordlist, history]`. `firstTab` is mode-derived inside the component body so the four-tab + overflow grid stays geometrically identical. Proofread badge uses `"info"` severity for parity with the desktop strip.                                                                                                                                                                                                                                                                                                                                    |
| `packages/skrebe-web/src/components/proofread/ProposalRail.tsx`                | Added `docked?: boolean` prop. When `docked`, the outer `<aside>` switches from the legacy floating-card class string (`sticky top-12 … rounded-xl border … shadow-sm` + inline `maxHeight: "calc(100vh - 96px)"`) to a flush activity-bar panel (`flex w-[380px] … self-stretch overflow-hidden border-l border-border bg-background-secondary`). Default `false` keeps the legacy look for any caller still mounting outside the dock slot.                                                                                                                                                                                                              |
| `packages/skrebe-web/src/hooks/useProofread.ts`                                | Widened `UseProofread.run`'s return from `Promise<void>` to `Promise<ProofreadRunResult>` — same shape `runParagraph` already returned. Implementation just forwards `runWithMode("whole-doc", …)`'s result so the editor can branch on `result.ok && result.proposalCount > 0` to auto-open the dock.                                                                                                                                                                                                                                                                                                                                                     |
| `packages/skrebe-web/src/app/(app)/editor/[id]/page.tsx`                       | Five wire-ups: (1) `isProofreadPanelExpanded = activeRightPanel === "proofread"`; (2) `toggleProofreadPanel` factory next to the existing ones; (3) `useEffect` coerces `activeRightPanel` on mode flip (mono → never resolves `"issues"`, bilingual → never resolves `"proofread"`); (4) `handleProofreadWholeDoc` auto-opens the dock after a non-empty whole-doc result; (5) `<ProposalRail docked …/>` moved into the docked slot alongside `IssuesPanel` etc., wrapped in `{isMonolingual && isProofreadPanelExpanded && …}`. `PanelIconStrip` and `MobileTabBar` mounts get `mode={bundleMode}` + `proofreadProposalCount={proofreadProposalCount}`. |
| `packages/skrebe-web/src/components/__tests__/PanelIconStrip.test.tsx` _(new)_ | 13 assertions pinning the W5 contract: mode swap (mono first item = `Toggle Proofread panel`, bilingual = `Toggle Issues`), SparkleIcon emits a `fill="currentColor"` SVG (the other panels are stroke-only), primary-tinted badge wiring, hairline separator presence, active-panel highlight class set, four common items render in both modes (5 buttons total = 1 first + 4 common).                                                                                                                                                                                                                                                                   |
| `packages/skrebe-web/src/components/__tests__/MobileTabBar.test.tsx`           | Added `mode: "bilingual"` + `proofreadProposalCount: 0` to `defaultProps` (required props now). Added a new `describe("monolingual mode", …)` block with 4 tests: Issues tab replaced by Proofread, `onTogglePanel("proofread")` dispatched, primary-tinted badge with `proofreadProposalCount`, badge hidden at count 0.                                                                                                                                                                                                                                                                                                                                  |
| `packages/skrebe-web/src/hooks/__tests__/useProofread.test.ts`                 | Widened `runFinished`'s type annotation from `Promise<void>` to `ReturnType<typeof result.current.run>` so the existing transition-state test still compiles after the signature widen. Added 4 new `run()`-result contract tests: requested-id-only count, zero-match returns `proposalCount: 0`, transport error returns `ok: false`, empty-paragraphs short-circuits to `{ ok: true, proposalCount: 0 }` without calling the service.                                                                                                                                                                                                                   |

`git diff --stat` since W4:

```
 .../skrebe-web/src/app/(app)/editor/[id]/page.tsx  |  80 +++++++---
 packages/skrebe-web/src/components/MobileTabBar.tsx |  71 ++++++---
 packages/skrebe-web/src/components/PanelIconStrip.tsx | 167 +++++++++++++--------
 .../src/components/__tests__/MobileTabBar.test.tsx |  56 +++++++
 .../src/components/proofread/ProposalRail.tsx     |  25 ++-
 .../src/hooks/__tests__/useProofread.test.ts      |  64 +++++++-
 packages/skrebe-web/src/hooks/useProofread.ts     |  14 +-
 packages/skrebe-web/src/types.ts                  |   1 +
 8 files changed, 366 insertions(+), 112 deletions(-)
```

Plus 2 new files: `packages/skrebe-web/src/components/icons/SparkleIcon.tsx`, `packages/skrebe-web/src/components/__tests__/PanelIconStrip.test.tsx`.

---

## 2. Quality gates (fresh evidence)

| Gate            | Command                                                                                                                                       | Result                                                             |
| --------------- | --------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------ |
| Tests green     | `pnpm -C packages/skrebe-web exec vitest run --reporter=dot`                                                                                  | **115 files / 1339 tests passing** ✓ (+19 from W4's 1320 baseline) |
| Typecheck clean | `pnpm -C packages/skrebe-web exec tsc --noEmit`                                                                                               | exit 0 (no output) ✓                                               |
| Lint clean      | `pnpm lint:web`                                                                                                                               | exit 0 (no output) ✓                                               |
| No placeholders | `git diff --name-only HEAD \| xargs grep -nE 'TODO\|FIXME\|NotImplementedError'` + same grep on `SparkleIcon.tsx` + `PanelIconStrip.test.tsx` | 0 matches ✓                                                        |

---

## 3. Confessions — Wave 5

### Deviation 1 — `toggleProofreadPanel` factory wired only as the close handler

Refactor-plan §2.W5.3 says "Add `toggleProofreadPanel = togglePanel("proofread")` next to the existing factories (1295–1319)" and to "Pass `proofreadProposalCount` into `<PanelIconStrip … />` so the badge stays live." The plan implicitly expects symmetry with the other factories (`toggleIssuesPanel`, `toggleHistoryPanel`, etc.) which are passed to each panel's `onToggleExpanded`. The docked `ProposalRail` doesn't have an `onToggleExpanded` prop in the way `IssuesPanel` does — it has `onClose`. I wired `toggleProofreadPanel` as `onClose={toggleProofreadPanel}` (since `togglePanel("proofread")` from `activeRightPanel === "proofread"` reliably yields `"none"`, which is the close semantics).

- **Why:** Two reasons. (a) The lint rule fires `no-unused-vars` if I declare the factory and never use it — keeping it as a same-shape token vs. its siblings without a consumer breaks the build. (b) Wiring it as `onClose` is semantically correct: closing the dock IS toggling proofread off, and when the close button renders, we know the dock is open, so `togglePanel` and `setActiveRightPanel("none")` are equivalent. The symmetric pattern stays intact: every right-strip factory has exactly one consumer.
- **What's still owed:** Nothing. The W7 visual A/B should confirm that the Close button (`✕` in the rail header) feels like a panel-toggle and not a destructive action — the legacy floating-rail close used to call `proofread.rejectAll()` (which discarded the proposals); the docked close just hides the panel and leaves the proposal set intact. That's a UX change worth flagging in the W7 PR body.

### Deviation 2 — Docked rail uses a conditional mount, not an always-mounted collapse

`IssuesPanel` / `VersionHistoryPanel` / etc. follow a "always render, but swap classes" pattern: when `isExpanded` is false they set `w-0 border-l-0` so they take zero horizontal space but stay in the DOM. I shipped `ProposalRail` as a conditional mount — `{isMonolingual && isProofreadPanelExpanded && <ProposalRail docked … />}` — instead of an `isExpanded`-driven width swap.

- **Why:** Two arguments converged. (a) The rail's React tree is much heavier than the other panels (per-proposal `ProposalCard`s with their own `useState` for chips and diff hover, a `useRef`-driven `ANNOUNCE_FADE_MS` timer, a `ConfirmDialog` portal for Reject-all). Keeping it mounted while collapsed would (i) leave the announce timer running, (ii) hold the `showRejectConfirm` state across visibility flips, (iii) keep the `useEffect` cleanup chain wired to a hidden DOM. The existing `mode === "bilingual"` early-return already conditionally unmounts the rail today; that pattern is the safer transition. (b) The other panels are mode-invariant, so they can afford to stay mounted; the rail is mono-only, and the `isMonolingual && …` guard is already implicit in the docked render contract.
- **What's still owed:** If the W7 smoke surfaces a render-jank on dock open (e.g. ProposalCard mount cost is visible on slow machines), the cheapest fix is to keep `ProposalRail` always mounted with an `isExpanded` prop that swaps `w-[380px]` ↔ `w-0` on the outer `<aside>` — same shape as `IssuesPanel`. Not pre-emptively done because the rail's mount cost is bounded by the proposal count (typically 0–20 cards), and unmounting cleanly clears the `ANNOUNCE_FADE_MS` timer via the existing `useEffect` cleanup.

### Deviation 3 — Auto-open uses `setActiveRightPanel` directly instead of `dispatch`

Refactor-plan §2.W5.3 says: "When `handleProofreadWholeDoc()` returns a non-empty proposal set, **dispatch** `setActiveRightPanel("proofread")`." I called the setter directly (`setActiveRightPanel("proofread")`) instead of going through any kind of dispatch indirection.

- **Why:** `activeRightPanel` is a local `useState` in `editor/[id]/page.tsx`, not a reducer. There is no `dispatch` to route through — the plan's wording was a hand-wave. Direct setter call is correct.
- **What's still owed:** Nothing — this is a wording mismatch, not a behavior gap. Flagging it because a future reviewer reading the plan side-by-side with the code might wonder if a reducer migration was skipped.

### Deviation 4 — Reject-all collapses the dock; Accept-all leaves it open

The plan doesn't specify whether Accept-all should auto-close the dock once all proposals are accepted. I shipped two different behaviors for the rail's terminal actions: Reject-all → confirm → `proofread.rejectAll()` + `setActiveRightPanel("none")`; Accept-all → `handleProofreadAcceptAll()` (existing) without closing the dock.

- **Why:** Reject-all is destructive — the user has just said "throw all of this away", so hiding the dock immediately gives them a clean editor. Accept-all is constructive — once it lands, the rail body flips to the "All set — your Kriolu looks clean." empty state (existing ProposalRail behavior at line 178). Leaving the dock open gives that confirmation a place to land; the user closes it explicitly when ready. Mirrors how Notion/Linear treat "no-op" panel states (Notion's comments panel stays open after resolving the last comment).
- **What's still owed:** W7 visual A/B should confirm the "All set" empty state reads as a moment of completion and not a stale UI. If it feels like dead weight, the post-accept-all close is a one-line addition next to `handleProofreadAcceptAll`. Not pre-emptively done because the plan didn't call for it and the existing empty-state component is well-designed for this case.

### Deviation 5 — Mobile sparkle has no behavior change beyond the tab swap

Refactor-plan §2.W5.4 says: "the activity-bar pattern collapses on mobile to: persistent bottom tab bar (existing `MobileTabBar`) + `ProposalSheet` for proofread (50/90 snap, already shipped). No new sheet needed; just confirm the entry-point button in `MobileTabBar` shows the sparkle ✦ + proposal count badge when in monolingual mode." I shipped exactly that — the sparkle tab swaps in for Issues, badges with `proofreadProposalCount`, and tap dispatches `togglePanel("proofread")`. **But:** `ProposalSheet`'s `open` prop is still gated on `proofreadHasProposals`, NOT on `activeRightPanel === "proofread"`.

- **Why:** Preserves the existing mobile contract — the sheet auto-opens when proposals arrive (whole-doc run) and stays open until the user dismisses it or all proposals are resolved. Coupling it to `activeRightPanel` would change behavior in two ways: (a) tapping the sparkle while there are no proposals would surface an empty sheet (jarring on mobile); (b) tapping another tab (e.g. Glossary) while proposals exist would close the sheet (loses progress). Neither is improvement.
- **What's still owed:** This means a mobile user in monolingual with no proposals who taps the sparkle gets visual feedback only (the sparkle highlights as active, `activeRightPanel === "proofread"`) but no sheet — a slight UX dead-end. The intentional path on mobile is: Header's [Proofread ▾] → run whole-doc → sheet auto-opens. The sparkle tab is then a status indicator + jump-to-active-panel affordance, not the run entry point. W7 mobile smoke (FR-009) should confirm this reads as intended at 375×812.

---

## 4. Acceptance criteria mapping (per refactor-plan §6 W5)

> **Done means:** Right strip shows sparkle in monolingual; clicking opens Proofread panel and closes whatever else was open; bilingual still shows Issues.

| Criterion                                          | Evidence                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| -------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Sparkle ✦ shown in monolingual                     | `PanelIconStrip.tsx:64-69` (`PROOFREAD_ITEM` uses `<SparkleIcon className="h-5 w-5" />`). `PanelIconStrip.tsx:152` (`firstItem = isMonolingual ? PROOFREAD_ITEM : ISSUES_ITEM`). Unit-pinned by `PanelIconStrip.test.tsx:88-94` ("uses the SparkleIcon (currentColor fill) for the Proofread slot").                                                                                                                                                                                                                                                         |
| Clicking opens Proofread panel + closes others     | `editor/[id]/page.tsx:1325-1329` (`toggleProofreadPanel = useCallback(() => togglePanel("proofread"), [togglePanel])`). `editor/[id]/page.tsx:1298-1302` (`togglePanel` uses `setActiveRightPanel((prev) => (prev === panel ? "none" : panel))` — mutually exclusive by construction). `editor/[id]/page.tsx:2375-2402` (`{isMonolingual && isProofreadPanelExpanded && <ProposalRail docked …/>}` — the dock only renders when proofread is selected). Unit-pinned by `PanelIconStrip.test.tsx:114-124` (`onTogglePanel('proofread')` dispatched on click). |
| Bilingual still shows Issues                       | `PanelIconStrip.tsx:152` (`firstItem = isMonolingual ? PROOFREAD_ITEM : ISSUES_ITEM`). Pinned by `PanelIconStrip.test.tsx:34-40` ("renders Issues as the first item" in bilingual) and `PanelIconStrip.test.tsx:42-47` ("does not render a Proofread toggle" in bilingual).                                                                                                                                                                                                                                                                                  |
| Mode-coercion on mode flip                         | `editor/[id]/page.tsx:611-620` (`useEffect` coerces `issues → proofread` on mono switch and `proofread → issues` on bilingual switch).                                                                                                                                                                                                                                                                                                                                                                                                                       |
| Auto-open dock on non-empty whole-doc run          | `editor/[id]/page.tsx:1494-1497` (`if (result.ok && result.proposalCount > 0) setActiveRightPanel("proofread")`). Pinned by the new `useProofread.test.ts` `run()` contract tests (lines 600-650+) — `run()` returns `ProofreadRunResult` so the auto-open guard has a stable input.                                                                                                                                                                                                                                                                         |
| Mobile parity (sparkle tab + badge in monolingual) | `MobileTabBar.tsx:178-180` (mode-derived `firstTab`). Unit-pinned by 4 new tests in `MobileTabBar.test.tsx` ("monolingual mode" describe block).                                                                                                                                                                                                                                                                                                                                                                                                             |

---

## 5. Outstanding for W6 / W7

- **W6 (docs):** spec.md `## Visual Direction (monolingual, post-refactor)` table; `visual-audit.md` `## Refactor delta` section; one-paragraph note in `docs/adr/0022-…` under `## Refactor follow-up (2026-06)`. Decision per refactor-plan §2.W6.3: **no new ADR** — the `RightPanel` union already enforces mutual exclusion at the type level, and W5 only adds a slot + UI semantics.
- **W7 (gates + PR):**
  - Re-run `pnpm lint`, `pnpm typecheck`, `pnpm test:web` at the branch tip (sanity).
  - `pnpm eval:proofread` — no regression expected (W5 doesn't touch the API route, prompt builders, eval harness, or `useProofread` reducer; only widens `run`'s return). Refresh baseline only if chip-label changes from W2 shifted the snapshot.
  - Playwright smoke (5 monolingual flows + bilingual regression). Specifically for W5: open monolingual draft → click sparkle ✦ in activity bar → Proofread panel docks → click clock (History) → Proofread closes, History opens (mutual exclusivity). And: "Skipped N outdated cards" toast smoke (D6 from audit).
  - Confirm Deviation 4: does the Accept-all "All set" empty state feel like completion or like dead UI?
  - Confirm Deviation 5: does the mobile sparkle tap-without-proposals dead-end feel acceptable, or should we tweak `ProposalSheet`'s open guard?
  - Capture before/after screenshots for the PR body.

---

## 6. Resume

```bash
/core:develop @arkhe/specs/050-proofread-mode/
```

Wave 5 context saved to `arkhe/specs/050-proofread-mode/refactor-wave-5-context.md`.
Next: W6 (spec.md `## Visual Direction` + `visual-audit.md` delta + ADR follow-up note).
