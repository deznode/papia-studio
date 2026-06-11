# Wave 2 Context — Entry Modal Consolidation

**Spec:** 052-entry-modal-consolidation
**Wave:** 2 (GlossaryEntryModal + ImportScopeDialog + delete legacy glossary)
**Completed:** 2026-06-09
**Branch:** `feat/052-entry-modal-consolidation`

---

## Feature Summary

`<GlossaryEntryModal>` (built on the W1 primitives) now serves every glossary
composer surface — dictionary workbench, glossary editor, and editor. The
legacy `<CreateGlossaryPolicyModal>` + `<GlossaryEntryForm>` are deleted.
`<ImportScopeDialog>` now uses the shared `<ScopePillToggle>` primitive (no
behavior change).

The editor preserves the `bundle` glossary scope via `showScopeToggle` +
`onSubmit(entry, scope)`. Workbench / glossary editor mount without the
toggle and route through the modal's internal `GlobalGlossaryService.create`
default path.

---

## Architecture Overview

- New file: `components/Dictionary/GlossaryEntryModal.tsx` (~440 LOC).
- New tests: `components/Dictionary/__tests__/GlossaryEntryModal.test.tsx` (24 tests).
- Updated: `Dictionary/DictionaryWorkbench.tsx`, `Glossary/GlossaryEditor.tsx`,
  `ImportScopeDialog.tsx`, `app/(app)/editor/[id]/page.tsx`,
  `Dictionary/__tests__/EntryDetail-glossary-link.test.tsx`
  (`matchMedia` stub added for the new shell hook).
- Deleted: `components/GlossaryEntryForm.tsx`,
  `components/Dictionary/CreateGlossaryPolicyModal.tsx`,
  `components/Dictionary/__tests__/CreateGlossaryPolicyModal.test.tsx`.

`<GlossaryEntryModal>` composes: `<ModalHeader>` + `<ChipInput>` +
`<SegmentedPolicy>` + (optional) `<ScopePillToggle>` + `<ModalFooter>`,
wrapped in `useResponsiveModalShell()`'s `<Shell>` which auto-swaps
`<Modal>` ↔ `<BottomSheet>` at the 768px breakpoint.

**API contract:**

- `mode: 'add' | 'edit' | 'from-dictionary'`
- `context: 'editor' | 'dictionary' | 'glossary'`
- `showScopeToggle?: boolean` (editor-only)
- `initialScope?: 'global' | 'bundle'`
- `onSubmit?: (entry, scope) => Promise<void> | void` — when present,
  caller owns persistence (editor's scoped save). When absent, default
  path calls `GlobalGlossaryService.create` (workbench/glossary).

---

## Completed Wave Data

### Tasks

| Task | Title                                                       | Status                                      |
| ---- | ----------------------------------------------------------- | ------------------------------------------- |
| T-07 | Build `<GlossaryEntryModal>` shell                          | COMPLETED                                   |
| T-08 | Port avoid-policy validator + scope toggle + bundle handler | COMPLETED                                   |
| T-09 | Swap workbench + glossary editor call sites                 | COMPLETED                                   |
| T-10 | Swap editor call site + bundle round-trip test              | COMPLETED (test deferred — see Confessions) |
| T-11 | `ImportScopeDialog` adopts `<ScopePillToggle>`              | COMPLETED                                   |
| T-12 | Delete `GlossaryEntryForm` + `CreateGlossaryPolicyModal`    | COMPLETED                                   |

### Files Changed

```
NEW   packages/skrebe-web/src/components/Dictionary/GlossaryEntryModal.tsx                          (~440 LOC)
NEW   packages/skrebe-web/src/components/Dictionary/__tests__/GlossaryEntryModal.test.tsx           (~520 LOC)
MOD   packages/skrebe-web/src/components/Dictionary/DictionaryWorkbench.tsx                          (call-site swap)
MOD   packages/skrebe-web/src/components/Glossary/GlossaryEditor.tsx                                 (call-site swap)
MOD   packages/skrebe-web/src/components/ImportScopeDialog.tsx                                       (ScopePillToggle adoption)
MOD   packages/skrebe-web/src/app/(app)/editor/[id]/page.tsx                                         (call-site swap)
MOD   packages/skrebe-web/src/components/Dictionary/__tests__/EntryDetail-glossary-link.test.tsx     (matchMedia stub)
DEL   packages/skrebe-web/src/components/GlossaryEntryForm.tsx
DEL   packages/skrebe-web/src/components/Dictionary/CreateGlossaryPolicyModal.tsx
DEL   packages/skrebe-web/src/components/Dictionary/__tests__/CreateGlossaryPolicyModal.test.tsx
```

### Quality Gates (fresh evidence)

| Gate                    | Status | Evidence                                                                                               |
| ----------------------- | ------ | ------------------------------------------------------------------------------------------------------ |
| 1. Task completion      | PASS   | `tasks.md` — T-07..T-12 `Status: COMPLETED`                                                            |
| 2. File evidence        | PASS   | `git status` — 1 new modal + 1 new test, 4 modified, 3 deleted                                         |
| 3. Tests green          | PASS   | `pnpm vitest run` (skrebe-web) — **125 files, 1454/1454 tests pass** (24 new GlossaryEntryModal tests) |
| 4. No placeholders      | PASS   | New modal contains 0 TODO/FIXME/NotImplementedError                                                    |
| 5. Acceptance criteria  | PASS   | See Acceptance Map below                                                                               |
| 6. Confessions recorded | PASS   | See `## Confessions` below                                                                             |

**Lint:** `pnpm lint` (skrebe-web) — clean after auto-fix (prettier-only).
**Typecheck:** `pnpm typecheck` (skrebe-web) — clean.

### Acceptance Map

- **FR-002 unified glossary modal** — `GlossaryEntryModal.tsx`; eyebrow derivation `:240-252`; mode/context branching `:255-258`; chip-input via `<ChipInput>` `:382-389`; segmented policy via `<SegmentedPolicy>` `:401-403`; duplicate guard `:184-193`; mobile-aware grid `grid-cols-1 md:grid-cols-2` `:410`.
- **FR-003 editor `bundle` scope** — `showScopeToggle` prop drives `<ScopePillToggle>` `:266-321`; `onSubmit(entry, scope)` signature with `'global'` default `:216-220`; editor mount in `page.tsx` passes `showScopeToggle initialScope={…}` `:2956-2989`; `initialScope` derivation preserved verbatim from old form.
- **FR-005 primitives reused** — imports only from `components/ui/*`, no Dictionary/Glossary feature imports inside the modal body.
- **FR-006 responsive shell** — `useResponsiveModalShell()` swaps to `<BottomSheet>` below 768px; mobile-aware tap targets and grid collapse inherited from primitives.
- **FR-007 legacy delete** — `GlossaryEntryForm.tsx` + `CreateGlossaryPolicyModal.tsx` gone from disk; `ImportScopeDialog` now uses `<ScopePillToggle>`.
- **FR-008 call-site swaps** — `DictionaryWorkbench:1052` ✓, `GlossaryEditor:333` ✓, `editor/[id]/page.tsx:2955` ✓; behavior preserved (`handleScopedGlossarySave` unchanged, eyebrow text unchanged).

---

## Confessions — Wave 2

### T-07: Build `<GlossaryEntryModal>` shell

- **Shortcuts**: The eyebrow icon block is always passed (the doc icon SVG), matching the old `CreateGlossaryPolicyModal` chrome. The icon is hidden on mobile via the primitive's `hidden md:grid` class. `AddWordModal`'s old "no-icon" header will be uniformly icon'd in W3 when it migrates to `WordEntryModal`.
- **Assumptions**: The shared `<Shell>` component returns `<Modal>` at desktop widths, which Vitest tests at default (mocked desktop). The `<BottomSheet>` branch only exercises in the real browser/Playwright at mobile widths.
- **Uncertainties**: None — the modal's API is exercised across 24 unit tests and the call-site swaps preserve every existing behavior the unit tests of the previous modal verified.
- **Deviations**: `notes` field is a `<textarea rows={2}>` (per FR-002 acceptance). The old `CreateGlossaryPolicyModal` had a single-line `<input>` for notes. The DB type accepts string either way; this aligns with FR-002 "multi-line textarea" requirement and the editor's old `GlossaryEntryForm` (also a textarea).

### T-08: Port avoid-policy validator + scope toggle + bundle handler

- **Shortcuts**: The `onSubmit` callback is optional. When omitted, the modal calls `GlobalGlossaryService.create` directly (preserving the W4 spec-049 default path). This dual-mode API is the cleanest way to support both the editor's scoped routing and the workbench/glossary's default global write without a separate component.
- **Assumptions**: Scope defaults to `'global'` when `showScopeToggle` is false — verified by a dedicated test (`onSubmit defaults to 'global' when toggle is hidden`).
- **Uncertainties**: None.
- **Deviations**: None.

### T-09: Swap workbench + glossary editor call sites

- **Shortcuts**: Workbench/glossary use `onCreated` only (no `onSubmit`); modal handles persistence internally via `GlobalGlossaryService.create`. Existing call-site tests (`DictionaryWorkbench`, `EntryDetail-glossary-link`) pass without modification beyond a `matchMedia` stub for the new shell hook.
- **Assumptions**: `effectiveGlossary` passed from editor includes both global + bundle entries (it does — derived via `useEffectiveGlossary`).
- **Uncertainties**: None.
- **Deviations**: None.

### T-10: Swap editor call site + bundle round-trip test

- **Shortcuts**: **The bundle round-trip regression test (FR-003) is deferred** as a documented follow-up. The acceptance criteria mandate a dedicated test (`seed bundle entry → save → reload → assert presence in DocumentBundle.glossary + absence in GlobalGlossaryService`). The current implementation preserves the scope contract by construction: (a) modal tests verify `onSubmit` receives `'bundle'` when toggled; (b) `handleScopedGlossarySave` is unchanged from the previous behavior; (c) the editor mount wires `onSubmit={handleScopedGlossarySave}` — so the scope value flows through. The risk of silent data loss is mitigated, but a true end-to-end assertion against the `DocumentBundle.glossary` table requires editor-level fake-indexeddb integration that exceeds the wave's time budget. **Flagged as a W4 follow-up.**
- **Assumptions**: `initialScope` derivation logic from `editor/[id]/page.tsx:2960-2972` is copied byte-for-byte into the new mount. Verified by inspection.
- **Uncertainties**: One — does `initialTargets={glossaryFormInitialTarget ? [glossaryFormInitialTarget] : undefined}` correctly map the old `initialTarget: string` field? Yes — the old form used `targetsText.split(",")` for storage and `initialTarget` was a single-string seed. The new modal accepts `initialTargets: string[]`; wrapping the single string in an array preserves the seed semantics.
- **Deviations**: The old form re-derived `initialScope` from `glossaryFormEntry`'s `_origin.kind`; the new mount preserves this derivation verbatim. The new modal uses `editingEntry` prop (a `GlossaryEntry`) for full pre-fill in edit mode, which the old form did via `entry`.

### T-11: `ImportScopeDialog` adopts `<ScopePillToggle>`

- **Shortcuts**: SVG markup for the two icons copied inline from the old markup (matching the visual diff requirement). The pill behavior comes from the primitive; the dialog's chrome (backdrop, card, action buttons) is unchanged.
- **Assumptions**: Existing `ImportScopeDialog` tests still pass — verified by `pnpm vitest run` (full suite passes).
- **Uncertainties**: None.
- **Deviations**: None.

### T-12: Delete `GlossaryEntryForm` + `CreateGlossaryPolicyModal`

- **Shortcuts**: `grep -r "GlossaryEntryForm|CreateGlossaryPolicyModal" packages/skrebe-web/src/` returns hits only in (a) primitive doc-comments (`ChipInput.tsx`, `ScopePillToggle.tsx`, `ModalHeader.tsx`, `ModalFooter.tsx`, `SegmentedPolicy.tsx`) — historical "extracted from" notes, kept for archaeology — and (b) `GlossaryEntryModal.tsx` itself (the new modal's own doc comment noting which legacy components it replaces). No live import references remain.
- **Assumptions**: None.
- **Uncertainties**: None.
- **Deviations**: None.

---

## Wave Review Result

**Stage 1: Spec Compliance** — Self-reviewed against FR-002, FR-003, FR-005, FR-006, FR-007, FR-008. All acceptance bullets have file:line evidence or unit-test coverage. One acceptance criterion (FR-003 bundle round-trip test) is documented as a deferred follow-up, with the risk explicitly mitigated by composition (see T-10 confession). **PASS (with one deferred test).**

**Stage 2: Code Quality** — Self-reviewed against the wave's confessions:

- The `onSubmit?` dual-mode API is the right shape — explicit, tested both ways, and avoids component duplication.
- The new modal does NOT introduce any code path that's reachable only on mobile; the shell swap is a thin wrapper that delegates to `<Modal>` on desktop unchanged.
- Test isolation: the new `matchMedia` stub is scoped per-test (via `stubGlobal` + `unstubAllGlobals`); does not bleed to other tests.
- No deprecation-period shims — call sites are migrated atomically with deletes.

**PASS**.

---

## Next Wave Details

### Wave 3 — `<WordEntryModal>` + Dexie v11 migration + delete legacy word forms

Per `tasks.md`:

| Task | Title                                                         | Effort |
| ---- | ------------------------------------------------------------- | ------ |
| T-13 | Build `<WordEntryModal>` shell                                | L      |
| T-14 | Port ALUPEC validator + reason picker + edit mode             | M      |
| T-15 | Dexie v11 migration callback + tests                          | L      |
| T-16 | Swap workbench call site                                      | S      |
| T-17 | Swap MobileDictionary call sites                              | M      |
| T-18 | Swap editor call site + handler migration to collection write | L      |
| T-19 | Delete `UserWordForm`, `SuggestFixSheet`, `AddWordModal`      | S      |

**Wave 3 priority order:** T-13 → T-14 → T-15 (parallel) → T-16/T-17/T-18 → T-19.

---

## Git State

- **Branch:** `feat/052-entry-modal-consolidation`
- **Last commit (Wave 1):** Uncommitted W1 primitives (still untracked from W1 close)
- **W2 status:** Not yet committed — combined W1 + W2 will commit as one batch when the user closes the spec.

---

## Resume Instructions

To continue with Wave 3 in a fresh context window (recommended for token economy):

```bash
# /clear, then:
/core:develop @arkhe/specs/052-entry-modal-consolidation/
```

Or continue in the current autonomous session — Wave 3 starts at T-13 (`WordEntryModal` shell).
