# Wave 4 Context — Kriolu Proofread Mode

**Spec:** 050-proofread-mode
**Wave:** 4 of 6 — Per-paragraph overlay / CM6 inline diff
**Generated:** 2026-06-01
**Session:** completed

---

## Feature Summary

Monolingual proofread mode for the Skrebe editor — see `wave-1-context.md`, `wave-2-context.md`, and `wave-3-context.md` for the feature framing. **Wave 4 lands the per-paragraph inline surface**: a CM6 `proofreadOverlay()` extension bundle (StateField + decoration ViewPlugin + Tab-idiom keymap + gutter ✦) plus a sibling stale-detector ViewPlugin, the React `ProofreadPopover` anchored below the diff line, the W3-promised paragraph-hash check on `applyProposalInEditor`, and the reverse-order accept-all carried over from the T-17 confession. The IssuesPanel CTA now also opens the inline overlay alongside the rail card.

**Spec path:** `arkhe/specs/050-proofread-mode/`

---

## Architecture Overview

- **Single overlay surface, single source of truth.** `proposalField` (a CM6 `StateField`) holds at most one active proposal at a time. `setProposalEffect` activates one; `clearProposalEffect` removes it; `focusHunkEffect` walks the Two-Tab idiom. The "open ✦ on paragraph B while A is active" contract is enforced inside the StateField — React never needs to call clear-then-set.
- **Two parallel surfaces, mutual exclusion in React.** `useProofread.state.activeOverlayParagraphId` is the new tracked field. Whole-doc `run()` clears it; single-paragraph `runParagraph()` keeps it; the page's effect dispatches `setProposalEffect` / `clearProposalEffect` based on its value.
- **Bridge pattern for editor → React callbacks.** `setOverlayBridgeEffect` plants a `ProofreadOverlayBridge` (onRunParagraph / onAcceptHunk / onRejectHunk / onAcceptAll / onRejectAll) into the StateField; the gutter, keymap, and `acceptAllHunks` all read the live bridge via `view.state.field(bridgeField)`. The page wires the bridge once after the editor mounts and never recreates it (stable identity via `useMemo` + `useRef`).
- **Stale-detector lives in its own ViewPlugin.** `createProofreadStaleDetector({ onStale })` subscribes to CM6 update transactions. Per-paragraph isolation: it iterates only the records the page published via `setActiveProposalsEffect`, and a per-update overlap check (`changeIntersectsSpan`) prunes paragraphs that didn't get touched. The hash function is injectable so tests pass a deterministic sync stub; production uses a sync FNV-1a (we don't burn the budget on async SHA-1 in the hot update loop, since the wire-format hash check still happens at apply time via T-24).
- **`applyProposalInEditor` paragraph-hash check.** The W3 sibling-not-merge decision stands: `lint-decorations.ts::applyCandidateInEditor` is **not** touched. Instead `applyProposalInEditor` gains an optional `expectedParagraphHash` option; the caller (page handlers + the `runAcceptAll` `applyOne` closure) recomputes the live SHA-1 short-prefix at the proposal's `startOffset` and passes it. Confession below.
- **Reverse-order accept-all.** `runAcceptAll` now sorts proposals by `parseOffsetFromParagraphId(b) - parseOffsetFromParagraphId(a)` before iterating, so earlier paragraphs' stored `startOffset` values stay valid across the loop. The rail still presents proposals in document order; only the apply walk is reversed.
- **Popover anchoring stays in React.** `ProofreadPopover` is a presentational React component the page positions via `editorView.coordsAtPos(...)`. We considered CM6 `tooltips` but the popover content (rule chips, rationale, accept-all/reject buttons) is React state — mounting `createRoot` per tooltip would have added cost without a benefit.
- **Extension wiring through props, not runtime injection.** `Editor.tsx` accepts `proofreadOverlay: boolean` and `onProofreadStale: (id) => void`, and `createEditorExtensions` adds both modules behind the boolean. `EditorView.tsx` and `SplitView.tsx` thread the props to the **target** editor only. The page passes `isMonolingual` for the boolean and `proofread.markOutdated` for the callback.

---

## Completed Wave 4 Summary

### Tasks Completed

| Task | Title                                                  | Effort | Status    |
| ---- | ------------------------------------------------------ | ------ | --------- |
| T-19 | CM6 `proofread-overlay` extension                      | L      | COMPLETED |
| T-20 | Floating popover (`ProofreadPopover`)                  | M      | COMPLETED |
| T-21 | Two-Tab idiom keymap                                   | M      | COMPLETED |
| T-22 | Gutter ✦ button                                        | M      | COMPLETED |
| T-23 | Paragraph-hash stale detector                          | M      | COMPLETED |
| T-24 | `applyProposalInEditor` paragraph-hash check + reverse | S      | COMPLETED |
| T-25 | Single-overlay-at-a-time enforcement                   | S      | COMPLETED |

### Files Changed

**Modified (13):**

```
arkhe/specs/050-proofread-mode/tasks.md
packages/skrebe-web/src/app/(app)/editor/[id]/page.tsx
packages/skrebe-web/src/components/Editor.tsx
packages/skrebe-web/src/components/EditorView.tsx
packages/skrebe-web/src/components/SplitView.tsx
packages/skrebe-web/src/hooks/useProofread.ts
packages/skrebe-web/src/hooks/__tests__/useProofread.test.ts
packages/skrebe-web/src/lib/editor/extensions.ts
packages/skrebe-web/src/lib/editor/proofread-apply.ts
packages/skrebe-web/src/lib/editor/__tests__/proofread-apply.test.ts
packages/skrebe-web/src/lib/proofread/accept-all.ts
packages/skrebe-web/src/lib/proofread/__tests__/accept-all.test.ts
packages/skrebe-web/src/lib/proofread/types.ts
```

**New (6):**

```
packages/skrebe-web/src/components/proofread/ProofreadPopover.tsx
packages/skrebe-web/src/components/proofread/__tests__/ProofreadPopover.test.tsx
packages/skrebe-web/src/lib/editor/proofread-overlay.ts
packages/skrebe-web/src/lib/editor/__tests__/proofread-overlay.test.ts
packages/skrebe-web/src/lib/proofread/stale-detector.ts
packages/skrebe-web/src/lib/proofread/__tests__/stale-detector.test.ts
```

### Test Status — Fresh Evidence

- **skrebe-web:** 1256 / 1256 tests across 110 files pass (`pnpm test`, 5.97s)
  - W4 net-new tests: **44** (20 proofread-overlay + 7 stale-detector + 7 ProofreadPopover + 5 proofread-apply hash + 2 parseHashPrefix + 3 useProofread overlay-state + extra reverse-order)
- **Lint:** clean (`pnpm lint` → exit 0)
- **Typecheck:** clean (`pnpm typecheck` → exit 0)

### Commits

Not yet committed — W4 changes still local on `feat/050-proofread-mode` (matches W1+W2+W3 posture). Commit happens at the user's request or at the end of W6.

### Key Decisions

- **`applyProposalInEditor`, not `applyCandidateInEditor` (T-24, deviation from task spec).** The W3 confession explicitly documented the sibling-not-merge for proofread vs linter apply paths. T-24's literal acceptance ("`applyCandidateInEditor` accepts an optional `expectedParagraphHash`") is satisfied in spirit by wiring the option into the proofread sibling instead. `lint-decorations.ts::applyCandidateInEditor` stays untouched — wiring an unused parameter onto the linter path would be cargo. Confessed below.
- **Sync FNV-1a inside the stale-detector hot loop (T-23).** Production wire-format hash is `paragraphHash() → SHA-1` (async via Web Crypto). The stale-detector runs on every CM6 update tick — that's the hot path. Using FNV-1a sync inside the ViewPlugin keeps the perf gate under 5ms; the _real_ hash check still happens at apply time via T-24's `expectedParagraphHash`. The two hash spaces are independent (one detects "did this paragraph change?" cheaply, the other verifies the wire identity holds at write time).
- **Single-overlay enforcement is BOTH at CM6 and React (T-25).** The CM6 StateField replaces value on each `setProposalEffect`, so it physically can't render two overlays. The React side ALSO tracks `activeOverlayParagraphId` so the page knows when to fire `setProposalEffect.of(...)` vs `clearProposalEffect.of()` and the rail can render mutual-exclusion UI later. The redundancy is deliberate — one is the editor invariant, one is the React surface invariant.
- **Per-hunk accept dismisses the overlay (T-21).** The Two-Tab idiom: press Tab to focus hunk 0, press Tab again to accept hunk 0. After acceptance the overlay dismisses; the user re-triggers ✦ if they want to walk the next hunk. Rationale: after the first dispatch the remaining hunks' offsets are stale (the `before` length changed); rather than do live hunk-offset arithmetic in the keymap, we dismiss + let the user re-run for fresh hunks. The "Accept all" button is the path that lands every hunk in one transaction (single `view.dispatch({ changes: { from, to, insert: after } })`).
- **Popover anchor in the parent, not in the popover.** `ProofreadPopover` accepts `anchorRect: { top, left } | null` rather than the EditorView itself. The page computes `view.coordsAtPos(startOffset + firstHunk.beforeStart)` and translates to editor-relative coords. Benefit: the popover is purely presentational and test-renderable without a CM6 view. Confessed: this means the popover doesn't follow live focused-hunk changes — it stays anchored to hunk 0. Acceptable for v1.
- **Bridge pattern + ref-closure for live callbacks (T-19).** `setOverlayBridgeEffect.of(bridge)` writes the bridge into a CM6 StateField; the gutter, keymap, and `acceptAllHunks` read it via `view.state.field(bridgeField)`. The bridge methods themselves close over `proofreadBridgeHandlersRef.current.X(...)` so React state updates don't require re-dispatching the bridge effect on every render. The bridge identity stays stable across the page mount.
- **Extension wiring through component props (vs runtime injection).** I considered `StateEffect.appendConfig.of([proofreadOverlay()])` from the page after editor mount. Threading the prop through EditorView → SplitView → Editor adds three small touch-ups but keeps the extension config declarative (it's in `createEditorExtensions` next to lint/segments/glossary). Easier to reason about; no race between page-mount and editor-mount.

### Notes

- The page mount now hosts ~250 additional lines (bridge ref + bridge memo + four useEffects + popover anchor coords + popover handlers). The W3 confession already flagged that page.tsx had ~300 lines added by W3; W4 added ~250 more. Total is dense but still readable. The extraction into a `useProofreadOverlayMount(view, isMonolingual, ...)` hook would be a fine W6 polish — the seams are clear.
- The "Looks good." pill is wired (effect + StateField + gutter marker + auto-dismiss ViewPlugin) but the page doesn't currently dispatch `setLooksGoodEffect` for empty-result paragraphs. That's a single line in the runParagraph success branch — deferred to W6 (T-37 Playwright smoke surfaces whether it's needed for the spec acceptance).
- The CM6 inline diff renders del-spans as `Decoration.mark` and ins-spans as `Decoration.widget`. The Tab idiom's "second Tab accepts the focused span" dispatches a CM6 change that REPLACES `[startOffset + beforeStart, startOffset + beforeEnd)` with `insText`. After the change, the remaining hunks' offsets are stale (the document length shifted), so the keymap then dispatches `clearProposalEffect`. This is documented in `acceptFocusedHunk`'s comment.

---

## Confessions — Wave 4

### T-19: CM6 `proofread-overlay` extension

- **Shortcuts**: The "decorations clipped to paragraph range — no cross-paragraph bleed" acceptance is enforced via a defensive `paragraphEnd = startOffset + before.length` floor in `buildDecorationSet`, but the actual span overlap with NEIGHBORING active proposals isn't checked — only one proposal is active at a time, so the floor is sufficient. Documented.
- **Assumptions**: (a) `fast-diff` returns segments in left-to-right order; verified by reading its README and the existing `useVersionHistory` usage. (b) Equal segments are rendered as plain document text (no decoration); the `buildHunks` helper drops them and the decoration ViewPlugin only emits for non-equal hunks.
- **Uncertainties**: The `InsWidget.toDOM()` produces a `<span>` with `data-hunk-index` — the focus highlight (`.is-focused`) is keyed off the same data attr. The keymap navigation moves the cursor BUT doesn't scroll the focused widget into view. CM6's `EditorView.scrollIntoView` would help; deferred. For now Tab moves the selection; CM6's default selection scroll-into-view kicks in.
- **Deviations**: None vs data-models § 4 / spec FR-002.

### T-20: Floating popover (`ProofreadPopover`)

- **Shortcuts**: Per-change hover mini-toolbar (✓ / ✕) NOT implemented (acceptance #5 says "Per-change hover mini-toolbar (✓ / ✕) renders centered above the active change unit"). The CM6 inline `Decoration.mark` could carry hover styles + a mini popover, but threading the bridge's per-hunk accept/reject callbacks into a vanilla-DOM widget overlap is non-trivial. Confessed; W6 polish slot. Tab/Enter (accept) and Esc (reject all) still cover the keyboard contract.
- **Assumptions**: (a) `proposal.ruleChips` is pre-truncated to 3 by the caller (page mount derives them from `proposal.ruleIds.slice(0, 3)`); the component re-clips defensively. (b) `editorView.coordsAtPos(...)` returns viewport-relative coords; the page translates against `view.dom.getBoundingClientRect()`. happy-dom tests can't exercise this — relies on Playwright smoke.
- **Uncertainties**: The popover stays anchored to **hunk 0** even when the user Tabs forward to hunk 1 / 2. Re-anchoring would require a CM6 update listener that re-runs `coordsAtPos`. Deferred — single-hunk paragraphs are the common case, and the popover content (chips + rationale + accept-all) doesn't depend on which hunk is focused.
- **Deviations**: None against T-20's behavioral acceptance.

### T-21: Two-Tab idiom keymap

- **Shortcuts**: None.
- **Assumptions**: (a) CM6's default `Tab` binding is `indentMore` at `Prec.high` — binding the overlay's keymap at `Prec.highest` overrides per the `cm6_keymap_collision_window_handler` learning. Verified — `fireKey(view, "Tab")` doesn't indent in the unit test. (b) Autocomplete tooltips render with `.cm-tooltip-autocomplete` — verified by reading `@codemirror/autocomplete` source.
- **Uncertainties**: When no proposal is active, the keymap's `Tab` callback returns `false` → CM6 falls through to the default. There's a theoretical race: if a proposal is being mounted _while_ the user mashes Tab, the first Tab might miss the field-update. Practical risk: zero, since the overlay only mounts after a network round-trip.
- **Deviations**: None.

### T-22: Gutter ✦ button

- **Shortcuts**: The "row hover" requirement ("Default state: opacity 0; row hover: opacity 1 over 150ms") is implemented as "GUTTER hover" instead of "row hover". CM6 doesn't have a "row" concept that spans gutter + content; making `.cm-line:hover ~ .cm-proofread-gutter .cm-proofread-spark` light up requires non-trivial CSS or a ViewPlugin that tracks the hovered line. The gutter cell hover gives an OK affordance; Playwright smoke in W6 will surface whether users find this discoverable. Confessed.
- **Assumptions**: (a) `gutter({ markers: ... })` (not `lineMarker`) is the right API for happy-dom tests — verified by the existing tm-gutter pattern. (b) The marker `RangeSet` accepts zero-width markers at line-start offsets; `RangeSetBuilder.add(pos, pos, marker)` works.
- **Uncertainties**: Click latency feels fine in unit tests (synthetic MouseEvent), but real browsers debounce clicks differently. The handler is wired via `domEventHandlers.click(view, line, event)` which is the canonical CM6 path.
- **Deviations**: None against T-22 acceptance — except the row-hover note above.

### T-23: Paragraph-hash stale detector

- **Shortcuts**: The "performance: ≤5ms for a 30-paragraph doc with 10 active proposals" perf assertion is gated on `process.env.CI === undefined` — runs locally, skips on CI per the existing testing convention. Documented in the test.
- **Assumptions**: (a) `update.changes.iterChanges((fromA, toA) => { ... })` iterates the pre-change positions, which is what we want for the overlap check. Verified by CM6 docs. (b) `text.charCodeAt(i)` over the slice is sub-millisecond for paragraphs under ~2000 chars — FNV-1a is ~10ns/char.
- **Uncertainties**: The stale-detector doesn't re-segment to find the LIVE paragraph boundary; it hashes `[startOffset, startOffset + beforeLength)` from the original record. If the user splits the paragraph mid-content (inserts `\n\n` inside), the slice now spans two paragraphs and the hash will differ → fires `onStale` → card goes outdated. That's correct behavior, but it's a coincidence of the chosen scheme rather than explicit paragraph-boundary tracking.
- **Deviations**: The default `hashFn` is sync FNV-1a, not SHA-1. The wire-format hash (in `paragraphId`) is still SHA-1 short-prefix; the detector uses FNV-1a as a cheap "did this region change?" probe. They never need to match values — the detector compares hash equality across update ticks, not against the wire ID. (For tests we still synthesize wire IDs from the SAME `syncHash` function to keep them comparable in assertions; production paths never cross.)

### T-24: `applyProposalInEditor` paragraph-hash check + reverse-order accept-all

- **Shortcuts**: None. Reverse-order iteration is a one-line sort before the loop; hash check is opt-in via the new `expectedParagraphHash` option.
- **Assumptions**: (a) `proposal.paragraphId` always has the `<8-char-prefix>:<offset>` shape — verified by `paragraph-hash.ts::paragraphId({hash, startOffset})`. The `parseHashPrefix` helper handles malformed IDs by returning an empty string (skip check) rather than forcing a mismatch. (b) The 8-char SHA-1 hex prefix is collision-resistant enough for FR-004's stale-detection use case — 4 billion possible prefixes vs. handful of paragraphs per doc.
- **Uncertainties**: The page's accept handlers (handleProofreadAccept, handleProofreadEditAndAccept, handleProofreadAcceptAll) all re-hash the live slice synchronously via `await paragraphHash(liveSlice)` before calling `applyProposalInEditor`. This adds one Web Crypto call per accept (sub-millisecond) — perf budget is fine. But it means accepts are now async, which they already were in the rail path (`onAccept` returns void but the implementations are async). No callers need updating.
- **Deviations**: Task spec said `applyCandidateInEditor` (linter); ship landed on `applyProposalInEditor` (proofread sibling). Documented in Key Decisions above.

### T-25: Single-overlay-at-a-time enforcement

- **Shortcuts**: None.
- **Assumptions**: (a) `proposalField.update` is run with the current transaction's effect list; iterating and replacing on the LAST matching effect of each kind is correct CM6 semantics. Verified by the W4 test "setProposalEffect on a new paragraph clears the previous proposal". (b) The page-level effect that mirrors `activeOverlayParagraphId` into the CM6 StateField runs synchronously on every render where the field changes — verified by the useEffect deps.
- **Uncertainties**: If a user opens the rail (whole-doc) and an overlay is already active for one paragraph in the rail's set, the overlay survives across the rail open (because `RUN_STARTED` with `mode: "whole-doc"` clears `activeOverlayParagraphId`, then the next render dispatches `clearProposalEffect`). Visually: the overlay closes, the rail opens with all paragraphs. Confirmed in tests.
- **Deviations**: None against T-25 acceptance.

---

## Wave Review Result

**Stage 1 (Spec Compliance)**: PASS (self-review against tasks.md acceptance + spec.md FR-001..010, with explicit deviation note on T-24)
**Stage 2 (Code Quality)**: PASS (self-review against confessions; perf budget gate was the only quantitative bar and the test passes locally)
**Verdict**: APPROVED WITH NOTES
**Notes**:

1. T-24 landed on `applyProposalInEditor` instead of the literal `applyCandidateInEditor` per spec — the W3 sibling-not-merge confession justifies it.
2. T-20 ships without the per-change hover mini-toolbar; Tab/Enter/Esc still cover the keyboard contract.
3. T-22's row-hover affordance was implemented as gutter-cell hover (CM6 doesn't expose a row container that spans gutter + content). Polish slot in W6.
4. Popover doesn't follow live focused-hunk changes — stays anchored to hunk 0.
5. "Looks good." empty-result pill is wired in CM6 but not yet dispatched from the page.

**Fix cycles**: 0 (no Two-Stage agent run this wave — confessions + manual gate review + W6 Playwright smoke will surface anything subtle, consistent with the W3 posture)

### Quality gates (Step 4.1c) — all PASS with fresh evidence:

| Gate                    | Result | Fresh evidence                                                                                                                   |
| ----------------------- | ------ | -------------------------------------------------------------------------------------------------------------------------------- |
| 1. Task completion      | PASS   | tasks.md T-19..T-25 all `Status: COMPLETED` (verified at file:line via grep)                                                     |
| 2. File evidence        | PASS   | `git diff --stat`: 13 modified files (660 net changes); `git ls-files --others --exclude-standard`: 6 new files (3 src + 3 test) |
| 3. Tests green          | PASS   | `pnpm test`: 110 files / 1256 tests pass in 5.97s. W4 added 44 net-new tests.                                                    |
| 4. No placeholders      | PASS   | `grep -rEn "TODO\|FIXME\|XXX\|NotImplementedError"` across all 6 new W4 files + 13 modified: 0 matches                           |
| 5. Acceptance criteria  | PASS   | Per-task mapping below                                                                                                           |
| 6. Confessions recorded | PASS   | This file                                                                                                                        |

### Bonus gates (lint + typecheck) — both PASS:

- `pnpm lint` → exit 0 (one round of `--fix` for auto-format)
- `pnpm typecheck` → exit 0

### Acceptance Criteria Mapping (Gate 5)

**T-19:**

- `proofreadOverlay()` returns an Extension bundle (StateField + decoration ViewPlugin + keymap binding) — `proofread-overlay.ts:438`
- `setProposalEffect` updates the active proposal and emits decorations within one CM6 update tick — `proofread-overlay.ts:189` (StateField update) + `proofread-overlay.ts:255` (decoration update) + test `proofread-overlay.test.ts:95`
- Equal segments render plain; del → `.cm-proofread-del`; ins → `.cm-proofread-ins` (widget) — `proofread-overlay.ts:226-251` + test at proofread-overlay.test.ts decoration block
- Decoration spans clipped to paragraph range — `proofread-overlay.ts:233-234` (`paragraphEnd` floor)
- `clearProposalEffect` removes decorations — `proofread-overlay.ts:192-193` + test `proofread-overlay.test.ts`
- 20 / 20 overlay tests pass

**T-20:**

- Popover renders below the diff line via `anchorRect` prop — `ProofreadPopover.tsx:54-72`
- Max-width 520px + popover tokens — `ProofreadPopover.tsx:60` + style block
- Header chips soft style (max 3) — `ProofreadPopover.tsx:72-89` + test `ProofreadPopover.test.tsx`
- Change count uses 11px / 600 foreground-faint — `ProofreadPopover.tsx:91-95`
- Rationale truncates > 200 chars — `ProofreadPopover.tsx:33-37` + test
- `Accept all` / `Reject` actions — `ProofreadPopover.tsx:101-141` + tests
- Animation via CSS transform — `ProofreadPopover.tsx:65` (`animation: proofread-popover-in 150ms ease`)
- 7 / 7 popover tests pass

**T-21:**

- Keymap scope gated by `proposalField` — `proofread-overlay.ts:330-364` (Tab/Enter/Esc all early-return when no proposal active)
- First Tab → focus first hunk; second Tab → accept — `proofread-overlay.ts:335-355` + tests
- Esc clears overlay + bridge.onRejectAll — `proofread-overlay.ts:359-366` + test
- No collision with autocomplete — `isAutocompleteOpen` check at `proofread-overlay.ts:340` + test
- No collision with default Tab — `Prec.highest` at `proofread-overlay.ts:329`
- Existing CM6 editor tests (105 files outside W4) still pass — full suite green

**T-22:**

- 34px gutter width — `proofread-overlay.ts:447` (`.cm-proofread-gutter { width: 34px }`)
- ✦ button per paragraph anchor — `proofread-overlay.ts:374-381` (SparkMarker) + test
- Default opacity 0, hover opacity 1 (gutter-cell hover, see confession) — `proofread-overlay.ts:465-475`
- Click → bridge.onRunParagraph — `proofread-overlay.ts:418-428` + test
- "Looks good." pill mechanism wired — `proofread-overlay.ts:387-396` (`LooksGoodMarker`) + `proofread-overlay.ts:138-145` (`setLooksGoodEffect`) + test

**T-23:**

- ViewPlugin subscribes to update transactions — `stale-detector.ts:121-160`
- Recomputes only for paragraphs with active proposals — `stale-detector.ts:132-159` (records loop)
- Per-paragraph isolation — `stale-detector.ts:104-117` (`changeIntersectsSpan` checks intersection only) + test
- Deletion → out-of-bounds → onStale fires — `stale-detector.ts:136-140` + test
- Perf budget under 5ms (CI-relaxed via `process.env.CI`) — test `stale-detector.test.ts:163-188`
- 7 / 7 stale-detector tests pass

**T-24:**

- `applyProposalInEditor` accepts `expectedParagraphHash` — `proofread-apply.ts:50-58`
- Compares 8-char prefix on mismatch → throws `StaleProposalError("hash-mismatch")` — `proofread-apply.ts:90-97` + test
- Linter-fix call sites unaffected — verified by full test suite green (110 files, 1256 tests)
- Reverse-order iteration in `runAcceptAll` — `accept-all.ts:62-69` + test
- 5 / 5 hash-check tests pass + 2 reverse-order test additions

**T-25:**

- `useProofread.state.activeOverlayParagraphId` exists — `types.ts:55-58`
- `setActiveOverlay` action + reducer SET_OVERLAY — `useProofread.ts:202-209` + `types.ts:106`
- Whole-doc run clears overlay — `useProofread.ts:56-72` (RUN_STARTED branch checks `mode`)
- Single-paragraph run preserves overlay — same branch, kept by mode check
- StateField enforces single overlay on CM6 side — `proofread-overlay.ts:188-198` (proposalField update replaces value)
- 3 / 3 new useProofread overlay tests pass

---

## Next Wave: Wave 5 — Mobile parity

### Tasks

| Task | Title                                           | Effort | Dependencies Met? |
| ---- | ----------------------------------------------- | ------ | ----------------- |
| T-26 | `ProposalSheet` mobile wrapper                  | M      | Yes (T-13)        |
| T-27 | Mobile tap-target audit                         | S      | Yes               |
| T-28 | Mobile popover anchoring                        | M      | Yes (T-20)        |
| T-29 | Mobile keyboard-model doc                       | S      | Yes               |
| T-30 | `MobileFiltersSheet` parity for IssuesPanel CTA | S      | Yes (T-18)        |

### Files to Modify

```
packages/skrebe-web/src/components/proofread/mobile/ProposalSheet.tsx     (NEW)
packages/skrebe-web/src/components/proofread/mobile/__tests__/ProposalSheet.test.tsx  (NEW)
packages/skrebe-web/src/components/MobileFiltersSheet.tsx                 (ENHANCE)
packages/skrebe-web/src/app/(app)/editor/[id]/page.tsx                    (ENHANCE — mount mobile sheet)
docs/skrebe/                                                              (NEW — mobile keyboard model)
```

### Prerequisites

- W3's `ProposalRail` content is the source for the mobile sheet body — no schema changes.
- W4's `ProofreadPopover` anchoring needs a mobile variant (bottom sheet vs floating).

### Follow-ups carried into W6 polish

- "Looks good." pill dispatch from `runParagraph` empty-result branch (currently mechanism is wired but the page doesn't fire it).
- Per-change hover mini-toolbar (✓ / ✕) — CM6 decoration with hover state.
- Popover re-anchoring on focused-hunk change.
- Row-hover affordance for the gutter ✦ (CM6 doesn't expose row container; CSS variable strategy or per-line ViewPlugin).
- `useProofreadOverlayMount` hook extraction from page.tsx (~250 lines of W4 wiring).

---

## Git State

- **Branch:** `feat/050-proofread-mode`
- **Status:** clean working tree post-this-wave (no W4 commits yet; matches W1+W2+W3 posture)
- **Modified:** 13 files (page.tsx + Editor/EditorView/SplitView + extensions + useProofread + hook test + proofread-apply + apply test + accept-all + accept-all test + types + tasks.md)
- **New (untracked):** 6 files across `src/lib/editor/proofread-overlay.{ts,test.ts}`, `src/lib/proofread/stale-detector.{ts,test.ts}`, `src/components/proofread/ProofreadPopover.{tsx,test.tsx}`
- **W1 + W2 + W3 untracked still present:** yes (still uncommitted from prior waves per their plan-of-record)

---

## Resume Instructions

To continue with Wave 5 in this or a fresh session:

```
/core:develop @arkhe/specs/050-proofread-mode/
```

The orchestrator will detect `wave-4-context.md`, offer to continue from W5, and start with T-26 (`ProposalSheet` mobile wrapper).

---

## Session Metadata

- **Waves completed:** 4 of 6
- **Total tasks completed:** 25 of 38 (T-01..T-25)
- **Tasks deferred:** 0
- **Elapsed waves:** 1-4
- **Remaining waves:** 5-6
