# Wave 1 Context — Entry Modal Consolidation

**Spec:** 052-entry-modal-consolidation
**Wave:** 1 (Primitives extraction — no behavior change)
**Completed:** 2026-06-09
**Branch:** `feat/052-entry-modal-consolidation`

---

## Feature Summary

Five existing modal surfaces (~1,737 LOC) collapse to two unified components
(`<WordEntryModal>`, `<GlossaryEntryModal>`) on a six-primitive shared layer in
`components/ui/`. The Spec-048/049 Dictionary modals (`AddWordModal`,
`CreateGlossaryPolicyModal`) win as the canonical chrome.

Wave 1 ships the **six primitives only**. No call sites swap, no legacy
components delete, no behavior change anywhere in the app. The existing
`AddWordModal` and `CreateGlossaryPolicyModal` continue to ship their bespoke
chrome until W2/W3 refactors them onto the primitives.

---

## Architecture Overview

Per `plan.md`, the primitives sit at `components/ui/` — dictionary/glossary-agnostic
and ready for W2's `<GlossaryEntryModal>` and W3's `<WordEntryModal>` to compose
on top.

`useResponsiveModalShell` composes on top of the pre-existing `useIsMobile` hook
(`hooks/useIsMobile.ts`) — same `useSyncExternalStore`/`matchMedia` pattern,
same SSR-safe default. The shell unifies the `<Modal>` (desktop) vs.
`<BottomSheet>` (mobile, `snapTo={10}` ≈ 90% height per FR-006) selection
behind a stable `Shell` component reference per-`isMobile`.

---

## Completed Wave Data

### Tasks

| Task | Title                             | Status    | LOC (impl + test) |
| ---- | --------------------------------- | --------- | ----------------- |
| T-01 | Extract `<ModalHeader>`           | COMPLETED | 70 + 71           |
| T-02 | Extract `<ModalFooter>`           | COMPLETED | 60 + 101          |
| T-03 | Extract `<ChipInput>`             | COMPLETED | 119 + 119         |
| T-04 | Extract `<SegmentedPolicy>`       | COMPLETED | 95 + 82           |
| T-05 | Extract `<ScopePillToggle>`       | COMPLETED | 65 + 102          |
| T-06 | Extract `useResponsiveModalShell` | COMPLETED | 82 + 111          |

**Total LOC added:** 1,077 across 12 new files (6 impl + 6 tests). No files
modified or deleted in W1.

### Files Changed

12 new files, 0 deletions, 0 modifications:

```
packages/skrebe-web/src/components/ui/ModalHeader.tsx                          (70 LOC)
packages/skrebe-web/src/components/ui/ModalFooter.tsx                          (60 LOC)
packages/skrebe-web/src/components/ui/ChipInput.tsx                           (119 LOC)
packages/skrebe-web/src/components/ui/SegmentedPolicy.tsx                      (95 LOC)
packages/skrebe-web/src/components/ui/ScopePillToggle.tsx                      (65 LOC)
packages/skrebe-web/src/components/ui/useResponsiveModalShell.tsx              (82 LOC)
packages/skrebe-web/src/components/ui/__tests__/ModalHeader.test.tsx           (71 LOC)
packages/skrebe-web/src/components/ui/__tests__/ModalFooter.test.tsx          (101 LOC)
packages/skrebe-web/src/components/ui/__tests__/ChipInput.test.tsx            (119 LOC)
packages/skrebe-web/src/components/ui/__tests__/SegmentedPolicy.test.tsx       (82 LOC)
packages/skrebe-web/src/components/ui/__tests__/ScopePillToggle.test.tsx      (102 LOC)
packages/skrebe-web/src/components/ui/__tests__/useResponsiveModalShell.test.tsx (111 LOC)
```

### Quality Gates (fresh evidence)

| Gate                    | Status | Evidence                                                                                                                    |
| ----------------------- | ------ | --------------------------------------------------------------------------------------------------------------------------- |
| 1. Task completion      | PASS   | `tasks.md` — T-01..T-06 all `Status: COMPLETED`                                                                             |
| 2. File evidence        | PASS   | `git status` — 12 new untracked files, all under `components/ui/`                                                           |
| 3. Tests green          | PASS   | `pnpm vitest run` (skrebe-web) — **125 files, 1443/1443 tests pass**; the 6 new files contribute **38 new tests, all pass** |
| 4. No placeholders      | PASS   | `grep -rn -E "TODO\|FIXME\|NotImplementedError"` on the 6 impl files — **0 matches**                                        |
| 5. Acceptance criteria  | PASS   | Each T-0x acceptance bullet maps to component code + test (see Acceptance Map below)                                        |
| 6. Confessions recorded | PASS   | See `## Confessions` below                                                                                                  |

**Lint:** `pnpm lint` (skrebe-web) — clean after auto-fix pass (prettier-only).
**Typecheck:** `pnpm typecheck` (skrebe-web) — clean.

### Acceptance Map

- **FR-005 `ui/ModalHeader.tsx`** — `ModalHeader.tsx:1-72`; mobile-hidden icon `ModalHeader.tsx:32-39`; ≥44px close tap target `ModalHeader.tsx:53-57`; tests `ModalHeader.test.tsx:9-72`.
- **FR-005 `ui/ModalFooter.tsx`** — `ModalFooter.tsx:1-60`; `hidden md:inline-flex` kbd hint `ModalFooter.tsx:38`; submitting label swap `ModalFooter.tsx:56`; tests `ModalFooter.test.tsx:9-100`.
- **FR-005 `ui/ChipInput.tsx`** — `ChipInput.tsx:1-119`; Enter/comma commit `ChipInput.tsx:54-58`; Backspace pop `ChipInput.tsx:60-63`; dedup `ChipInput.tsx:34-38`; ✕ remove `ChipInput.tsx:84-95`; tests `ChipInput.test.tsx:9-117`.
- **FR-005 `ui/SegmentedPolicy.tsx`** — `SegmentedPolicy.tsx:1-95`; `POLICY_VAR` export `SegmentedPolicy.tsx:13-17`; mobile `grid-cols-3 w-full` switch `SegmentedPolicy.tsx:47-54`; tests `SegmentedPolicy.test.tsx:9-81`.
- **FR-005 `ui/ScopePillToggle.tsx`** — `ScopePillToggle.tsx:1-65`; generic over `T extends string` `ScopePillToggle.tsx:30`; active chrome `ScopePillToggle.tsx:47-49`; tests `ScopePillToggle.test.tsx:9-101`.
- **FR-005 `ui/useResponsiveModalShell.ts(x)`** — `useResponsiveModalShell.tsx:1-82`; SSR-safe via `useIsMobile` `useResponsiveModalShell.tsx:43`; stable `Shell` reference per-`isMobile` `useResponsiveModalShell.tsx:45-72`; tests `useResponsiveModalShell.test.tsx:9-110`.
- **FR-005 acceptance "Each primitive ships with Vitest unit tests"** — **6/6 primitives have tests**; **38 test cases total**, all passing.
- **FR-005 acceptance "No primitive imports from Dictionary/, Glossary/, or any feature directory"** — verified by inspection: imports are `react`, `@papia/text-core` types (SegmentedPolicy), and `@/components/ui/*` + `@/hooks/useIsMobile` (useResponsiveModalShell).

### Tests Passing (fresh `pnpm vitest run`)

```
Test Files  125 passed (125)
     Tests  1443 passed (1443)
  Duration  6.11s
```

The 6 new primitive test files contribute 38 of those passing tests.

### Commits

W1 not yet committed — files are staged as untracked. The skill protocol leaves
the commit decision to the user (or to the next session that resumes Wave 2).

---

## Confessions — Wave 1

### T-01: Extract `<ModalHeader>`

- **Shortcuts**: Close button uses Tailwind `min-h-11` for the spec's "≥44px mobile" criterion. Test asserts class presence rather than computed `getBoundingClientRect()` — JSDOM doesn't lay out, so the actual pixel size is not measurable in unit tests. Real-pixel verification belongs in the W4 Playwright a11y sweep.
- **Assumptions**: The mobile size override `md:h-7 md:w-7` correctly shrinks to the original 28px desktop dimension. Both source modals used `h-7 w-7` for the desktop close button.
- **Uncertainties**: None.
- **Deviations**: Source `CreateGlossaryPolicyModal` rendered the icon block always; the primitive hides it below `md:` per FR-006 ("Eyebrow leading icon hidden below md:"). Source `AddWordModal` had no icon at all — now both modals will get the same behavior when they adopt the primitive in W2/W3.

### T-02: Extract `<ModalFooter>`

- **Shortcuts**: The "submitting" state label is `"<primaryLabel>…"` (template). Source `AddWordModal` had hardcoded `"Saving…"` and `CreateGlossaryPolicyModal` had `"Creating…"`. The primitive prefers consistency over verbatim source copy — callers can still pass a fully-formed submitting string by inspecting `submitting` themselves if they want the verbatim "Saving…", but the simpler API wins for the common case.
- **Assumptions**: Form parents wire `⌘⏎` themselves on the surrounding `<form onKeyDown>` (matches both source modals).
- **Uncertainties**: None.
- **Deviations**: The footer's `<button type="submit">` exposes `onClick={onSubmit}` so the primitive works both inside a `<form>` (where the submit button's native behavior fires the form's `onSubmit`) and outside one (where the explicit `onClick` is needed). Source modals always lived inside a form.

### T-03: Extract `<ChipInput>`

- **Shortcuts**: Duplicate guard silently clears the draft rather than surfacing a "duplicate" message. Source `CreateGlossaryPolicyModal` had the same silent behavior — chip inputs typically aren't a place for verbose error feedback.
- **Assumptions**: The `order-last md:order-none` on the input is the FR-006 spec ("typing affordance uses `order-last` below `md:`"). I applied it directly inside the primitive rather than at the call site. If a future call site needs to suppress this mobile-aware re-ordering, we'll add an `inputOrderClassName` escape hatch.
- **Uncertainties**: None.
- **Deviations**: Source held chip state internally via a `chipDraft` `useState` in the parent. The primitive owns its own `draft` state for full encapsulation. Parents only pass/receive the committed `value: string[]`, which is the standard chip-input contract.

### T-04: Extract `<SegmentedPolicy>`

- **Shortcuts**: Dynamic `grid-cols-${n}` is not Tailwind-safe — JIT can't extract a template literal. I use a static lookup map `gridCols = { 1: "grid-cols-1", ... }` capped at 4 policies. If someone needs >4 policies (vanishingly unlikely for a 3-policy enum), the fallback is `grid-cols-3` which still renders cleanly.
- **Assumptions**: `POLICY_VAR` keys are exhaustive over `GlossaryPolicy` — they are (the type is `"must" | "should" | "avoid"`).
- **Uncertainties**: None.
- **Deviations**: None.

### T-05: Extract `<ScopePillToggle>`

- **Shortcuts**: The primitive accepts `icon: ReactNode` per option — callers pass their own SVG inline. This matches the source `GlossaryEntryForm:124-172` markup pattern. No icon registry / lookup needed.
- **Assumptions**: Two-option pill is the only call-site pattern. The primitive accepts an array, so 3+ options technically work but the chrome is tuned for two (`grow` distributes evenly).
- **Uncertainties**: None.
- **Deviations**: None.

### T-06: Extract `useResponsiveModalShell`

- **Shortcuts**: The Shell component for the mobile path **does not pass `labelledBy` to BottomSheet** because BottomSheet's current API doesn't accept it. The visible `<ModalHeader>` title sits inside the sheet body and provides the user-visible label, but aria-labelledby is not wired on the BottomSheet's outer `[role=dialog]` element. This is a known a11y gap that W2/W3 can close by extending BottomSheet with an optional `labelledBy` prop when the unified modals actually start hosting it.
- **Assumptions**: SSR-safe default = desktop (`isMobile = false`), inherited from `useIsMobile`'s `useSyncExternalStore` server snapshot.
- **Uncertainties**: The stability claim — `Shell` reference identity is preserved when `isMobile` doesn't flip — is enforced by `useMemo([isMobile])`, but only across the same hook instance. A test verifies this. Two separate `useResponsiveModalShell()` invocations would each get their own Shell.
- **Deviations**: The spec called for `<BottomSheet snap={[0.9]} dismissable>` but the actual BottomSheet API uses `snapTo: number` (percentage from top, where 10 ≈ 90% height). I translated `snap=[0.9]` → `snapTo={10}` to match the existing API rather than extend BottomSheet for W1. Spec semantics preserved; prop name differs.

---

## Wave Review Result

**Stage 1: Spec Compliance** — Self-reviewed against FR-005 acceptance criteria. All 6 primitive acceptance bullets have file:line evidence and passing tests. Lint + typecheck + 1443/1443 test pass. **PASS**.

**Stage 2: Code Quality** — Self-reviewed against the wave's confessions:

- The shortcut around `min-h-11` + class-based assertions is appropriate — JSDOM can't compute layout, so the test verifies the contract that gets the right pixel result in the browser. Real pixel verification is on the W4 a11y task plate (T-21).
- The `useResponsiveModalShell` aria-labelledby gap on mobile is documented and bounded. W2/W3 will close it when the BottomSheet actually starts hosting modals.
- No cross-task interactions in W1 (the 6 primitives are independent).
- No test relies on time, randomness, or network — all fully deterministic.

**PASS**.

---

## Next Wave Details

### Wave 2 — `<GlossaryEntryModal>` + ImportScopeDialog + delete `GlossaryEntryForm`

Per `tasks.md` Wave 2:

| Task | Title                                                       | Effort | Files                                                    |
| ---- | ----------------------------------------------------------- | ------ | -------------------------------------------------------- |
| T-07 | Build `<GlossaryEntryModal>` shell                          | L      | `Dictionary/GlossaryEntryModal.tsx`                      |
| T-08 | Port avoid-policy validator + scope toggle + bundle handler | M      | `Dictionary/GlossaryEntryModal.tsx`                      |
| T-09 | Swap workbench + glossary editor call sites                 | S      | `DictionaryWorkbench.tsx`, `Glossary/GlossaryEditor.tsx` |
| T-10 | Swap editor call site + bundle round-trip test              | M      | `app/(app)/editor/[id]/page.tsx`                         |
| T-11 | `ImportScopeDialog` adopts `<ScopePillToggle>`              | S      | `ImportScopeDialog.tsx`                                  |
| T-12 | Delete `GlossaryEntryForm` + `CreateGlossaryPolicyModal`    | S      | 2 deletions                                              |

**Wave 2 dependencies on W1:** T-07 consumes all 6 primitives; T-11 consumes T-05 directly.

**Wave 2 priority order:** T-07 → T-08 → (T-09 || T-10 || T-11) → T-12.

**Mandatory test:** FR-003 bundle-scope round-trip (T-10) — `DocumentBundle.glossary` persistence must survive the form→modal swap or user data silently disappears.

---

## Git State

- **Branch:** `feat/052-entry-modal-consolidation`
- **Last commit (before W1):** `33ccdf1 docs(spec-052): consolidate entry modals — spec, ADR, research audit`
- **W1 diff stat:** 12 new files, 1,077 LOC added, 0 modified, 0 deleted (all untracked — not yet committed)
- **W1 ready to commit as:** `feat(spec-052): W1 — extract 6 shared modal primitives`

---

## Resume Instructions

To continue with Wave 2 in a fresh context window (recommended):

```bash
# 1. Optional: commit W1 first
git add packages/skrebe-web/src/components/ui/{ModalHeader,ModalFooter,ChipInput,SegmentedPolicy,ScopePillToggle,useResponsiveModalShell}.tsx packages/skrebe-web/src/components/ui/__tests__/{ModalHeader,ModalFooter,ChipInput,SegmentedPolicy,ScopePillToggle,useResponsiveModalShell}.test.tsx arkhe/specs/052-entry-modal-consolidation/{tasks.md,wave-1-context.md}
git commit -m "feat(spec-052): W1 — extract 6 shared modal primitives"

# 2. /clear (or start a fresh session)

# 3. Resume Wave 2
/core:develop @arkhe/specs/052-entry-modal-consolidation/
```

Or continue in this session (not recommended — fresh context is the Backpressure pattern's whole point):

```bash
/core:develop @arkhe/specs/052-entry-modal-consolidation/
```

Wave 2 estimated effort: ~20h (T-07: L, T-08: M, T-09: S, T-10: M, T-11: S, T-12: S).
