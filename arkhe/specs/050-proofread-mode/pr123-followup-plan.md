# Spec 050 — PR #123 Review Follow-up Plan

**Branch:** `feat/050-proofread-refactor`
**PR:** https://github.com/deznode/papia-studio/pull/123
**Status:** In Progress
**Created:** 2026-06-03

---

## Scope

Ship five deferred findings from the PR #123 multi-angle code review, on top of HEAD `4186517`. Two findings remain deferred (justified below).

| #   | Finding                                                                                               | Severity | Status                                                                                             |
| --- | ----------------------------------------------------------------------------------------------------- | -------- | -------------------------------------------------------------------------------------------------- |
| #3  | Editor remount (toggle sourceView/lineNumbers) silently kills proofread bridge/anchor/proposal wiring | **High** | SHIP                                                                                               |
| #4  | Per-hunk ✓ aria-label lies for multi-hunk proposals — routes to `acceptAllHunks`                      | **High** | SHIP                                                                                               |
| #6  | Desktop ✕ collapses panel, mobile ✕ drops queue, comment claims they match                            | Med      | SHIP                                                                                               |
| #8  | `HunkActionsWidget` wrapper sets `aria-hidden="true"` while containing real buttons                   | Med      | SHIP                                                                                               |
| #12 | `popoverAnchorPub.publish` has no rect-equality dedup — setState storm on scroll/typing               | Low      | SHIP                                                                                               |
| #5  | `fs-adapter.listWithPreview` hardcodes `mode: "monolingual"`                                          | Low      | **DEFER** — gated on `SIDECAR_VERSION` bump (tracked in `050_fs_adapter_sidecar_mode_followup.md`) |
| #13 | `looksGoodDismisser` ViewPlugin doesn't schedule timer on construction                                | Latent   | **DEFER** — not triggerable on any code path today                                                 |

---

## Invariants (must not break)

1. **W7 §10b** — bundle mode (monolingual vs bilingual) is chosen explicitly at creation; never silently defaulted. Don't reintroduce zero-arg `adapter.create()`.
2. **Prompt-cache invariance** (ADR-0021/0022) — `<dictionary_context>` and proofread prompt envelope must be byte-identical to the empty/no-dictionary baseline. No edits to `api/proofread/route.ts` or `proofread-prompt.ts`.
3. **`pendingIds` derivation unchanged** — a half-accepted proposal stays in `pendingIds` until `hunks.length === 0`. Toolbar badge (review fix #2) depends on this.
4. **`proposalField` holds at most one active proposal** — per-hunk accept shrinks the active proposal's `hunks`, never creates a second.
5. **`proposal.before` + `proposal.after` stay internally consistent** — `applying(hunks, before) === after` must hold after every `ACCEPT_HUNK` / `REJECT_HUNK`. Without this, popover [Accept all] silently corrupts the paragraph.
6. **`paragraphId` is immutable for the life of a proposal** — mutating `before` does NOT renumber the proposal.
7. **Stale-detector exemption is per-transaction via `Transaction.userEvent`, not per-paragraph** — any proofread-system dispatch must carry a `proofread.*` userEvent. Forgetting one path = false-positive `MARK_OUTDATED` on shifted downstream paragraphs.
8. **Reducer no-op returns same reference** — existing idempotency pattern.
9. **No hard wall-clock budgets in unit tests** — CI is 3–5× slower than dev. Use `process.env.CI` gating or `≥500ms` polling.
10. **Single-dispatch contract** on accept paths (review fix #10) — doc changes + `clearProposalEffect` batched into one `view.dispatch`.

---

## Pinned Design for #4 (true per-hunk accept)

From `/core:think` synthesis with `core:deep-think-partner`. Locked.

### State location

**Mutate `ProofreadProposal` in the reducer.** Add `ACCEPT_HUNK { id, hunkIndex }` and `REJECT_HUNK { id, hunkIndex }`. On accept:

1. No-op if proposal missing, hunkIndex out of range, or `id ∈ applied|ignored|outdated`.
2. Splice `hunks[hunkIndex]` out.
3. Recompute `proposal.before` to the post-accept paragraph slice (apply the accepted hunk's `del→ins`).
4. Shift every surviving hunk where `surv.beforeStart >= accepted.beforeEnd` by `delta = accepted.insText.length - (accepted.beforeEnd - accepted.beforeStart)`.
5. Recompute `proposal.after` by re-applying surviving hunks to the new `before`.
6. If `hunks.length === 0` post-splice → also flip paragraph to `applied` (same lifecycle as whole-paragraph accept).

`REJECT_HUNK`: same splice + shift, but **no** `before`/`after` mutation (no doc change). At `hunks.length === 0` → flip to `ignored`.

### Offset recomputation

Local shift by `delta` — **don't** use `changes.mapPos`. Single-paragraph single-click; no `assoc` direction risk.

### Self-edit vs user-edit (highest-risk item)

**`Transaction.userEvent` annotation** on every proofread-system dispatch:

- `acceptHunkAt` → `"proofread.accept.hunk"`
- `acceptAllHunks` → `"proofread.accept.all"`
- `acceptFocusedHunk` → `"proofread.accept.hunk"`
- `applyCandidateInEditor` (rail accept) → `"proofread.accept.card"`
- `rejectHunkAt` → `"proofread.reject.hunk"`

Central constants module: `packages/skrebe-web/src/lib/editor/proofread-events.ts`. Detector imports the constant; can't typo the string.

`stale-detector.ts` early-bail at the top of its update callback:

```
if (update.transactions.some(tx =>
    (tx.annotation(Transaction.userEvent) ?? "").startsWith("proofread.")))
  return;
```

### Rail UX

Same card, shrinking hunk count, no "(X of Y) accepted" label. Card's [Accept] button keeps working because `after` stays in sync.

### Re-run on partial-accept

Page handler dispatches `CLEAR_PARAGRAPH(oldId)` before issuing the new request when the live paragraph hash mismatches the existing proposal's `paragraphId`. Reducer primitive already exists at `useProofread.ts:233`.

### Accept-all after partial accept

Just works — `proposal.after` is kept in sync, popover [Accept all] applies it via existing single dispatch. If user typed between hunks, `applyCandidateInEditor`'s slice-equality fires `StaleProposalError` → `MARK_OUTDATED` (existing path).

### Focus + popover anchor

After accepting `hunks[k]`:

- If `k < hunks.length - 1`: `focusedHunkIndex = k` (now points to former `hunks[k+1]`).
- If `k === hunks.length - 1` and `k > 0`: `focusedHunkIndex = k - 1`.
- If `hunks.length === 0` post-splice: dispatch `clearProposalEffect`, overlay closes.

**Popover anchor fix at `proofread-overlay.ts:753`** — change hardcoded `getSpanCoords(view, paragraphId, 0)` to `Math.max(0, proposal.focusedHunkIndex)`.

---

## Wave Breakdown

### W1 — Quick wins (`#12` + `#8`)

Small, isolated, build confidence + ship a real a11y bug.

- **T-01** `#12` — `popoverAnchorPub.publish` rect-equality dedup. Compare new rect's `{top, left, width, height}` against last published; skip if equal. File: `packages/skrebe-web/src/lib/editor/proofread-overlay.ts` around line 730–745.
- **T-02** `#8` — Remove `aria-hidden="true"` from `HunkActionsWidget` wrapper (`proofread-overlay.ts:322-365`). Restore keyboard reachability. The buttons inside are real `<button>` elements; the wrapper aria-hidden was a copy-paste from a pure-decorative widget pattern.
- **T-03** Unit test: rect-equality dedup short-circuits no-op publishes. Update existing `HunkActionsWidget` test (if any) to assert wrapper does NOT carry `aria-hidden`.

**Quality gate W1**: `pnpm typecheck && pnpm lint && pnpm -C packages/skrebe-web test`.

### W2 — Mobile sheet unify (`#6`)

- **T-04** Change `ProposalSheet.onClose` callsite at `page.tsx:2395` from `() => proofread.rejectAll()` to `toggleProofreadPanel` (panel-collapse semantic, matching desktop).
- **T-05** Add an explicit "Reject all" button to `ProposalSheet`'s header. Wire to existing `onRejectAll` prop (already passed in at line 2402).
- **T-06** Rewrite the misleading comment at `page.tsx:2388-2391` to describe the new contract (close = collapse, reject = explicit button).
- **T-07** Update `ProposalSheet` test to assert (a) close button calls `onClose`, not `onRejectAll`; (b) new "Reject all" button calls `onRejectAll`.

**Quality gate W2**: targeted Vitest run on `ProposalSheet.test.tsx` + visual smoke on `localhost:3001` at 375px viewport.

### W3 — viewEpoch threading (`#3`)

The Editor unmount/remount on `sourceView`/`lineNumbers`/`monolingual` toggle (`Editor.tsx:227-244`) destroys the CM6 view. The page-level effects that wire `proofreadBridgeHandlersRef`, `popoverAnchorSub`, and `setActiveProposalsEffect` (`page.tsx:1864`, `:1882`, `:1910`) don't re-fire because none of their dep arrays observe the new view instance — the EditorHandle ref is mutable.

- **T-08** Expose a `viewEpoch: number` from `EditorHandle` — increments on every CM6 `EditorView` construction inside `Editor.tsx`. Surface via a getter on the handle and a React state slot so page can subscribe.
- **T-09** Thread `viewEpoch` into the three page-level effect dep arrays (`page.tsx:1864`, `:1882`, `:1910`). Effects now re-fire after every remount → bridge wiring is reattached, anchor sub re-subscribed, proposals re-published.
- **T-10** Regression test: drive a sourceView toggle on a monolingual bundle; assert proofread loop survives (proposal fetched, applied, overlay anchored).

**Quality gate W3**: full test suite + manual UI verification of finding #3 reproducer flow.

### W4 — True per-hunk accept (`#4`, the big one)

Order matters — userEvent contract test goes FIRST.

- **T-11** Create `packages/skrebe-web/src/lib/editor/proofread-events.ts` with `USER_EVENT_PROOFREAD_PREFIX = "proofread."` and named string constants:
  ```
  ACCEPT_HUNK = "proofread.accept.hunk"
  ACCEPT_ALL  = "proofread.accept.all"
  ACCEPT_CARD = "proofread.accept.card"
  REJECT_HUNK = "proofread.reject.hunk"
  ```
- **T-12** **Failing test first** — add `stale-detector.test.ts` case: drive a sequence of transactions with `userEvent: "proofread.accept.hunk"` on a multi-hunk record → assert `onStale` is **never** called; then drive a transaction without (user typing) → assert `onStale` IS called once.
- **T-13** Wire the userEvent early-bail into `stale-detector.ts` (top of update callback). Test passes.
- **T-14** Tag every existing proofread-system dispatch with the appropriate constant:
  - `acceptHunkAt`, `acceptFocusedHunk`, `acceptAllHunks` in `proofread-overlay.ts`
  - `rejectHunkAt` in `proofread-overlay.ts`
  - `applyCandidateInEditor` in `proofread-apply.ts`
- **T-15** Add `ACCEPT_HUNK` and `REJECT_HUNK` action types to `lib/proofread/types.ts`. Implement reducer cases in `useProofread.ts` per pinned design (splice + shift + recompute before/after for accept; splice + shift only for reject; terminal transition to `applied`/`ignored` when `hunks.length === 0`).
- **T-16** Reducer unit tests:
  - Accept hunk[1] of [0,1,2] → proposal has 2 hunks, before/after consistent, indexes shifted, focus advances to old hunk[2] now at index 1.
  - Accept last surviving hunk → paragraph flips to `applied`.
  - Double-fire `ACCEPT_HUNK(id, 0)` is idempotent (same reference returned on second call when index is now out of range).
  - Reject hunk does NOT mutate before/after.
- **T-17** Add CM6 `acceptHunkEffect(hunkIndex: number)` in `proofread-overlay.ts`. Update `proposalField.update` to handle it (mirror of reducer logic). Rewire `acceptHunkAt` and `acceptFocusedHunk` to dispatch the new effect (with userEvent annotation) instead of falling through to `acceptAllHunks`.
- **T-18** Fix popover anchor at `proofread-overlay.ts:753` — `getSpanCoords(view, proposal.paragraphId, Math.max(0, proposal.focusedHunkIndex))`.
- **T-19** Expose `proofread.acceptHunk(id, hunkIndex)` and `proofread.rejectHunk(id, hunkIndex)` driver functions from `useProofread`. Wire `bridge.onAcceptHunk` / `bridge.onRejectHunk` in the page to dispatch through them.
- **T-20** Page handler change: in the ✦ gutter rerun path (`onRunParagraph`), if there's an existing proposal under a different `paragraphId` for the same DOM paragraph, dispatch `CLEAR_PARAGRAPH(oldId)` before issuing the new request.
- **T-21** Page-level effect: after every accept (per-hunk or whole-paragraph), re-publish `setActiveProposalsEffect` with corrected `beforeLength` (active paragraph) + corrected `startOffset` (downstream paragraphs).

**Quality gate W4**: full test suite + targeted overlay test + manual UI verification (multi-hunk proposal, accept 1 of 3, accept 1 more of 2, accept-all the last).

### W5 — Quality gates + UI verify + push

- **T-22** Full quality gates: `pnpm typecheck && pnpm lint && pnpm test`.
- **T-23** Playwright smoke flows on `localhost:3001`:
  - F1: sourceView toggle on monolingual → proofread loop still works (regression for #3)
  - F2: multi-hunk proposal → accept 1 hunk → diff shrinks → accept all → card flips to applied (regression for #4)
  - F3: mobile (375px) ProposalSheet → tap ✕ → sheet closes but queue preserved → re-open via toolbar (regression for #6)
- **T-24** Push branch, request re-review on PR #123.

---

## Files Touched (estimate)

| File                                                                    | Findings    | Change scope                                                       |
| ----------------------------------------------------------------------- | ----------- | ------------------------------------------------------------------ |
| `packages/skrebe-web/src/lib/editor/proofread-overlay.ts`               | #4, #8, #12 | new effect, anchor fix, dedup, userEvent tags, aria-hidden removal |
| `packages/skrebe-web/src/lib/editor/proofread-events.ts`                | #4          | **new file**                                                       |
| `packages/skrebe-web/src/lib/editor/proofread-apply.ts`                 | #4          | userEvent tag on `applyCandidateInEditor` dispatch                 |
| `packages/skrebe-web/src/lib/proofread/types.ts`                        | #4          | new action types                                                   |
| `packages/skrebe-web/src/lib/proofread/stale-detector.ts`               | #4          | userEvent early-bail                                               |
| `packages/skrebe-web/src/hooks/useProofread.ts`                         | #4          | reducer cases, driver functions                                    |
| `packages/skrebe-web/src/components/Editor.tsx`                         | #3          | viewEpoch on EditorHandle                                          |
| `packages/skrebe-web/src/app/(app)/editor/[id]/page.tsx`                | #3, #6, #4  | effect deps, mobile sheet wiring, per-hunk bridge, rerun clear     |
| `packages/skrebe-web/src/components/proofread/mobile/ProposalSheet.tsx` | #6          | header "Reject all" button                                         |

**Test files (new or updated):**

- `proofread-overlay.test.ts` — rect dedup, aria-hidden, acceptHunkEffect splice, anchor index
- `stale-detector.test.ts` — userEvent contract (highest-risk regression guard)
- `useProofread.test.ts` — ACCEPT_HUNK/REJECT_HUNK reducer cases
- `Editor.test.tsx` — viewEpoch increments on remount
- `page.test.tsx` (or integration test) — sourceView toggle regression
- `ProposalSheet.test.tsx` — close vs reject-all separation

---

## Quality Gates (per wave)

Each wave:

1. `pnpm -C packages/skrebe-web typecheck`
2. `pnpm lint`
3. Targeted Vitest run on affected files
4. **W4 only:** full `pnpm test` (touches reducer + CM6 + stale-detector — broad blast radius)

**Before push (W5):**

1. Full `pnpm test`
2. Playwright smoke flows (F1, F2, F3)
3. `pnpm -C packages/skrebe-web eval:proofread` — confirm prompt-cache invariance (the route is untouched, but the eval baseline is the receipt)

---

## Risk Register

| Risk                                                                                                                         | Mitigation                                                                                          |
| ---------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| **userEvent contract drift** — one dispatch path forgets the tag → silent intermittent `MARK_OUTDATED` after per-hunk accept | T-12 failing test first; T-14 tags every existing dispatch; central constants module prevents typos |
| `proposal.before`/`after` desync after per-hunk accept                                                                       | Reducer recomputes BOTH atomically; assertion in T-16                                               |
| Editor remount loses bridge wiring (the very bug #3 fixes)                                                                   | `viewEpoch` threading + T-10 regression test                                                        |
| Mobile users lose proposal queue on accidental sheet close                                                                   | #6 unification preserves the queue; explicit "Reject all" button gives the destructive escape hatch |
| Local `next.config.ts` change (LAN IP) accidentally committed                                                                | Use targeted `git add` per file, never `git add -A`. Confirmed at start of session.                 |

---

## Out of Scope (explicit)

- **#5 sidecar schema bump** — tracked in `050_fs_adapter_sidecar_mode_followup.md`; needs SIDECAR_VERSION bump + migration.
- **#13 ViewPlugin construction timer** — not triggerable on any code path today.
- Re-running `pnpm install` or touching lockfiles.
- Editing the `api/proofread/route.ts` request envelope (Invariant 2).
- Bundle creation flow (Invariant 1).
- Local-dev `allowedDevOrigins` change in `next.config.ts` (already on disk, unrelated to PR #123).
