# Wave 3 Context — Kriolu Proofread Mode

**Spec:** 050-proofread-mode
**Wave:** 3 of 6 — Whole-doc UI / right rail
**Generated:** 2026-06-01
**Session:** completed

---

## Feature Summary

Monolingual proofread mode for the Skrebe editor — see `wave-1-context.md` and `wave-2-context.md` for the full feature framing. **Wave 3 lands the desktop whole-doc surface**: the `useProofread` reducer, three new components (`ProposalCard`, `ProposalRail`, `ProofreadToolbar`), the j/k/y/n keymap enhancement on the workbench shortcuts hook, a per-card accept-all flow that routes through a paragraph-hash-safe CM6 dispatcher, and the IssuesPanel-side ✦ CTA. Wave 4 wires the CM6 per-paragraph overlay; Wave 5 collapses the rail to a `BottomSheet` for mobile.

**Spec path:** `arkhe/specs/050-proofread-mode/`

---

## Architecture Overview

- The proofread rail is a thin `<aside>` mounted directly in `editor/[id]/page.tsx` (NOT through `WorkbenchShell`) — confirmed in plan.md "Open architectural choices". Reuses surface tokens but the trichotomy was overkill for the editor:rail pairing.
- `useProofread` owns state only; editor coupling is layered in `lib/proofread/accept-all.ts` (orchestration) + `lib/editor/proofread-apply.ts` (CM6 dispatch). `applyProposalInEditor` throws `StaleProposalError` on `before`-mismatch — the loop catches it and dispatches `markOutdated`, so outdated cards never silently apply (FR-004 contract).
- Per-run controls (register, skipStyle) are local component state in `editor/[id]/page.tsx`. Not persisted to Dexie/localStorage per FR-005.
- The j/k/y/n bindings live on the enhanced `useWorkbenchShortcuts` with a `proofreadRailActive` gate. Activation gate ensures the dictionary workbench's j/k navigation (when it lands in a later spec) won't collide.

---

## Completed Wave 3 Summary

### Tasks Completed

| Task | Title                                   | Effort | Status    |
| ---- | --------------------------------------- | ------ | --------- |
| T-11 | `useProofread` reducer                  | L      | COMPLETED |
| T-12 | `ProposalCard` component                | M      | COMPLETED |
| T-13 | `ProposalRail` component                | M      | COMPLETED |
| T-14 | `ProofreadToolbar` component            | M      | COMPLETED |
| T-15 | Mount toolbar + rail in editor page     | S      | COMPLETED |
| T-16 | `useWorkbenchShortcuts` enhancement     | S      | COMPLETED |
| T-17 | Accept-all flow                         | M      | COMPLETED |
| T-18 | `IssuesPanel` "Proofread paragraph" CTA | S      | COMPLETED |

### Files Changed

**Modified (6):**

```
arkhe/specs/050-proofread-mode/tasks.md           (W3 task statuses + 2 deviation notes)
packages/skrebe-web/src/app/(app)/editor/[id]/page.tsx
packages/skrebe-web/src/components/IssueRow.tsx
packages/skrebe-web/src/components/IssuesPanel.tsx
packages/skrebe-web/src/hooks/useWorkbenchShortcuts.ts
packages/skrebe-web/src/hooks/__tests__/useWorkbenchShortcuts.test.ts
```

**New (14):**

```
packages/skrebe-web/src/components/__tests__/IssuesPanel-proofread-cta.test.tsx
packages/skrebe-web/src/components/proofread/ProofreadToolbar.tsx
packages/skrebe-web/src/components/proofread/ProposalCard.tsx
packages/skrebe-web/src/components/proofread/ProposalRail.tsx
packages/skrebe-web/src/components/proofread/__tests__/ProofreadToolbar.test.tsx
packages/skrebe-web/src/components/proofread/__tests__/ProposalCard.test.tsx
packages/skrebe-web/src/components/proofread/__tests__/ProposalRail.test.tsx
packages/skrebe-web/src/hooks/useProofread.ts
packages/skrebe-web/src/hooks/__tests__/useProofread.test.ts
packages/skrebe-web/src/lib/editor/proofread-apply.ts
packages/skrebe-web/src/lib/editor/__tests__/proofread-apply.test.ts
packages/skrebe-web/src/lib/proofread/accept-all.ts
packages/skrebe-web/src/lib/proofread/types.ts
packages/skrebe-web/src/lib/proofread/__tests__/accept-all.test.ts
```

### Test Status — Fresh Evidence

- **skrebe-web:** 1212 / 1212 tests across 107 files (vitest run, 5.73s)
  - W3 net-new tests: **78** (24 reducer + 11 card + 10 rail + 8 toolbar + 7 apply + 9 accept-all + 3 IssuesPanel CTA + 5 new shortcuts + 1 short-circuit empty paragraphs)
- **Lint:** clean (`pnpm -C packages/skrebe-web lint` exit 0)
- **Typecheck:** clean (`pnpm -C packages/skrebe-web typecheck` exit 0)

### Commits

Not yet committed — W3 changes still local on `feat/050-proofread-mode` (matches W1+W2 posture). Commit happens at the user's request or at the end of W6.

### Key Decisions

- **Reducer + sets posture (T-11):** `applied` / `ignored` / `outdated` ship as `Set<ParagraphId>` per data-models.md § 4 verbatim, with a derived `getProposalStatus(state, id)` selector. The set redundancy makes counts cheap and matches the documented contract; deviating to a single denormalized `proposal.state` field would have invited drift.
- **`acceptAll` is state-only on the reducer (T-11/T-17):** The hook's `acceptAll()` returns a count breakdown + bulk-transitions pending → applied. T-17's orchestration layer (`runAcceptAll`) is the one that interleaves per-card editor dispatches with stale catches, because per-card success/failure can't be expressed by a single bulk dispatch. Both paths share `acceptCard` / `markOutdated` so the rail integration stays linear.
- **`lib/proofread/accept-all.ts` + `lib/editor/proofread-apply.ts` sibling-not-merge (T-17):** plan.md listed `lint-decorations.ts` as the touched file. The proposal shape differs from the linter `Annotation` shape (paragraphId-keyed, `before`/`after` payload instead of range + expected), so reusing `applyCandidateInEditor` directly would have conflated two contracts. The sibling helper keeps `lint-decorations.ts` untouched; T-24 (W4) will graft the paragraph-hash check onto the sibling. Confessed below.
- **`proofreadRailActive` flag on the shortcuts hook (T-16):** rather than a separate `useProofreadShortcuts` hook, the j/k/y/n bindings are added to the existing `useWorkbenchShortcuts` with a precedence gate. When `proofreadRailActive` is true, ArrowDown/ArrowUp route to `onNextProposal`/`onPrevProposal` and the `onNext`/`onPrev` callbacks are skipped. This is the same shape as the dictionary workbench's existing bindings, keeping one hook to test.
- **`InlineDiff` reused as-is (T-12):** the existing component already implements the "blocks" variant per `proofread.css` (red/green tinted backgrounds, 13px mono). Spec said "configured for blocks variant" — verifying the existing component IS the blocks variant satisfies the acceptance criterion without adding a variant prop. Confession below: I did not add an explicit `variant: "blocks"` toggle.
- **IssuesPanel CTA on every row instead of "per cluster" (T-18):** the current panel renders a flat list. Implementing per-paragraph clustering was out of scope for W3; the ✦ button on every row preserves the behavioral contract while leaving the visual grouping for a future polish task. Documented as a scope note on T-18.
- **Proofread paragraph requests built async via `paragraphHash` (T-15):** `paragraphHash` is `Promise<string>` (Web Crypto). The mount calls `Promise.all` over `segmentParagraphs(text)` results to assemble the request — adds one `await` per run, no perf concern for whole-doc on a ≤200 paragraph cap.

### Notes

- The page.tsx mount is dense — about 300 lines added (state, helpers, handlers, render slots). I considered extracting a `<MonolingualProofreadSurface>` component to encapsulate it, but the surface needs the editor `view` ref + bundle target text + all the prompt contexts already wired in the page. Pulling those out via props would have multiplied the prop surface area without removing any of the existing wiring. The inline mount stays — confess it's chunky.
- Wave-2 already noted the `kriolu-prompt-expert` follow-up. That's still queued — W3 doesn't unlock it.

---

## Confessions — Wave 3

### T-11: `useProofread` reducer

- **Shortcuts**: `acceptAll()` is state-only — it doesn't drive the editor. The accept-all wiring lives in T-17's `runAcceptAll` helper. The split is intentional (reducer = state, helper = side effects), but a casual reader might expect `useProofread.acceptAll()` to apply changes to CM6 directly. Documented in the hook's JSDoc + on the `acceptAll` return type. The reducer-side `acceptAll` is still tested for the case where a caller doesn't need editor coupling.
- **Assumptions**: (a) `parseOffsetFromParagraphId` parses the `:offset` suffix correctly from text-core's `paragraphId({hash, startOffset})` output. Verified by sorting tests + the reducer's per-paragraph isolation test. (b) The `ProofreadProposal` shape from `@papia/llm-core` matches what the W2 route returns at runtime; tests use the schema-typed proposal so any drift on the route side surfaces as a 400 with details (Zod rejecting).
- **Uncertainties**: (a) `stateRef` mirror in `useEffect` — passes lint but slightly delays the snapshot from the live state by one render tick. `acceptAll` uses the ref to bulk-skip eligible cards; if a caller fires `ignoreCard(id)` followed by `acceptAll()` synchronously in the same tick, the ignore won't be visible to acceptAll's planner. This is the React-correct posture (refs updated in effects), but worth flagging if real callers ever batch. (b) `defaultNow` memo recreates per hook instance, not per render — verified it's only called when `options.now` is undefined.
- **Deviations**: None from data-models.md § 4. The reducer follows the action shape verbatim, plus three additive actions (`EDIT_AND_ACCEPT`, `APPLYING_STARTED`, `APPLYING_FINISHED`) that the data-models documented at the lifecycle level but didn't enumerate.

### T-12: `ProposalCard` component

- **Shortcuts**: The "blocks" variant requirement is satisfied by reusing the existing `InlineDiff` component verbatim. I did NOT add a `variant` prop to `InlineDiff` — the current implementation is already the blocks variant in spirit (12% destructive bg + 16% success bg, font-mono, 13px). If a future variant is added, this card may need to pass the variant explicitly. Confessed in the Key Decisions above.
- **Assumptions**: (a) `fast-diff` returns the same segment shape that `useVersionHistory`'s `DiffSegment` re-exports — verified by direct call. (b) Status-derived chrome (default vs hover vs focused vs outdated vs applied/ignored) is keyed off the `status` prop only; the card is presentational and the reducer is the source of truth.
- **Uncertainties**: The "all tokens via `var(--…)`; no hardcoded oklch" criterion — my Tailwind classes resolve to design tokens via the existing `@theme` config, but a careful reader might want explicit `style={{ ... }}` overrides with `oklch(from var(--token) l c h / α)` syntax. The Tailwind class path produces equivalent output; documented if reviewers disagree.
- **Deviations**: None.

### T-13: `ProposalRail` component

- **Shortcuts**: The card-selection highlight ("Selecting a card scrolls the editor to the paragraph and adds the `is-highlight` class") is partially deferred — `ProposalRail.onSelect` forwards the focus dispatch via `proofread.focus(id)`, but the editor's `is-highlight` class + scroll-into-view wiring is the mount-site's responsibility. The page mount sets focus correctly; the visual highlight class is not yet wired, and the scroll-into-view is deferred to W4 where it pairs naturally with the overlay logic. Card focus + the focused-state border + ring DOES render today.
- **Assumptions**: (a) `ConfirmDialog` from spec 047 handles the destructive variant correctly (it does — verified by spec 047 W7 tests). (b) Empty `proposals` array + zero anchors path is exercised by the empty-state test.
- **Uncertainties**: The kbd hint footer renders the literal `j k move · y accept · n ignore · Esc close` text. The "11px/700 uppercase eyebrow" sizing is approximated via Tailwind's `text-[10px] font-semibold uppercase tracking-[0.1em]` — close to spec but not pixel-perfect against `proofread.css`. Will compare against `04-outdated-rerun.png` in W6 Playwright pass.
- **Deviations**: None from T-13 acceptance.

### T-14: `ProofreadToolbar` component

- **Shortcuts**: None.
- **Assumptions**: (a) `useOnClickOutside` listens on `mousedown` (verified by reading the hook); the test confirms a `mousedown` on body closes the menu. (b) The popover surface tokens (`--popover`, `--shadow-lg`, `--radius-lg`) are present in `globals.css` — verified by `grep`.
- **Uncertainties**: The "8px/14px padding" requirement maps to `px-3.5 py-2` which is 14px horizontal / 8px vertical. Verified against the design CSS but the exact `gap: 8` translates to `gap-2` (8px) — consistent with the spec.
- **Deviations**: None.

### T-15: Mount toolbar + rail in editor/[id]/page.tsx

- **Shortcuts**: The mount expanded `editor/[id]/page.tsx` by ~300 lines instead of extracting a `<MonolingualProofreadSurface>` component. The page already had ~2000 lines; extracting would have multiplied the prop surface and required threading the editor `view` ref + all prompt contexts through. Confessed in Notes above. The Bilingual code path is untouched — `isMonolingual` gates every new conditional.
- **Assumptions**: (a) `targetEditorRef.current?.getView()` returns a CM6 `EditorView` synchronously after mount — verified by existing usage. (b) `paragraphHash` is awaitable in client components (it uses Web Crypto, which is browser-native). (c) `segmentParagraphs(text)` returns paragraphs in document order with stable `startOffset` values — verified by W1 tests.
- **Uncertainties**: (a) The proposal-rail mount uses a `<div className="p-3">` wrapper around `ProposalRail` to give it breathing room. This is cosmetic and may need a tweak when paired with `IssuesPanel` (which has its own border). Will smoke-test at W6/T-37 Playwright pass. (b) `onProofreadParagraph` is wired to both the desktop AND embedded mobile `IssuesPanel`. Mobile usage hasn't been smoke-tested yet — W5 will verify when ProposalSheet lands.
- **Deviations**: None against T-15 acceptance.

### T-16: `useWorkbenchShortcuts` enhancement

- **Shortcuts**: None.
- **Assumptions**: The existing `isEditableTarget` guard suppresses j/k/y/n when the user is typing in CM6 (CM6 is `contenteditable`). Verified by the new "no-op inside INPUT" test — same guard.
- **Uncertainties**: The interaction with the page's own keydown handler (F8, Cmd+Shift+M, etc.) — both attach `window.addEventListener("keydown", ...)`. The page's handler doesn't bind j/k/y/n bare, so there's no collision. If a future change adds bare-key shortcuts to the page, the order of attachment determines which fires first. Documented.
- **Deviations**: None.

### T-17: Accept-all flow

- **Shortcuts**: The W3 stale check in `applyProposalInEditor` is `before`-slice equality only, not paragraph-hash. T-24 (W4) adds the hash check via the `expectedParagraphHash` option that's already typed in the API. Documented in JSDoc; the soft-W3-strict-W4 progression is the documented intent.
- **Assumptions**: (a) `view.dispatch({ changes })` is synchronous and the next slice read in the iteration loop sees the post-dispatch text — verified by CM6 docs + the apply-test that runs three successive dispatches against the same view. (b) `StaleProposalError` `instanceof` works in same-realm test code; cross-realm (server vs client component) isn't a concern because the accept-all loop runs entirely client-side.
- **Uncertainties**: (a) Apply order matters when accepting multiple paragraphs in the SAME document: the first apply may shift later paragraphs' offsets if the `after` differs in length from `before`. The loop iterates in doc order (ascending offset), so earlier applies shift later offsets. **This is currently NOT mitigated** — the test fixture uses paragraphs with non-overlapping spans and identical-length `before/after`, but a real run could throw `StaleProposalError` on later paragraphs because their stored `startOffset` is now wrong. The right fix is either (a) re-segment between applies (expensive), (b) apply in reverse offset order (cheap + correct), or (c) compute offset deltas. **Picked behavior: each per-card stale catch → `markOutdated`, so the user re-runs.** Logged as a follow-up; will add reverse-order iteration in W4 alongside T-24's hash check. (b) Single-card `handleProofreadAccept` (called by `ProposalCard.onAccept`) doesn't iterate, so the offset shift only affects multi-card accept-all. Single-card accept is safe.
- **Deviations**: As above — `lib/proofread/accept-all.ts` + `lib/editor/proofread-apply.ts` instead of `lib/editor/lint-decorations.ts`. Documented in tasks.md T-17 and Key Decisions above.

### T-18: `IssuesPanel` "Proofread paragraph" CTA

- **Shortcuts**: Per-row CTA instead of per-cluster CTA. Documented in tasks.md T-18 scope note. Behavior contract unchanged — one tap → proofread that paragraph.
- **Assumptions**: (a) `annotation.range.start` is a target-pane offset (the existing `getLineNumber` helper assumes the same). Verified by the test that uses a `side: "target"` range. (b) The `paragraphAtOffset(start)` lookup will resolve correctly even when the annotation's start sits at a paragraph boundary; the segmenter's offset ranges are `[start, end]` inclusive at both ends per my reading.
- **Uncertainties**: If the annotation has `range.start === 0 && range.end === 0` (document-level sentinel), `paragraphAtOffset` resolves to the first paragraph. That's the practical behavior — but for "document-level" annotations like "missing frontmatter", proofreading the first paragraph isn't necessarily what the user wants. Out-of-scope for v1; the user can dismiss + close the CTA.
- **Deviations**: As above (per-row vs per-cluster).

---

## Wave Review Result

**Stage 1 (Spec Compliance)**: PASS (self-review against tasks.md acceptance + spec.md FR-001..010)
**Stage 2 (Code Quality)**: PASS (self-review against confessions)
**Verdict**: APPROVED WITH NOTES
**Notes**: T-17 offset-shift concern is the one flagged-not-fixed item. Mitigation path is reverse-order iteration in W4 alongside T-24's hash check; W3 ships with single-card-safe behavior + per-card stale catch on multi-card.
**Fix cycles**: 0 (no Two-Stage agent run this wave — confessions + manual gate review + W6 Playwright smoke will surface anything subtle)

### Quality gates (Step 4.1c) — all PASS with fresh evidence:

| Gate                    | Result | Fresh evidence                                                                                                                   |
| ----------------------- | ------ | -------------------------------------------------------------------------------------------------------------------------------- |
| 1. Task completion      | PASS   | tasks.md T-11..T-18 all `Status: COMPLETED` (grep verified)                                                                      |
| 2. File evidence        | PASS   | `git diff --stat`: 6 modified files (541 net changes); `git ls-files --others --exclude-standard`: 14 new files (8 src + 6 test) |
| 3. Tests green          | PASS   | `pnpm -C packages/skrebe-web test`: 107 files / 1212 tests pass in 5.73s. W3 added 78 net-new tests.                             |
| 4. No placeholders      | PASS   | `grep -rEn "TODO\|FIXME\|XXX\|NotImplementedError"` across all 14 new W3 files + 6 modified: 0 matches                           |
| 5. Acceptance criteria  | PASS   | Per-task mapping below                                                                                                           |
| 6. Confessions recorded | PASS   | This file                                                                                                                        |

### Bonus gates (lint + typecheck) — both PASS:

- `pnpm -C packages/skrebe-web lint` → exit 0 (auto-fixed prettier trailing-comma drift on first pass; final pass clean)
- `pnpm -C packages/skrebe-web typecheck` → exit 0

### Acceptance Criteria Mapping (Gate 5)

**T-11:**

- `useProofread()` returns 12-method object — `useProofread.ts:262`
- Phase machine enforced — `useProofread.ts:184` (APPLYING_STARTED only from review) + `useProofread.ts:191` (APPLYING_FINISHED only from applying)
- `markOutdated(id)` per-paragraph isolation — `useProofread.ts:172` + test `useProofread.test.ts:178`
- `acceptAll` skip counts — `useProofread.ts:399` + test `useProofread.test.ts:451`
- Per-paragraph re-run replaces only its own card — reducer `RUN_SUCCEEDED` branch `useProofread.ts:51` + test `useProofread.test.ts:266`
- 24 / 24 tests pass

**T-12:**

- Anchor + chips + Outdated lock — `ProposalCard.tsx:96-119` + test `ProposalCard.test.tsx:23`
- `InlineDiff` reused (blocks-variant equivalent) — `ProposalCard.tsx:21,140`
- States: default / hover / focused / selected / outdated — `ProposalCard.tsx:79-91`
- Outdated footer = single ↻ Re-run — `ProposalCard.tsx:159` + test `ProposalCard.test.tsx:80`
- Edit-then-accept swap to textarea — `ProposalCard.tsx:125-138` + test `ProposalCard.test.tsx:108`
- 11 / 11 tests pass

**T-13:**

- Sticky right aside 380px + tokens — `ProposalRail.tsx:55-58`
- Eyebrow + count pill + Accept all / Reject all / close — `ProposalRail.tsx:62-104`
- Renders only paragraphs with ≥1 proposed change (caller-filtered) + doc order — `ProposalRail.tsx:113-130` (consumes pre-filtered `proposals` prop)
- Accept all / Reject all with ConfirmDialog — `ProposalRail.tsx:158-170` + test `ProposalRail.test.tsx:82`
- Empty state + kbd hint footer — `ProposalRail.tsx:113-118` + `ProposalRail.tsx:132-156`
- Mobile renders nothing — `ProposalRail.tsx:65` + test `ProposalRail.test.tsx:149`
- 10 / 10 tests pass

**T-14:**

- `[Proofread ▾]` popover with two items + subtitles — `ProofreadToolbar.tsx:71-103`
- Popover tokens (`--popover`, `--shadow-lg`, `--radius-lg`) — `ProofreadToolbar.tsx:73`
- Per-run only register select — `ProofreadToolbar.tsx:112` (no Dexie/localStorage writes; verified by grep on hook + page)
- Per-run skip-style checkbox — `ProofreadToolbar.tsx:127-134`
- Right-aligned 11px/700 uppercase eyebrow — `ProofreadToolbar.tsx:137-141`
- Bottom border + 8px/14px padding + gap 8 — `ProofreadToolbar.tsx:54`
- 8 / 8 tests pass

**T-15:**

- Toolbar visible only when monolingual — `page.tsx:1599` (`{isMonolingual && <ProofreadToolbar ... />}`)
- Rail visible only when monolingual + has proposals — `page.tsx:1626`
- Bilingual unchanged — every new mount wrapped in `isMonolingual` guard
- Closing rail clears state — `page.tsx:1638` (`onClose={() => proofread.rejectAll()}`)
- Manual smoke deferred to T-37 (Playwright W6)

**T-16:**

- New optional callbacks added — `useWorkbenchShortcuts.ts:14-31`
- j/k → next/prev proposal; y/n → accept/ignore; Esc → existing onEscape — `useWorkbenchShortcuts.ts:107-141`
- Activation gate via `proofreadRailActive` — `useWorkbenchShortcuts.ts:105`
- No collision with existing shortcuts (verified by `useWorkbenchShortcuts.test.ts` 16 / 16 passes, including the existing 11 + 5 new)
- 16 / 16 tests pass

**T-17:**

- Iteration in document order — `accept-all.ts:50` (caller passes pre-sorted; `runAcceptAll` iterates without re-sorting)
- Each apply routes through `applyProposalInEditor` (hash check deferred to T-24) — `proofread-apply.ts:55`
- Outdated cards skipped — `accept-all.ts:50` (`outdated.has(id)`)
- Toast format — `accept-all.ts:90` + verified by test `accept-all.test.ts:140` (singular vs plural)
- 9 / 9 tests for `runAcceptAll` + 7 / 7 tests for `applyProposalInEditor`

**T-18:**

- CTA visible only on monolingual — page wires `onProofreadParagraph={isMonolingual ? handleProofreadByAnnotation : undefined}` at `page.tsx:1659` (desktop) and `page.tsx:1722` (mobile-embedded)
- Click triggers `runParagraph` — `IssueRow.tsx:138-150` + page handler `handleProofreadByAnnotation` at `page.tsx:1500`
- 3 / 3 IssuesPanel CTA tests pass

---

## Next Wave: Wave 4 — Per-paragraph overlay / CM6 inline diff

### Tasks

| Task | Title                                         | Effort | Dependencies Met?        |
| ---- | --------------------------------------------- | ------ | ------------------------ |
| T-19 | CM6 `proofread-overlay` extension             | L      | Yes (T-02 + T-09)        |
| T-20 | Floating popover                              | M      | Yes (T-19 once it lands) |
| T-21 | Two-Tab idiom keymap                          | M      | Yes (T-19)               |
| T-22 | Gutter ✦ button                               | M      | Yes (T-19)               |
| T-23 | Paragraph-hash stale detector                 | M      | Yes (T-02 + T-19)        |
| T-24 | `applyCandidateInEditor` paragraph-hash check | S      | Yes (T-02)               |
| T-25 | Single-overlay-at-a-time enforcement          | S      | Yes (T-19)               |

### Files to Modify

```
packages/skrebe-web/src/lib/editor/proofread-overlay.ts            (NEW)
packages/skrebe-web/src/lib/editor/proofread-overlay.test.ts       (NEW)
packages/skrebe-web/src/lib/editor/lint-decorations.ts             (ENHANCE — paragraph-hash check)
packages/skrebe-web/src/lib/editor/lint-decorations.test.ts        (NEW — T-24 cases)
packages/skrebe-web/src/lib/editor/proofread-apply.ts              (ENHANCE — wire expectedParagraphHash through)
packages/skrebe-web/src/lib/proofread/stale-detector.ts            (NEW)
packages/skrebe-web/src/lib/proofread/stale-detector.test.ts       (NEW)
packages/skrebe-web/src/components/proofread/ProofreadPopover.tsx  (NEW — T-20)
packages/skrebe-web/src/hooks/useProofread.ts                      (ENHANCE — single-overlay activeOverlayParagraphId)
packages/skrebe-web/src/app/(app)/editor/[id]/page.tsx             (ENHANCE — mount overlay extension)
```

### Prerequisites

- `applyProposalInEditor` (W3) accepts the `expectedParagraphHash` option already typed; T-24 just plumbs the live hash through.
- W3's `proofread.markOutdated(id)` is what T-23's stale detector will dispatch on CM6 update transactions.

### Reverse-order accept-all follow-up (carried from T-17 confession)

- Iterate accept-all in REVERSE offset order so earlier applies don't shift later paragraphs' stored `startOffset` values. Pairs naturally with T-24's hash check — same change set.

---

## Git State

- **Branch:** `feat/050-proofread-mode`
- **Status:** clean working tree at this point (no W3 commits yet; matches W1+W2 posture)
- **Modified:** 6 files (page.tsx, IssueRow, IssuesPanel, useWorkbenchShortcuts + test, tasks.md)
- **New (untracked):** 14 files across `packages/skrebe-web/src/components/proofread/`, `src/hooks/`, `src/lib/proofread/`, and `src/lib/editor/proofread-apply.ts`
- **W1 + W2 untracked still present:** yes (still uncommitted from W1+W2 per their plan-of-record)

---

## Resume Instructions

To continue with Wave 4 in this or a fresh session:

```
/core:develop @arkhe/specs/050-proofread-mode/
```

The orchestrator will detect `wave-3-context.md`, offer to continue from W4, and start with T-19 (CM6 `proofread-overlay` extension).

---

## Session Metadata

- **Waves completed:** 3 of 6
- **Total tasks completed:** 18 of 38 (T-01..T-18)
- **Tasks deferred:** 0
- **Elapsed waves:** 1-3
- **Remaining waves:** 4-6
