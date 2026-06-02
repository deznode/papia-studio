# Wave 7 Context — Proofread Mode Bug Fixes

**Spec:** 050-proofread-mode
**Wave:** 7 (unplanned) — UI-verify blocker fixes
**Generated:** 2026-06-02
**Session:** completed

---

## Why this wave exists

W1–W6 shipped the full proofread spec; W6's quality gates passed and the
wave context was generated. The UI-verification step that followed (tasks
#1438–#1446) surfaced two blocker bugs that prevented `spec.md → Complete`:

- **#1447 F2** — Clicking the per-paragraph ✦ gutter button registered as a
  click but did not dispatch `/api/proofread`. No popover, no overlay, no
  console error.
- **#1448 F3** — Clicking "Accept all" in the rail triggered
  `Maximum update depth exceeded` and 200+ identical React warnings within
  seconds; the page became unresponsive.

Both are real regressions in the shipped UI and were treated as a single
bug-fix wave.

---

## Root causes (systematic-debugging Phase 1–3)

### F2 — silent ✦ click

The gutter's `cm-proofread-gutter` rendered zero `cm-gutterElement` children
on bundle load. Empirical evidence: `document.querySelectorAll(
'.cm-proofread-spark').length === 0` after a fresh reload; the count flipped
to `2` the instant the user typed a single space.

The page's `setParagraphAnchorsEffect` dispatch (line 1724) fires the same
React commit cycle as the Editor's value-sync `view.dispatch({ changes })`.
The Editor mount creates `view B` with `EditorState.create({ doc: value })`
— so the value-sync's "currentDoc === value" check short-circuits and never
dispatches a doc-change transaction. The first dispatch the gutter sees is
the page's pure-effect `setParagraphAnchorsEffect`, and `SingleGutterView.
update()`'s `RangeSet.eq` comparison against the just-constructed (empty)
marker set didn't trigger a redraw consistently. Typing the next character
emits a `docChanged` transaction → gutter re-measures → sparks appear.

The secondary bug discovered alongside: `paragraphs.find((p) =>
p.startOffset === oldOffset || p.text.length > 0)` always returned the first
paragraph because the `||` short-circuits — clicking ✦ on paragraph 2 fired
proofread for paragraph 1.

### F3 — Accept-all infinite loop

The stale-detector's bounds check (`startOffset + beforeLength > docLength`)
fires `onStale(paragraphId)` **unconditionally on every** `recheckAfterUpdate`
— not gated on `update.docChanged`. The page's `setActiveProposalsEffect`
publishes records computed from the immutable `paragraphId` (offset at
proposal time) + `proposal.before.length`, which means after Accept-all
trims a paragraph the stored bounds become permanently invalid.

The loop:

1. Apply P2 → doc shrinks → stale-detector bounds check fires
   `onStale(P2)` → `markOutdated(P2)` → React re-render
2. Page effect re-publishes records with **same stale bounds**
3. `setActiveProposalsEffect` clears `firedThisGeneration`
4. Next React-commit cycle: bounds check fires `onStale(P2)` again
5. `MARK_OUTDATED` reducer returned a new state object even when the id was
   already outdated → triggered another re-render → goto step 2

---

## Fixes

| File                                  | Fix                                                                                                                                                                                                                                                                                                             |
| ------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `editor/[id]/page.tsx:1746`           | Filter `setActiveProposalsEffect` records to `pendingIds` only — applied/ignored/outdated paragraphs no longer need staleness watching, and excluding them breaks the feedback loop.                                                                                                                            |
| `editor/[id]/page.tsx:1727`           | Wrap the anchor dispatch in `requestAnimationFrame` + `view.requestMeasure()` so the gutter ViewPlugin recomputes markers after the value-sync transaction has settled. Cancels the rAF on cleanup.                                                                                                             |
| `editor/[id]/page.tsx:1651`           | Replace the buggy `paragraphs.find((p) => p.startOffset === oldOffset \|\| p.text.length > 0)` with the correct `paragraphs.find((p) => p.startOffset === oldOffset) ?? paragraphs[0]` fallback.                                                                                                                |
| `hooks/useProofread.ts:141, 152, 180` | Make `ACCEPT_PROPOSAL`, `IGNORE_PROPOSAL`, and `MARK_OUTDATED` idempotent — return same state when the requested transition is a no-op (already applied/ignored/outdated without the conflicting flag). Defense-in-depth against future feedback loops; would have softened F3 even without the records filter. |

---

## Verification (live browser)

- F2 — load doc → `document.querySelectorAll('.cm-proofread-spark').length`
  returns `2` immediately on bundle load (previously `0` until typing).
- F3 — Proofread ▾ → Whole document → rail mounts with 2 cards → click
  "Accept all" → page console reports `0 errors, 3 warnings` (previously
  200+ "Maximum update depth exceeded" errors at ~100ms intervals).
- 1273 web tests + 56 eval tests pass; lint clean; typecheck clean.

---

## What did not change

- ADR-0022 — still Accepted; the fixes are mechanical, the architecture
  stands.
- `proofread-overlay.ts` — gutter marker compute logic unchanged; only the
  page-side wiring needed adjustment.
- `accept-all.ts` — `runAcceptAll` flow unchanged (reverse-order iteration
  - per-card stale catches); the loop fix is upstream of it.
- `stale-detector.ts` — left as-is; the records filter on the publish side
  is sufficient to break the loop. Gating the bounds check on
  `update.docChanged` could be a future hardening but is not load-bearing
  given the filter fix.

---

## Carry-overs

- T-34 live `eval:proofread --write-baseline` run is still deferred to
  user invocation (independent of these fixes).
- The CM6 gutter-refresh story has a quirk worth a follow-up: the
  `requestAnimationFrame` + `requestMeasure` pattern works but is a
  workaround. A cleaner future refactor: move the anchor computation into
  a derived state field inside `proofread-overlay.ts` (auto-recompute from
  `view.state.doc` on every transaction) — eliminates the React↔CM6 sync
  race entirely. Not required for shipping.

---

## Git state

- **Branch:** `feat/050-proofread-mode`
- **Commits since W6:** none yet — this wave's changes are uncommitted at
  the time this context is written.
- **Files modified (3):**
  - `packages/skrebe-web/src/app/(app)/editor/[id]/page.tsx`
  - `packages/skrebe-web/src/hooks/useProofread.ts`
  - `arkhe/specs/050-proofread-mode/spec.md` (Status → Complete)
- **Files added (1):**
  - `arkhe/specs/050-proofread-mode/wave-7-context.md` (this file)
