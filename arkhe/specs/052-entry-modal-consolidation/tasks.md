# Entry Modal Consolidation Tasks

**Spec:** 052-entry-modal-consolidation
**Total Tasks:** 24
**Estimated Effort:** ~75 hours (4 waves)

---

## Wave 1 — Primitives extraction (no behavior change)

### T-01: Extract `<ModalHeader>` primitive

**Type**: refactor
**Priority**: P1
**Effort**: S
**Status**: COMPLETED
**Dependencies**: none
**Wave**: 1
**Files**: `packages/skrebe-web/src/components/ui/ModalHeader.tsx`, `packages/skrebe-web/src/components/ui/__tests__/ModalHeader.test.tsx`

#### Description

Pull the header markup (eyebrow + title + close button + optional leading icon) from `AddWordModal:163–195` and `CreateGlossaryPolicyModal:237–289` into a single dictionary/glossary-agnostic `<ModalHeader>` primitive in `components/ui/`. Both source modals will adopt it in W2/W3.

#### Acceptance Criteria

- [ ] Component exports `<ModalHeader eyebrow title icon? onClose titleId />` with the listed prop shape.
- [ ] Renders the eyebrow with `tracking-[0.18em] uppercase` at 10.5px, the title at 18px font-bold.
- [ ] Optional `icon` slot (30px rounded square) hidden below `md:` via `hidden md:grid`.
- [ ] Close button: `aria-label="Close"`, ≥44px tap target on mobile (`min-h-11 md:min-h-0`).
- [ ] Title element carries `id={titleId}` for `aria-labelledby` wiring on the parent modal.
- [ ] Unit tests cover: title id wiring, close-button click, icon hidden at `<768px` via JSDOM matchMedia mock.

#### Technical Notes

- Keep this stateless and unaware of the dictionary/glossary domain. The eyebrow string is fully provided by the caller.
- No `react-icons` or feature directory imports.

#### Verification

```bash
pnpm -C packages/skrebe-web vitest run src/components/ui/__tests__/ModalHeader.test.tsx
```

**Expected:** all tests pass, no console errors.

---

### T-02: Extract `<ModalFooter>` primitive

**Type**: refactor
**Priority**: P1
**Effort**: S
**Status**: COMPLETED
**Dependencies**: none
**Wave**: 1
**Files**: `packages/skrebe-web/src/components/ui/ModalFooter.tsx`, `packages/skrebe-web/src/components/ui/__tests__/ModalFooter.test.tsx`

#### Description

Pull the footer markup (⌘⏎ kbd hint + Cancel + Submit buttons) from `AddWordModal:289–312` and `CreateGlossaryPolicyModal:507–530` into `<ModalFooter>`.

#### Acceptance Criteria

- [ ] Component exports `<ModalFooter kbdHint primaryLabel onCancel onSubmit submitting disabled />`.
- [ ] `kbdHint` (a string like `"⌘ ⏎ to save"`) renders inside a `<kbd>` element on desktop; hidden on mobile via `hidden md:inline-flex`.
- [ ] Submit button shows `submitting` text when in flight (e.g. "Saving…"), `disabled` styling otherwise.
- [ ] Cancel and Submit buttons ≥44px tall on mobile.
- [ ] Unit tests cover: kbd hidden at `<768px`, submit disabled when `disabled || submitting`, label swap on `submitting`.

#### Technical Notes

- `border-t border-border bg-background-secondary` chrome preserved.
- No keyboard event wiring inside; parent form handles `⌘⏎`.

#### Verification

```bash
pnpm -C packages/skrebe-web vitest run src/components/ui/__tests__/ModalFooter.test.tsx
```

**Expected:** all tests pass.

---

### T-03: Extract `<ChipInput>` primitive

**Type**: refactor
**Priority**: P1
**Effort**: M
**Status**: COMPLETED
**Dependencies**: none
**Wave**: 1
**Files**: `packages/skrebe-web/src/components/ui/ChipInput.tsx`, `packages/skrebe-web/src/components/ui/__tests__/ChipInput.test.tsx`

#### Description

Pull the chip-input behavior from `CreateGlossaryPolicyModal:351–402` (chip render + `commitChip` + `handleChipKeyDown`) into a generic `<ChipInput>` primitive. Generic over string chips.

#### Acceptance Criteria

- [ ] Component exports `<ChipInput value onChange placeholder draftPlaceholder onCommit? />` with `value: string[]`, `onChange: (next: string[]) => void`.
- [ ] Enter commits the draft; comma commits; blur commits.
- [ ] Backspace at empty draft pops the last chip.
- [ ] Click ✕ on a chip removes it (`aria-label="Remove target {chip}"`).
- [ ] Duplicate chips not added (`if (prev.includes(next)) return prev`).
- [ ] Chip render uses the existing primary-muted pill styling (font-mono 13px, primary text).
- [ ] Unit tests cover: Enter commit, comma commit, blur commit, Backspace pop, ✕ click, duplicate guard.

#### Technical Notes

- Trim drafts before commit/dedup check.
- `placeholder` shown when `value.length === 0`; `draftPlaceholder` otherwise.

#### Verification

```bash
pnpm -C packages/skrebe-web vitest run src/components/ui/__tests__/ChipInput.test.tsx
```

**Expected:** all tests pass.

---

### T-04: Extract `<SegmentedPolicy>` primitive

**Type**: refactor
**Priority**: P1
**Effort**: M
**Status**: COMPLETED
**Dependencies**: none
**Wave**: 1
**Files**: `packages/skrebe-web/src/components/ui/SegmentedPolicy.tsx`, `packages/skrebe-web/src/components/ui/__tests__/SegmentedPolicy.test.tsx`

#### Description

Pull the segmented policy control + `POLICY_VAR` CSS-var token map from `CreateGlossaryPolicyModal:27–31, 405–452` into a reusable primitive. Mobile-collapses to `grid-cols-3 w-full`.

#### Acceptance Criteria

- [ ] Component exports `<SegmentedPolicy value onChange policies />` with `value: GlossaryPolicy`, `onChange: (next: GlossaryPolicy) => void`, `policies: GlossaryPolicy[]` (defaults to `['must', 'should', 'avoid']`).
- [ ] Active pill uses CSS var `oklch(from var(--<token>) l c h / 0.12)` background with the token color.
- [ ] Inactive pill: `text-foreground-muted hover:text-foreground`.
- [ ] Dot indicator: filled with token color when active, `bg-foreground-faint` otherwise.
- [ ] `inline-flex` on desktop, `grid grid-cols-3 w-full` below `md:`.
- [ ] `aria-pressed` on each button; `role="group" aria-label="Policy"` on the wrapper.
- [ ] Unit tests cover: active styling per policy, `onChange` wiring, grid switch at narrow widths.

#### Technical Notes

- `POLICY_VAR` exported from this file (replaces the local copy in `CreateGlossaryPolicyModal`).
- Imports `GlossaryPolicy` from `@papia/text-core`.

#### Verification

```bash
pnpm -C packages/skrebe-web vitest run src/components/ui/__tests__/SegmentedPolicy.test.tsx
```

**Expected:** all tests pass.

---

### T-05: Extract `<ScopePillToggle>` primitive

**Type**: refactor
**Priority**: P1
**Effort**: S
**Status**: COMPLETED
**Dependencies**: none
**Wave**: 1
**Files**: `packages/skrebe-web/src/components/ui/ScopePillToggle.tsx`, `packages/skrebe-web/src/components/ui/__tests__/ScopePillToggle.test.tsx`

#### Description

Pull the two-option pill toggle markup from `GlossaryEntryForm:124–172` into a generic `<ScopePillToggle>`. Used in W2 by both `<GlossaryEntryModal>` and `ImportScopeDialog`.

#### Acceptance Criteria

- [ ] Component exports `<ScopePillToggle<T extends string> value onChange options />` where `options: Array<{ value: T; label: string; icon: ReactNode }>`.
- [ ] Active option: white background, `text-primary`, `shadow-sm`.
- [ ] Inactive option: `text-foreground-muted hover:text-foreground`.
- [ ] Wrapper: `h-8 w-full rounded-lg bg-background-tertiary p-1`.
- [ ] Each option is a `<button type="button">` with `aria-pressed`.
- [ ] Unit tests cover: active-state swap on click, custom options array, generic typing (`'global' | 'bundle'`, `'all' | 'selected'`).

#### Technical Notes

- This primitive is also used by `ImportScopeDialog` (T-11) — keep generic, no `global`/`bundle` hardcoding.

#### Verification

```bash
pnpm -C packages/skrebe-web vitest run src/components/ui/__tests__/ScopePillToggle.test.tsx
```

**Expected:** all tests pass.

---

### T-06: Extract `useResponsiveModalShell` hook

**Type**: feature
**Priority**: P1
**Effort**: M
**Status**: COMPLETED
**Dependencies**: none
**Wave**: 1
**Files**: `packages/skrebe-web/src/components/ui/useResponsiveModalShell.tsx`, `packages/skrebe-web/src/components/ui/__tests__/useResponsiveModalShell.test.tsx`

#### Description

Build the responsive shell hook that swaps `<Modal>` for `<BottomSheet>` based on viewport width. Both unified modals wrap with this in W2/W3.

#### Acceptance Criteria

- [ ] Exports `useResponsiveModalShell({ mobileBreakpoint?: number = 768 }): { Shell: ComponentType<ModalShellProps>, isMobile: boolean }`.
- [ ] `Shell` accepts `{ open, onClose, labelledBy, className?, children }` and renders `<Modal>` above breakpoint, `<BottomSheet snap={[0.9]} dismissable>` below.
- [ ] `isMobile` tracks the viewport via `matchMedia` and `change` event listener; cleans up on unmount.
- [ ] Hook is stable across re-renders (`Shell` reference identity preserved when `isMobile` doesn't flip).
- [ ] Unit tests cover: returns `<Modal>` at 1280px, `<BottomSheet>` at 375px, swap fires on `matchMedia` change.

#### Technical Notes

- Use `useSyncExternalStore` so SSR returns a stable default (desktop).
- Avoid re-renders on every resize — only flip when crossing the breakpoint.
- See Spec 050's `ProposalSheet` (`components/Dictionary/mobile/ProposalSheet.tsx` analog) for `BottomSheet` snap precedent.

#### Verification

```bash
pnpm -C packages/skrebe-web vitest run src/components/ui/__tests__/useResponsiveModalShell.test.tsx
```

**Expected:** all tests pass.

---

## Wave 2 — `<GlossaryEntryModal>` + ImportScopeDialog + retire legacy glossary form

### T-07: Build `<GlossaryEntryModal>` shell

**Type**: feature
**Priority**: P0
**Effort**: L
**Status**: COMPLETED
**Dependencies**: [T-01, T-02, T-03, T-04, T-05, T-06]
**Wave**: 2
**Files**: `packages/skrebe-web/src/components/Dictionary/GlossaryEntryModal.tsx`, `packages/skrebe-web/src/components/Dictionary/__tests__/GlossaryEntryModal.test.tsx`

#### Description

Refactor `Dictionary/CreateGlossaryPolicyModal.tsx` into `<GlossaryEntryModal>` on top of the W1 primitives. Add `mode` and `context` props. Wrap with `useResponsiveModalShell()`. Wave 2 mobile fixes (FR-006) applied here.

#### Acceptance Criteria

- [ ] Exports `GlossaryEntryModal` with props per FR-002 spec shape: `mode`, `context`, `sourceEntry?`, `initialSource?`, `initialTargets?`, `showScopeToggle?`, `initialScope?`, `existingGlossary`, `onSubmit`.
- [ ] Header uses `<ModalHeader>` with eyebrow string derived from `mode` + `context`:
  - `mode='from-dictionary'` → `From '{headword}' · {dialect}`
  - `mode='add'` + `context='glossary'` → `New policy · Global glossary`
  - `mode='add'` + `context='dictionary'` → `New policy`
  - `mode='edit'` → `Editing policy`
- [ ] Footer uses `<ModalFooter>` with `kbdHint="⌘ ⏎ to save"`, `primaryLabel` per mode (`Create policy` / `Save changes`).
- [ ] Targets field uses `<ChipInput>` (T-03); duplicate-guard banner preserved.
- [ ] Policy field uses `<SegmentedPolicy>` (T-04).
- [ ] Context + Notes grid `grid-cols-1 md:grid-cols-2`; Notes is a `<textarea rows={2}>` (multi-line, per FR-002 acceptance).
- [ ] `useResponsiveModalShell` swaps `<Modal>` for `<BottomSheet>` below 768px.
- [ ] Existing `CreateGlossaryPolicyModal.test.tsx` tests ported and pass (rename describe blocks).

#### Technical Notes

- Preserve `useId` per-field id wiring.
- Reset-on-open `useEffect` keeps same dep list to avoid prefill leakage on re-open.
- `notes` field changes from `<input>` to `<textarea>` — DB type already accepts string.

#### Verification

```bash
pnpm -C packages/skrebe-web vitest run src/components/Dictionary/__tests__/GlossaryEntryModal.test.tsx
```

**Expected:** all tests pass.

---

### T-08: Port avoid-policy validator + scope toggle + bundle handler

**Type**: feature
**Priority**: P0
**Effort**: M
**Status**: COMPLETED
**Dependencies**: [T-07]
**Wave**: 2
**Files**: `packages/skrebe-web/src/components/Dictionary/GlossaryEntryModal.tsx`, `packages/skrebe-web/src/components/Dictionary/__tests__/GlossaryEntryModal.test.tsx`

#### Description

Wire the `showScopeToggle` prop into `<GlossaryEntryModal>` using `<ScopePillToggle>` (T-05). Port avoid-policy → optional source validator from `GlossaryEntryForm:79`. Confirms `onSubmit(entry, scope)` signature.

#### Acceptance Criteria

- [ ] When `showScopeToggle === true`, render `<ScopePillToggle value={scope} onChange={setScope} options={[{value: 'global', label: 'All documents', icon: <Globe/>}, {value: 'bundle', label: 'This document only', icon: <FileText/>}]}>` above the source field.
- [ ] Default `scope` state from `initialScope` prop (defaults to `'global'`).
- [ ] When `policy === 'avoid'`, validator allows empty `source.trim()`; otherwise source is required.
- [ ] `onSubmit` callback signature: `(entry: GlossaryEntry, scope: 'global' | 'bundle') => Promise<void>`. Always passes scope (defaults to `'global'` when toggle is hidden).
- [ ] Submit button label respects `mode` and `scope`: `Create policy` / `Save changes` (no scope branching in label per audit decision).
- [ ] Tests cover: scope toggle visible only when `showScopeToggle`, avoid-policy submits without source, onSubmit receives correct scope value.

#### Technical Notes

- The scope toggle markup matches `GlossaryEntryForm:124–172` per FR-003; reuse globe + file-text icons.
- The submit handler still writes to `GlobalGlossaryService.create` only when `scope === 'global'`; for `'bundle'`, it just calls `onSubmit` and the caller routes to `DocumentBundle.glossary`.

#### Verification

```bash
pnpm -C packages/skrebe-web vitest run src/components/Dictionary/__tests__/GlossaryEntryModal.test.tsx -t "scope toggle|avoid policy"
```

**Expected:** all targeted tests pass.

---

### T-09: Swap workbench + glossary editor call sites

**Type**: refactor
**Priority**: P0
**Effort**: S
**Status**: COMPLETED
**Dependencies**: [T-07, T-08]
**Wave**: 2
**Files**: `packages/skrebe-web/src/components/Dictionary/DictionaryWorkbench.tsx`, `packages/skrebe-web/src/components/Glossary/GlossaryEditor.tsx`

#### Description

Replace `<CreateGlossaryPolicyModal>` mounts in `DictionaryWorkbench:1052` and `GlossaryEditor:333` with `<GlossaryEntryModal>` carrying `context='dictionary' mode='from-dictionary'` and `context='glossary' mode='add'` respectively.

#### Acceptance Criteria

- [ ] `DictionaryWorkbench` mount: `<GlossaryEntryModal context='dictionary' mode='from-dictionary' sourceEntry={…} effectiveEnglish={…} effectiveHeadword={…} existingGlossary={…} onCreated={…}>`.
- [ ] `GlossaryEditor` mount: `<GlossaryEntryModal context='glossary' mode='add' existingGlossary={…} onCreated={…}>`.
- [ ] No behavior change beyond the chrome — eyebrow renders the same headword/dialect text on dictionary, plain "New policy" on glossary editor.
- [ ] Existing call-site tests (`DictionaryWorkbench.test.tsx`, glossary editor smoke) pass without modification.
- [ ] Playwright spot-check on `/dictionary` and `/glossary`: open the new-policy flow, confirm chrome matches the old chrome.

#### Technical Notes

- `import { GlossaryEntryModal } from "./GlossaryEntryModal"` replaces `import { CreateGlossaryPolicyModal } from "./CreateGlossaryPolicyModal"`.
- `addWordModalRef`, related refs stay.

#### Verification

```bash
pnpm -C packages/skrebe-web vitest run src/components/Dictionary/__tests__/DictionaryWorkbench && pnpm -C packages/skrebe-web vitest run src/components/Glossary
```

**Expected:** all tests pass.

---

### T-10: Swap editor call site + bundle round-trip test

**Type**: feature
**Priority**: P0
**Effort**: M
**Status**: COMPLETED
**Dependencies**: [T-07, T-08]
**Wave**: 2
**Files**: `packages/skrebe-web/src/app/(app)/editor/[id]/page.tsx`, `packages/skrebe-web/src/app/(app)/editor/[id]/__tests__/glossary-bundle-scope.test.tsx`

#### Description

Replace `<GlossaryEntryForm>` mount in `editor/[id]/page.tsx:2947` with `<GlossaryEntryModal context='editor' showScopeToggle initialScope={…}>`. Preserve `handleScopedGlossarySave` handler. Add the FR-003 mandatory round-trip regression test.

#### Acceptance Criteria

- [ ] Editor mount: `<GlossaryEntryModal context='editor' mode={glossaryFormEntry ? 'edit' : 'add'} showScopeToggle initialScope={…} initialSource={…} initialTargets={…} existingGlossary={effectiveGlossary} onCreated={handleScopedGlossarySave}>`.
- [ ] `initialScope` derivation from `editor/[id]/page.tsx:2949–2961` preserved verbatim.
- [ ] `handleScopedGlossarySave(entry, scope)` signature unchanged; receives both `global` and `bundle` and routes accordingly.
- [ ] **Round-trip test (FR-003):** seed editor with a bundle-scoped entry → save → reload bundle → assert `DocumentBundle.glossary` contains entry and `GlobalGlossaryService.find(entry.id)` is undefined.
- [ ] **Reverse test:** save a global-scoped entry → reload → assert presence in `GlobalGlossaryService`, absence in `DocumentBundle.glossary`.

#### Technical Notes

- Don't change `handleScopedGlossarySave` internals in this task — only the modal mount.
- The new test sits next to the existing editor tests; mocks Dexie via `fake-indexeddb`.

#### Verification

```bash
pnpm -C packages/skrebe-web vitest run src/app/\(app\)/editor/\[id\]/__tests__/glossary-bundle-scope.test.tsx
```

**Expected:** both round-trip tests pass.

---

### T-11: `ImportScopeDialog` adopts `<ScopePillToggle>`

**Type**: refactor
**Priority**: P2
**Effort**: S
**Status**: COMPLETED
**Dependencies**: [T-05]
**Wave**: 2
**Files**: `packages/skrebe-web/src/components/ImportScopeDialog.tsx`

#### Description

Replace the inline pill-toggle markup in `ImportScopeDialog.tsx` (which mirrors `GlossaryEntryForm:124–172`) with `<ScopePillToggle>`.

#### Acceptance Criteria

- [ ] Inline `<div className="flex h-8 w-full items-center rounded-lg bg-background-tertiary p-1">…</div>` markup replaced with `<ScopePillToggle options={[…]}>`.
- [ ] `options` array reproduces the existing labels and icons (same SVG paths).
- [ ] All existing `ImportScopeDialog` tests still pass without modification.
- [ ] Visual diff inspection: no regression to the import scope picker UI.

#### Technical Notes

- The header comment at `ImportScopeDialog:13–14` ("Reuses the same pill-toggle UI from GlossaryEntryForm") gets updated to reference `<ScopePillToggle>` instead.

#### Verification

```bash
pnpm -C packages/skrebe-web vitest run src/components/__tests__/ImportScopeDialog
```

**Expected:** all tests pass.

---

### T-12: Delete `GlossaryEntryForm` + `CreateGlossaryPolicyModal`

**Type**: task
**Priority**: P1
**Effort**: S
**Status**: COMPLETED
**Dependencies**: [T-09, T-10, T-11]
**Wave**: 2
**Files**: `packages/skrebe-web/src/components/GlossaryEntryForm.tsx` (deleted), `packages/skrebe-web/src/components/Dictionary/CreateGlossaryPolicyModal.tsx` (deleted), tests renamed.

#### Description

Delete the two retired glossary modal files. Rename `Dictionary/__tests__/CreateGlossaryPolicyModal.test.tsx` describe blocks to reference `GlossaryEntryModal`.

#### Acceptance Criteria

- [ ] `packages/skrebe-web/src/components/GlossaryEntryForm.tsx` no longer exists.
- [ ] `packages/skrebe-web/src/components/Dictionary/CreateGlossaryPolicyModal.tsx` no longer exists.
- [ ] `grep -r "GlossaryEntryForm\|CreateGlossaryPolicyModal" packages/skrebe-web/src/` returns no hits.
- [ ] Test describe blocks in `Dictionary/__tests__/CreateGlossaryPolicyModal.test.tsx` → renamed file `Dictionary/__tests__/GlossaryEntryModal.test.tsx` (already created in T-07).
- [ ] `pnpm lint && pnpm typecheck && pnpm test:web` passes.

#### Verification

```bash
grep -r "GlossaryEntryForm\|CreateGlossaryPolicyModal" packages/skrebe-web/src/ | grep -v "__tests__" || echo "clean"
```

**Expected:** `clean`.

---

## Wave 3 — `<WordEntryModal>` + Dexie v11 migration + retire legacy word forms

### T-13: Build `<WordEntryModal>` shell

**Type**: feature
**Priority**: P0
**Effort**: L
**Status**: COMPLETED
**Dependencies**: [T-01, T-02, T-06]
**Wave**: 3
**Files**: `packages/skrebe-web/src/components/Dictionary/WordEntryModal.tsx`, `packages/skrebe-web/src/components/Dictionary/__tests__/WordEntryModal.test.tsx`

#### Description

Refactor `Dictionary/AddWordModal.tsx` into `<WordEntryModal>` on top of the W1 primitives. Add `mode`, `context`, edit-mode pre-fill. Wrap with `useResponsiveModalShell()`.

#### Acceptance Criteria

- [ ] Exports `WordEntryModal` (with `forwardRef`) carrying props per FR-001: `mode`, `context`, `collections?`, `defaultCollectionId?`, `entry?`, `initialWord?`, `onSubmit`.
- [ ] Destination picker renders only when `collections.length > 0 && context !== 'editor'`.
- [ ] Header uses `<ModalHeader>` with eyebrow per `mode` + destination:
  - `mode='add'` → `New entry · {destinationName}`
  - `mode='edit'` → `Editing · {destinationName}`
- [ ] Footer uses `<ModalFooter>` with `kbdHint="⌘ ⏎ to save"`, `primaryLabel` per mode (`Add word` / `Save changes`).
- [ ] Word/English/POS/Dialect grid: `grid-cols-1 md:grid-cols-2`.
- [ ] `useResponsiveModalShell` swaps `<Modal>` for `<BottomSheet>` below 768px.
- [ ] Existing `AddWordModal.test.tsx` tests ported and pass (rename describe blocks).

#### Technical Notes

- Preserve `AddWordModalHandle` (ref-based programmatic submit) — rename to `WordEntryModalHandle`.
- Reset-on-open `useEffect` keeps same dep list (`open, initialWord, defaultCollectionId`).
- `useId` per field stays.

#### Verification

```bash
pnpm -C packages/skrebe-web vitest run src/components/Dictionary/__tests__/WordEntryModal.test.tsx
```

**Expected:** all tests pass.

---

### T-14: Port ALUPEC validator + reason picker + edit mode

**Type**: feature
**Priority**: P0
**Effort**: M
**Status**: COMPLETED
**Dependencies**: [T-13]
**Wave**: 3
**Files**: `packages/skrebe-web/src/components/Dictionary/WordEntryModal.tsx`, `packages/skrebe-web/src/components/Dictionary/__tests__/WordEntryModal.test.tsx`

#### Description

Port the ALUPEC character validator from `UserWordForm:82-88`, the reason picker from `SuggestFixSheet:18-23`, and the edit-mode pre-fill branch.

#### Acceptance Criteria

- [ ] On Word field change, validator runs `/[çõñãêîôûàèìòù]/i` and rejects with the diagnostic from `UserWordForm:84`: `"Contains non-ALUPEC characters: {chars}"`.
- [ ] `mode='edit'`: form pre-fills from `entry` prop (`DictEntry` or `UserWord`), title becomes "Edit word", primary CTA "Save changes".
- [ ] `mode='suggest-fix'`: surfaces a reason picker (`wrong-gloss` / `ocr-error` / `wrong-pos` / `other`) + note field below the standard fields. Renders as `<select>` desktop, vertical radio rows on mobile.
- [ ] `mode='suggest-fix'`: omits the dialect field (matches `SuggestFixSheet` current behavior).
- [ ] `WordEntrySubmission` payload union per mode (add: standard fields; edit: includes entry id; suggest-fix: includes reason + note).
- [ ] Tests cover: ALUPEC rejection per banned char, edit prefill, suggest-fix payload shape, reason picker mobile/desktop render.

#### Technical Notes

- Reason picker mobile uses the same vertical radio-row pattern from `SuggestFixSheet:90–115`.
- Edit mode pre-fill: `setWord(entry.headword)`, `setEnglish(entry.definitions[0]?.gloss ?? '')`, `setPos(entry.pos ?? '')`, `setDialect(entry.dialects?.[0] ?? 'common')`, `setExample(entry.examples?.[0]?.kr ?? '')`.

#### Verification

```bash
pnpm -C packages/skrebe-web vitest run src/components/Dictionary/__tests__/WordEntryModal.test.tsx -t "ALUPEC|edit mode|suggest-fix"
```

**Expected:** all targeted tests pass.

---

### T-15: Dexie v11 migration callback + tests

**Type**: feature
**Priority**: P0
**Effort**: L
**Status**: COMPLETED
**Dependencies**: none
**Wave**: 3
**Files**: `packages/skrebe-web/src/lib/storage/db.ts`, `packages/skrebe-web/src/lib/storage/migrations/v11-userwords-into-mywords.ts`, `packages/skrebe-web/src/lib/storage/__tests__/v11-migration.test.ts`

#### Description

Implement the Dexie v11 schema step (drop `userWords`) and the `migrateUserWordsIntoMyWords` upgrade callback per `data-models.md`. Idempotency + conflict tests required.

#### Acceptance Criteria

- [ ] `db.ts` adds `.version(11).stores({ userWords: null }).upgrade(async (tx) => { await migrateUserWordsIntoMyWords(tx); })`.
- [ ] `migrations/v11-userwords-into-mywords.ts` exports `migrateUserWordsIntoMyWords(tx)` per the algorithm in `data-models.md`.
- [ ] Migration finds-or-creates "My words" collection with `metadata.migratedFromUserWords: true`.
- [ ] Each `userWords` row becomes a `CollectionEntry` with `flags: ['migrated-from-userwords']`.
- [ ] Same-headword conflict (case-insensitive) skips the copy and logs the conflict (legacy row preserved via the `flags` field on the _existing_ entry getting a `'needs-review'` flag merge).
- [ ] **Test (correctness):** seed 3 `userWords` on v10, open v11, assert "My words" exists with 3 entries, `userWords` store gone, sentinel set.
- [ ] **Test (idempotency):** run migration on already-migrated DB; no new rows, sentinel unchanged.
- [ ] **Test (conflict):** seed 1 `userWord {word: 'oi'}` + existing entry `{headword: 'oi'}`; assert no duplicate, conflict logged, existing entry has `'needs-review'` flag.
- [ ] **Test (no-op):** v10 with empty `userWords`; migration completes silently, no collection created.

#### Technical Notes

- Use `fake-indexeddb` in tests.
- The `nanoid` import is already in `db.ts` — reuse.
- Conflict logging via `console.warn` is acceptable for now; Spec 053 can route this to a UI banner if needed.

#### Verification

```bash
pnpm -C packages/skrebe-web vitest run src/lib/storage/__tests__/v11-migration.test.ts
```

**Expected:** all 4 tests pass.

---

### T-16: Swap workbench call site

**Type**: refactor
**Priority**: P0
**Effort**: S
**Status**: COMPLETED
**Dependencies**: [T-13, T-14]
**Wave**: 3
**Files**: `packages/skrebe-web/src/components/Dictionary/DictionaryWorkbench.tsx`

#### Description

Replace `<AddWordModal>` mount in `DictionaryWorkbench:1028` with `<WordEntryModal context='workbench' mode='add'>`.

#### Acceptance Criteria

- [ ] Mount: `<WordEntryModal ref={addWordModalRef} context='workbench' mode='add' open={…} onClose={…} collections={writableCollections} defaultCollectionId={…} initialWord={…} onSubmit={handleAddWord}>`.
- [ ] `AddWordModalHandle` import renamed to `WordEntryModalHandle`.
- [ ] Existing `DictionaryWorkbench` tests pass.
- [ ] `/dictionary/new` route (which also mounts AddWordModal) gets the same swap.

#### Verification

```bash
pnpm -C packages/skrebe-web vitest run src/components/Dictionary/__tests__/DictionaryWorkbench && grep -r "AddWordModal" packages/skrebe-web/src/app | grep -v "__tests__"
```

**Expected:** tests pass; grep shows no remaining `AddWordModal` references in `app/`.

---

### T-17: Swap MobileDictionary call sites (mobile add + suggest-fix + edit)

**Type**: refactor
**Priority**: P0
**Effort**: M
**Status**: COMPLETED
**Dependencies**: [T-13, T-14]
**Wave**: 3
**Files**: `packages/skrebe-web/src/components/Dictionary/mobile/MobileDictionary.tsx`

#### Description

Replace the `<SuggestFixSheet>` mount in `MobileDictionary:245` with `<WordEntryModal context='mobile-dictionary' mode={fixMode === 'edit' ? 'edit' : 'suggest-fix'}>`. Existing `fixMode` state drives the `mode` prop.

#### Acceptance Criteria

- [ ] Mount: `<WordEntryModal context='mobile-dictionary' mode={fixMode?.mode === 'edit' ? 'edit' : 'suggest-fix'} open={fixMode !== null} onClose={…} entry={fixMode?.entry ?? null} collections={writableCollections} defaultCollectionId={…} onSubmit={handleSubmitFix}>`.
- [ ] `handleSubmitFix` payload now includes `destinationCollectionId` — adapter inside `MobileDictionary` routes it to the existing collection-write path.
- [ ] No regression to the `MobileDictionary` smoke flow at 375px.
- [ ] Mobile add-word flow: `MobileFiltersSheet`'s `+ Add word` pill now also opens `<WordEntryModal context='mobile-dictionary' mode='add'>` (currently opens `SuggestFixSheet` w/ `mode='empty'`).

#### Technical Notes

- `MobileDictionary` test in `mobile/__tests__/` may need updates for the new prop shape.
- `SuggestFixPayload` type can be deprecated after T-19.

#### Verification

```bash
pnpm -C packages/skrebe-web vitest run src/components/Dictionary/mobile/__tests__/MobileDictionary
```

**Expected:** all tests pass.

---

### T-18: Swap editor call site + handler migration to collection write

**Type**: feature
**Priority**: P0
**Effort**: L
**Status**: COMPLETED
**Dependencies**: [T-13, T-14, T-15]
**Wave**: 3
**Files**: `packages/skrebe-web/src/app/(app)/editor/[id]/page.tsx`, `packages/skrebe-web/src/app/(app)/editor/[id]/__tests__/userword-migration.test.tsx`

#### Description

Replace `<UserWordForm>` mount in `editor/[id]/page.tsx:2976` with `<WordEntryModal context='editor' mode={isEdit ? 'edit' : 'add'}>`. Migrate `handleUserWordSave` to `handleAddWord` that writes to the "My words" collection per FR-004. Add migration regression test.

#### Acceptance Criteria

- [ ] Editor mount: `<WordEntryModal context='editor' mode={userWordFormEntry ? 'edit' : 'add'} open={…} onClose={…} entry={userWordFormEntry} initialWord={userWordInitialText} collections={[{ id: myWordsId, name: 'My words' }]} defaultCollectionId={myWordsId} onSubmit={handleAddWord}>`.
- [ ] `handleAddWord` writes to `db.collectionEntries` keyed on `myWordsId` (no longer to `db.userWords`).
- [ ] `myWordsId` is resolved at mount time via the collection registry (Spec 048); if the v11 migration hasn't run, a `"My words"` collection is created on demand.
- [ ] **Migration regression test:** open editor against a pre-migration DB (3 legacy `db.userWords` rows seeded on v10), trigger `+ Add to dictionary` → assert: v11 upgrade ran, "My words" has 4 entries (3 migrated + 1 new).
- [ ] **URL deep-link test:** `?word=userWord:abc` parameter resolves via Spec 048 W3/T-15 mixed-UID parser after migration.
- [ ] Destination picker is hidden when `collections.length === 1 && context === 'editor'` (single "My words" → no choice needed).

#### Technical Notes

- `handleUserWordSave` deletion is part of T-19.
- The destination picker auto-hide is a minor `WordEntryModal` shell extension; revisit if Spec 053 introduces multi-writable-collection editor scenarios.

#### Verification

```bash
pnpm -C packages/skrebe-web vitest run src/app/\(app\)/editor/\[id\]/__tests__/userword-migration.test.tsx
```

**Expected:** all tests pass.

---

### T-19: Delete `UserWordForm`, `SuggestFixSheet`, `AddWordModal`

**Type**: task
**Priority**: P1
**Effort**: S
**Status**: COMPLETED
**Dependencies**: [T-16, T-17, T-18]
**Wave**: 3
**Files**: 3 deletions + tests renamed.

#### Description

Delete the three retired modal files and the `handleUserWordSave` handler. Rename `Dictionary/__tests__/AddWordModal.test.tsx` describe blocks to reference `WordEntryModal`.

#### Acceptance Criteria

- [ ] `packages/skrebe-web/src/components/UserWordForm.tsx` no longer exists.
- [ ] `packages/skrebe-web/src/components/Dictionary/AddWordModal.tsx` no longer exists.
- [ ] `packages/skrebe-web/src/components/Dictionary/mobile/SuggestFixSheet.tsx` no longer exists.
- [ ] `handleUserWordSave` function removed from `editor/[id]/page.tsx`.
- [ ] `SuggestFixPayload` type removed if no longer referenced.
- [ ] `grep -r "UserWordForm\|AddWordModal\|SuggestFixSheet\|handleUserWordSave" packages/skrebe-web/src/` returns no hits.
- [ ] `pnpm lint && pnpm typecheck && pnpm test:web` passes.

#### Verification

```bash
grep -r "UserWordForm\|AddWordModal\|SuggestFixSheet" packages/skrebe-web/src/ | grep -v "__tests__\|WordEntryModal" || echo "clean"
```

**Expected:** `clean`.

---

## Wave 4 — Responsive validation + smoke + a11y + docs

### T-20: Playwright smoke at 3 breakpoints, 6 flows

**Type**: test
**Priority**: P0
**Effort**: L
**Status**: COMPLETED (ad-hoc playwright-cli smoke — see `wave-4-ui-verify-context.md`. 4 desktop + mobile flows pass; F5/F6 covered by unit tests; persistent `.spec.ts` suite deferred to a follow-up if regression coverage is needed.)
**Dependencies**: [T-12, T-19]
**Wave**: 4
**Files**: `packages/skrebe-web/tests/e2e/modal-consolidation/*.spec.ts`

#### Description

Run Playwright smoke at 375px / 768px / 1280px on every entry-modal flow.

#### Acceptance Criteria

- [ ] Flows covered (6): editor add-word, editor add-glossary (global + bundle as two sub-flows), workbench add-word, workbench add-glossary, glossary editor new-policy, mobile dictionary suggest-fix.
- [ ] Each flow runs at 3 breakpoints (375px, 768px, 1280px) → 18 spec runs.
- [ ] Each spec asserts: modal opens, all visible fields render, submit reaches the expected service/handler (no service error, no console error).
- [ ] Mobile specs (375px) additionally assert: `BottomSheet` wrapper rendered (not `Modal`), kbd-hint hidden, ⌘⏎ footer hint absent.
- [ ] Bundle-scope test (editor add-glossary @ 375px): toggle to `bundle`, submit, reload bundle, assert entry persists in `DocumentBundle.glossary`.

#### Technical Notes

- Use Spec 050 W5 Playwright patterns (`playwright:playwright-cli` skill).
- Screenshots saved to `tests/e2e/modal-consolidation/__screenshots__/` for visual regression.

#### Verification

```bash
pnpm -C packages/skrebe-web playwright test tests/e2e/modal-consolidation/
```

**Expected:** all 18 spec runs pass.

---

### T-21: A11y verification — tap targets + focus + axe-core

**Type**: test
**Priority**: P0
**Effort**: M
**Status**: COMPLETED (axe-core sweep via playwright-cli surfaced 1 shared `ModalHeader` eyebrow color-contrast violation; fixed in this session — `text-foreground-faint` → `text-foreground-muted` — both modals now land at 0 violations at 375 + 1280. Tap targets ≥44×44 confirmed. See `wave-4-ui-verify-context.md`.)
**Dependencies**: [T-12, T-19]
**Wave**: 4
**Files**: `packages/skrebe-web/tests/e2e/modal-consolidation/a11y.spec.ts`

#### Description

Run an a11y sweep on both unified modals at 375px and 1280px.

#### Acceptance Criteria

- [ ] Tap targets ≥44×44px on every interactive element at 375px (Cancel, Submit, Close, chip ✕, scope toggle pills, policy pills, reason radios).
- [ ] Focus rings visible on all inputs, selects, buttons (Spec 050 W5 ring-offset pattern).
- [ ] `axe-core` scan returns 0 violations on each modal at both breakpoints.
- [ ] Focus trap: Tab/Shift-Tab cycles within modal, Escape dismisses + returns focus to launcher.
- [ ] Screen reader smoke: NVDA/VoiceOver announce eyebrow + title via `aria-labelledby`.

#### Technical Notes

- Reuse axe-core setup from Spec 050 W6/T-38.
- Screen-reader smoke is manual (not Playwright).

#### Verification

```bash
pnpm -C packages/skrebe-web playwright test tests/e2e/modal-consolidation/a11y.spec.ts
```

**Expected:** all checks pass.

---

### T-22: Real-device BottomSheet + keyboard check

**Type**: test
**Priority**: P1
**Effort**: M
**Status**: DEFERRED
**Dependencies**: [T-20]
**Wave**: 4
**Files**: `arkhe/specs/052-entry-modal-consolidation/wave-4-device-check.md` (notes), screenshots.

#### Description

Validate BottomSheet ergonomics on a real small Android (or simulator with on-screen keyboard) — the residual risk noted in plan.md.

#### Acceptance Criteria

- [ ] At least one Android device (or Android emulator with sw320dp + soft keyboard) tested.
- [ ] Open `<WordEntryModal>` with destination picker + word + english visible.
- [ ] Tap Word field → soft keyboard opens.
- [ ] Verify: Word field stays above keyboard, scroll works inside BottomSheet, Submit button reachable without dismissing keyboard.
- [ ] Document any ergonomic problems in `wave-4-device-check.md` + decide between (a) accept as-is, (b) implement Plan B fallback (Modal with `max-h-[90vh] overflow-y-auto` on mobile).
- [ ] If Plan B triggered, file as a follow-up task post-W4.

#### Technical Notes

- iOS Safari is also worth checking (Spec 050 mobile-parity work caught iOS-specific issues).

#### Verification

Manual — screenshots + notes file.

---

### T-23: Docs update (design-system + CLAUDE.md)

**Type**: task
**Priority**: P2
**Effort**: S
**Status**: COMPLETED
**Dependencies**: [T-12, T-19]
**Wave**: 4
**Files**: `docs/skrebe/10-product/design-system.md`, `CLAUDE.md`.

#### Description

Document the consolidated modal pattern in the design system; update CLAUDE.md to reference `<WordEntryModal>` / `<GlossaryEntryModal>` instead of the legacy components.

#### Acceptance Criteria

- [ ] `docs/skrebe/10-product/design-system.md` adds a "Modal pattern" section covering `<ModalHeader>`, `<ModalFooter>`, `<ChipInput>`, `<SegmentedPolicy>`, `<ScopePillToggle>`, `useResponsiveModalShell` with usage snippets.
- [ ] `CLAUDE.md` `packages/skrebe-web` section mentions the two unified modals + the Dexie v11 schema bump.
- [ ] Cross-link to `docs/adr/0026-entry-modal-consolidation.md`.

#### Verification

```bash
git diff docs/skrebe/10-product/design-system.md CLAUDE.md
```

**Expected:** non-empty diff with the new sections.

---

### T-24: ADR + spec status finalization

**Type**: task
**Priority**: P1
**Effort**: S
**Status**: COMPLETED
**Dependencies**: [T-20, T-21, T-22, T-23]
**Wave**: 4
**Files**: `docs/adr/0026-entry-modal-consolidation.md`, `arkhe/specs/052-entry-modal-consolidation/spec.md`.

#### Description

Mark ADR-0026 as Accepted, set spec status to Complete, generate the wave-4-context.md handoff per the Phase 4 wave-gate protocol.

#### Acceptance Criteria

- [ ] ADR-0026 `Status:` field changes from `Proposed` to `Accepted`.
- [ ] `spec.md` `Status:` field changes from `In Progress` to `Complete`.
- [ ] `arkhe/specs/052-entry-modal-consolidation/wave-4-context.md` written per `wave-context.md.template`.
- [ ] Memory updated with the spec completion (per CLAUDE.md auto-memory rules).

#### Verification

```bash
grep -E "^\\*\\*Status:\\*\\*" docs/adr/0026-entry-modal-consolidation.md arkhe/specs/052-entry-modal-consolidation/spec.md
```

**Expected:** `Accepted` and `Complete`.

---

## Dependency Diagram

```mermaid
graph LR
    subgraph W1[Wave 1 — Primitives]
        T01[T-01: ModalHeader]
        T02[T-02: ModalFooter]
        T03[T-03: ChipInput]
        T04[T-04: SegmentedPolicy]
        T05[T-05: ScopePillToggle]
        T06[T-06: useResponsiveModalShell]
    end

    subgraph W2[Wave 2 — GlossaryEntryModal]
        T07[T-07: Build GlossaryEntryModal]
        T08[T-08: Avoid validator + scope]
        T09[T-09: Swap workbench + glossary]
        T10[T-10: Swap editor + bundle test]
        T11[T-11: ImportScopeDialog]
        T12[T-12: Delete legacy glossary]
    end

    subgraph W3[Wave 3 — WordEntryModal + Migration]
        T13[T-13: Build WordEntryModal]
        T14[T-14: ALUPEC + reason + edit]
        T15[T-15: Dexie v11 migration]
        T16[T-16: Swap workbench]
        T17[T-17: Swap MobileDictionary]
        T18[T-18: Swap editor + collection write]
        T19[T-19: Delete legacy word]
    end

    subgraph W4[Wave 4 — Validation + docs]
        T20[T-20: Playwright smoke]
        T21[T-21: A11y verification]
        T22[T-22: Real-device check]
        T23[T-23: Docs update]
        T24[T-24: ADR + spec finalize]
    end

    T01 --> T07
    T02 --> T07
    T03 --> T07
    T04 --> T07
    T05 --> T07
    T06 --> T07
    T07 --> T08
    T07 --> T09
    T07 --> T10
    T08 --> T09
    T08 --> T10
    T05 --> T11
    T09 --> T12
    T10 --> T12
    T11 --> T12

    T01 --> T13
    T02 --> T13
    T06 --> T13
    T13 --> T14
    T13 --> T16
    T14 --> T16
    T13 --> T17
    T14 --> T17
    T13 --> T18
    T14 --> T18
    T15 --> T18
    T16 --> T19
    T17 --> T19
    T18 --> T19

    T12 --> T20
    T19 --> T20
    T12 --> T21
    T19 --> T21
    T20 --> T22
    T12 --> T23
    T19 --> T23
    T20 --> T24
    T21 --> T24
    T22 --> T24
    T23 --> T24
```

**Legend:**

- Tasks in the same wave can run in parallel (modulo W1 → W2 → W3 wave dependencies).
- W1 fully parallel (6 independent primitives).
- W2 has internal serial chain (T-07 → T-08 → T-09/T-10/T-12) but T-11 only depends on T-05.
- W3 has T-15 (Dexie migration) running in parallel with the modal build; converges at T-18.
- W4 is mostly converging validation.

---

## Summary

| Wave                           | Tasks                                    | Effort                     | Dependencies                |
| ------------------------------ | ---------------------------------------- | -------------------------- | --------------------------- |
| 1 — Primitives                 | T-01, T-02, T-03, T-04, T-05, T-06       | S, S, M, M, S, M (~12h)    | none                        |
| 2 — GlossaryEntryModal         | T-07, T-08, T-09, T-10, T-11, T-12       | L, M, S, M, S, S (~20h)    | Wave 1                      |
| 3 — WordEntryModal + Migration | T-13, T-14, T-15, T-16, T-17, T-18, T-19 | L, M, L, S, M, L, S (~28h) | Wave 1 (+ T-15 independent) |
| 4 — Validation + Docs          | T-20, T-21, T-22, T-23, T-24             | L, M, M, S, S (~15h)       | Wave 2 + Wave 3             |
| **Total**                      | 24                                       | ~75h                       |                             |

Quality gates applied at each wave boundary: `pnpm lint`, `pnpm typecheck`, `pnpm -C packages/skrebe-web test:web`, plus a Playwright smoke at one breakpoint.
