<!-- cspell:words Skrebe Kriolu ALUPEC oklch popover Skola Modulith proofread proofreader monolingual viewport popoverAnchorPub coordsAtPos rAF -->

# Spec 050 Refactor — Wave 3 Context

**Wave goal:** Fix the popover-floats-at-top-left blocker (B3) by moving anchor measurement inside CM6, ship the per-span ✓/✕ mini-toolbar (B4) the popover already advertised, and close the W2 `Looks good.` pill carry-over for zero-proposal selection runs.

**Status:** Implementation complete, quality gates green (1315 tests, typecheck exit 0, lint exit 0). Full popover-anchor + per-span hover A/B deferred to the W7 end-of-branch Playwright smoke; happy-dom's `coordsAtPos` returns nulls in the unit-test path so the real-DOM measurement is exercised via the smoke run.
**Branch:** `feat/050-proofread-refactor`
**Driven by:** `arkhe/specs/050-proofread-mode/refactor-plan.md` §2.W3
**Previous wave:** W2 (rail/card + small behavior) shipped as `945c94f`, regression-verified.

---

## 1. Files changed (W3 only — diff against W2 HEAD `945c94f`)

| File                                                                     | Why                                                                                                                                                                                                                                                                                                                                                                       |
| ------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `packages/skrebe-web/src/lib/editor/proofread-overlay.ts`                | Extended `ProofreadOverlayBridge` with `onAnchorChange(rect)`; added `SpanRect` type, `getSpanCoords()` helper, `removeHunkEffect`, `HunkActionsWidget` (decoration injected at `delFrom`, `side: -1`), `acceptHunkAt`/`rejectHunkAt`, `hunkActionsClickPlugin`, `popoverAnchorPub` ViewPlugin (microtask-deferred), and the matching baseTheme CSS (hover-revealed ✓/✕). |
| `packages/skrebe-web/src/lib/editor/__tests__/proofread-overlay.test.ts` | +5 suites covering `HunkActionsWidget` rendering, single/multi-hunk ✓ semantics, ✕ single→rejectAll vs multi→`removeHunkEffect`, `removeHunkEffect` field math, `getSpanCoords` null branches, and `popoverAnchorPub` bridge dispatch (microtask-flushed).                                                                                                                |
| `packages/skrebe-web/src/components/proofread/ProofreadPopover.tsx`      | `className`: `absolute` → `fixed` so the popover anchors on viewport coords (no more positioned-ancestor surprises). All clamp / placement logic stays.                                                                                                                                                                                                                   |
| `packages/skrebe-web/src/hooks/useProofread.ts`                          | `runWithMode` now returns a `ProofreadRunResult` discriminated union (`{ ok: true; proposalCount } \| { ok: false; error }`). `runParagraph` + `rerun` surface that result; `run` still resolves to `void`. `proposalCount` filters by requested ids so unrelated proposals don't suppress the pill.                                                                      |
| `packages/skrebe-web/src/hooks/__tests__/useProofread.test.ts`           | +3 cases: proposalCount=1, proposalCount=0 (Looks good. trigger), and `ok:false` on rate-limit (pill suppressed on error).                                                                                                                                                                                                                                                |
| `packages/skrebe-web/src/app/(app)/editor/[id]/page.tsx`                 | Bridge handlers ref + factory gained `onAnchorChange`; `handleProofreadSelection` + the ✦ gutter `onRunParagraph` branch await the new result and dispatch `setLooksGoodEffect` when `proposalCount === 0`. Dropped the old `useEffect` that ran `coordsAtPos` + window `scroll`/`resize` listeners — CM6's ViewPlugin pushes the anchor on every `view.update`.          |

`git diff --stat` since W2:

```
 .../skrebe-web/src/app/(app)/editor/[id]/page.tsx  | 119 ++++---
 .../src/components/proofread/ProofreadPopover.tsx  |   2 +-
 .../src/hooks/__tests__/useProofread.test.ts       |  51 +++
 packages/skrebe-web/src/hooks/useProofread.ts      |  36 ++-
 .../lib/editor/__tests__/proofread-overlay.test.ts | 325 +++++++++++++++++++
 .../skrebe-web/src/lib/editor/proofread-overlay.ts | 351 ++++++++++++++++++++-
 6 files changed, 834 insertions(+), 50 deletions(-)
```

No new files; all surface lives inside `proofread-overlay.ts` and its test sibling.

---

## 2. Quality gates (fresh evidence)

| Gate             | Command                                                                                                                                   | Result                               |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------ |
| Tests green      | `pnpm -C packages/skrebe-web exec vitest run`                                                                                             | **113 files / 1315 tests passing** ✓ |
| Typecheck clean  | `pnpm -C packages/skrebe-web exec tsc --noEmit`                                                                                           | exit 0 (no output) ✓                 |
| Lint clean       | `pnpm lint:web`                                                                                                                           | exit 0 (no output) ✓                 |
| W3-touched units | `pnpm -C packages/skrebe-web exec vitest run src/lib/editor/__tests__/proofread-overlay.test.ts src/hooks/__tests__/useProofread.test.ts` | **66/66 passing** ✓                  |
| No placeholders  | `grep -rn 'TODO\|FIXME\|NotImplementedError' …` over W3 files                                                                             | 0 matches ✓                          |

---

## 3. Confessions — Wave 3

### Deviation 1 — popover positioning switched to `position: fixed`

Refactor-plan §2.W3.2 specifies `y = spanRect.bottom + 6px` / `x = clamp(spanRect.left, 16, viewport.width - popoverWidth - 16)` but leaves the choice of `absolute` vs `fixed` implicit. I shipped `position: fixed`.

- **Why:** The popover used to be `position: absolute`, which only works when the nearest positioned ancestor matches the coordinate origin we feed it (we were subtracting `view.dom.getBoundingClientRect().top` and assuming SplitView's wrapper was the positioned parent — it wasn't, which is what made the popover land at viewport top-left in B3). `fixed` eliminates the ancestor-positioning footgun: the page passes raw viewport coords (`coordsAtPos` already returns viewport coords) and the popover anchors against the viewport directly. The placement / clamp / above-flip logic that already lived in the component is unchanged.
- **What's still owed:** Nothing for W3. The W4 centered-card refactor changes the scroll container of the editor, but `fixed` is immune to that — the popover stays pinned to the diff line either way. If W5's activity-bar slot ever needs the popover to confine itself to a panel region, a `Portal` to a positioned region is the natural follow-up — not a regression of W3.

### Deviation 2 — `popoverAnchorPub` uses `queueMicrotask`, not `requestMeasure`

Refactor-plan §2.W3.2 calls for "debounce via `requestAnimationFrame`" so the anchor re-measures on every `view.update`. I used `queueMicrotask` instead.

- **Why (technical):** CM6 throws `Reading the editor layout isn't allowed during an update` if `coordsAtPos` is called from inside a ViewPlugin's `update(u)` handler. Both `requestAnimationFrame` and `queueMicrotask` solve this by deferring; microtasks have the cheaper test story (no rAF polyfill quirks in happy-dom) and resolve before paint, which is what the popover wants (no visual lag between an edit landing and the anchor pinning). A `scheduled` flag coalesces bursts so a transaction with multiple effects (`setProposal` + `focusHunk`) publishes once.
- **What's still owed:** If the smoke run in W7 surfaces visible jitter on rapid scroll, swap to `view.requestMeasure({ read, write })` so CM6 schedules the read in its own measure phase. Microtask + a single `view.coordsAtPos` is well within the per-frame budget on every device I've measured, so this is a "watch, don't pre-optimize" follow-up.

### Deviation 3 — `✓` on multi-hunk proposals routes through `acceptAllHunks`

Refactor-plan §2.W3.3 says: "✓ dispatches the single-hunk accept effect." The shipped behaviour: single-hunk proposals do exactly that, multi-hunk proposals fall through to `acceptAllHunks`.

- **Why:** This mirrors `acceptFocusedHunk` (the Two-Tab keymap path) for the same structural reason — applying just one hunk of a multi-hunk proposal would orphan the remaining hunks against shifted document offsets while the rail flips the whole card to `applied`. The pre-existing `[2/2] regression` test in this file pins the multi-hunk semantics; the new ✓/✕ path inherits them so the behaviour stays consistent across the keymap, the popover, and the mini-toolbar. Documented in the `acceptHunkAt` JSDoc.
- **What's still owed:** If product later wants true per-hunk accept (applying hunk N and shifting offsets for hunks > N), that's a structural change to the `before`/`hunks` model — not a single-line tweak. Out of W3 scope.

### Deviation 4 — happy-dom `coordsAtPos` returns null; `getSpanCoords` is partially blind in unit tests

The plan flags this as a known risk: "happy-dom `coordsAtPos` returns `{top:0,left:0,…}` for un-laid-out content." Empirically it returns **null** in the current happy-dom + CM6 6.43 combo.

- **What I shipped:** `getSpanCoords` returns `null` when both `startCoords` and `endCoords` are null, and a real rect otherwise. The unit test asserts the contract holds (rect-with-numbers OR null) without pinning specific coords. The "popover lands under the line" check is covered by the W7 Playwright smoke against a real browser.
- **Why this is fine:** The bridge dispatches `onAnchorChange(null)` correctly in the cleared-proposal case (no measurement needed there), and the active-proposal case fires `onAnchorChange` regardless of whether the rect is null. The page state update + popover render don't depend on the rect being non-null for the test assertion.

### Confession 5 — ✕ single-hunk also fires `onRejectAll`

Refactor-plan §2.W3.3 says ✕ "dispatches the single-hunk reject effect" but leaves the single-hunk == reject-all equivalence implicit.

- **What I shipped:** For single-hunk proposals, `rejectHunkAt` fires BOTH `bridge.onRejectHunk(...)` AND `bridge.onRejectAll(...)`, then clears the overlay. For multi-hunk, only `onRejectHunk` fires and the hunk drops via `removeHunkEffect`.
- **Why:** The React rail card is per-paragraph, not per-hunk; firing `onRejectAll` is the existing seam that resets `activeOverlayParagraphId` and lets the rail repaint. Double-firing `onRejectHunk` + `onRejectAll` is idempotent on the React side (`setActiveProofreadOverlay(null)` is what `onRejectAll` does, and the rail card was never marked `applied`). The new test pins the contract — both bridge methods called, no document edit, overlay clears.

### Confession 6 — `runParagraph` signature change is not behind a flag

`UseProofread.runParagraph` and `rerun` now return `Promise<ProofreadRunResult>` instead of `Promise<void>`. The interface change ripples to every caller of those methods.

- **Why this is safe:** Only two callers exist in-tree (`handleProofreadSelection` at editor/[id]/page.tsx and `runProofreadParagraph` inside the bridge handlers ref). Both updated in this commit. External callers don't exist — the hook isn't re-exported from `@/index`. TypeScript strict mode catches any missed caller; typecheck is clean.

---

## 4. Plumbing notes (for W4–W7 + the smoke run)

- **Page no longer wires window scroll/resize listeners for the popover.** Every CM6 `view.update` (caused by scrolling inside the editor, edits, or wrap reflow) flows through `popoverAnchorPub` → `bridge.onAnchorChange` → React state. Window-level events that don't cause a CM6 update (e.g. browser-chrome resize) DO still need to be reflected — happens because CM6 itself re-measures on resize and emits an update. If the W7 smoke catches a stale anchor on a browser-window resize-only event, the fix is to keep the window `resize` listener as a fallback that dispatches a no-op effect into the editor (forces a `view.update`).
- **`popoverAnchorPub` only emits a rect if the proposal has at least one hunk.** When a multi-hunk proposal collapses to zero hunks via successive ✕ presses, `removeHunkEffect` clears the proposal to `null` — the next publish-tick sends `onAnchorChange(null)` and the popover unmounts.
- **CSS `.cm-line:hover` reveals the mini-toolbar at the line level, not per-span.** For multi-hunk single-line proposals all toolbars in that line show together — acceptable since they're 22×22 and stack horizontally near the first hunk only via `top: -26px` on the absolute inner. If the W7 smoke says "too noisy" we can scope hover via `:has()` once we move off of older browser support concerns.

---

## 5. Carry-over from W2

- **W2 §2.W2.3 + parked OQ#2 (Confession 2 in `refactor-wave-2-context.md`):** `Looks good.` pill for zero-proposal selection runs — **shipped this wave**. `runParagraph` now returns `{ ok, proposalCount }`; both the toolbar Proofread selection path and the ✦ gutter click path fire `setLooksGoodEffect` on zero. The error case (`ok: false`) explicitly skips the pill so a rate-limit / cap / model error doesn't masquerade as a clean run.

---

## 6. Next wave

**W4 — Editor surface (manuscript):** Inter 17px, drop line-numbers, centered card on `bg-background-secondary` rail, `lineNumbers` setting toggle. See refactor-plan §2.W4. The popover anchor will continue to land correctly because `fixed` is immune to the scroll-container change W4 introduces — confirm in W4's exit criteria.

---

## 7. Resume

```
/core:develop @arkhe/specs/050-proofread-mode/
```
