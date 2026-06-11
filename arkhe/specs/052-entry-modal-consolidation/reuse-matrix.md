# Entry Modal Consolidation — Component Reuse Matrix

**Spec:** 052-entry-modal-consolidation
**Analysis Date:** 2026-06-09
**Source:** Derived from `docs/skrebe/30-research/modal-consolidation-audit.md` §1–§4

---

## Summary

| Decision | Count | Components                                                                                                                             |
| -------- | ----- | -------------------------------------------------------------------------------------------------------------------------------------- |
| REUSE    | 2     | `ui/Modal`, `ui/BottomSheet`                                                                                                           |
| ENHANCE  | 4     | `Dictionary/AddWordModal`, `Dictionary/CreateGlossaryPolicyModal`, `ImportScopeDialog`, `editor/[id]/page.tsx` (call sites + handlers) |
| EXTRACT  | 6     | `ModalHeader`, `ModalFooter`, `ChipInput`, `SegmentedPolicy`, `ScopePillToggle`, `useResponsiveModalShell`                             |
| RETIRE   | 3     | `UserWordForm`, `GlossaryEntryForm`, `SuggestFixSheet`                                                                                 |
| CREATE   | 2     | `<WordEntryModal>`, `<GlossaryEntryModal>` (built from extracted primitives + ENHANCEd Dictionary modals)                              |

---

## REUSE — Use Existing As-Is

### `components/ui/Modal.tsx`

**Location:** `packages/skrebe-web/src/components/ui/Modal.tsx` (149 LOC)
**Current purpose:** Generic modal shell (backdrop + Escape + a11y). Built in Spec 047 T-01.
**Why reuse:** Already does everything the unified modals need at desktop sizes. Both AddWordModal and CreateGlossaryPolicyModal already build on it. No changes required.

### `components/ui/BottomSheet.tsx`

**Location:** `packages/skrebe-web/src/components/ui/BottomSheet.tsx` (157 LOC)
**Current purpose:** Mobile bottom sheet with snap points; used by `ProposalSheet` (Spec 050) and `MobileFiltersSheet`.
**Why reuse:** Proven mobile primitive. Unified responsive shell wraps this below 768px.

---

## ENHANCE — Extend Existing

### `Dictionary/AddWordModal.tsx` → `<WordEntryModal>`

**Location:** `packages/skrebe-web/src/components/Dictionary/AddWordModal.tsx` (351 LOC, Spec 048 T-23)
**Current purpose:** Add-word from workbench toolbar / no-results CTA / `/dictionary/new`. Eyebrow, collection picker, ⌘⏎, "Needs review" banner.
**Enhancement needed:** Generalize to cover editor + mobile contexts and absorb edit/suggest-fix flows.
**Why enhance (not create):** The chrome is the canonical UI; cheaper to add `mode`/`context` props than to rebuild.

**Proposed changes:**

- Add `mode: 'add' | 'edit' | 'suggest-fix'` and `context: 'editor' | 'workbench' | 'mobile-dictionary'` props.
- Render destination picker only when `collections.length > 0 && context !== 'editor'`.
- Edit mode: pre-fill from `entry`, swap title to "Edit word", primary CTA to "Save changes".
- Suggest-fix mode: surface reason picker (`wrong-gloss` / `ocr-error` / `wrong-pos` / `other`) + note field.
- Port ALUPEC char validation from `UserWordForm` (`/[çõñãêîôûàèìòù]/i`).
- Standardize free-text on `notes` (multi-line) + optional single-line `example`.
- Wrap with `useResponsiveModalShell()` for mobile BottomSheet path.
- Replace `grid-cols-2` with `grid-cols-1 md:grid-cols-2` on Word/English/POS/Dialect.

### `Dictionary/CreateGlossaryPolicyModal.tsx` → `<GlossaryEntryModal>`

**Location:** `packages/skrebe-web/src/components/Dictionary/CreateGlossaryPolicyModal.tsx` (534 LOC, Spec 049 T-17)
**Current purpose:** Create global glossary policy from a dictionary entry. Chip input, segmented policy w/ semantic colors, duplicate guard, eyebrow.
**Enhancement needed:** Cover editor + glossary-editor contexts, support edit + per-document scope.
**Why enhance (not create):** Chip input + segmented control + duplicate guard are the canonical patterns.

**Proposed changes:**

- Add `mode: 'add' | 'edit' | 'from-dictionary'` and `context: 'editor' | 'dictionary' | 'glossary'` props.
- Add `showScopeToggle?: boolean` (true only when `context='editor'`) using the extracted `<ScopePillToggle>`.
- Carry forward `bundle` scope through `handleScopedGlossarySave` — **live behavior, regression risk noted**.
- Add `mode='edit'` branch with pre-fill from existing entry.
- Port avoid-policy → optional source validator from `GlossaryEntryForm:79`.
- Swap single-line `notes` input → multi-line textarea (`notes`); `context` stays single-line.
- Wrap with `useResponsiveModalShell()`.
- Mobile: collapse Context/Notes grid to single column; segmented policy → `grid-cols-3 w-full`; chip-input affordance `order-last`.

### `ImportScopeDialog.tsx`

**Location:** `packages/skrebe-web/src/components/ImportScopeDialog.tsx`
**Current purpose:** Scope picker for imports; today re-implements the `global/bundle` pill markup inline from `GlossaryEntryForm`.
**Enhancement needed:** Replace inline pill markup with the extracted `<ScopePillToggle>` primitive.
**Why enhance:** Closes the third copy of the pill toggle; no behavioral change.

### `editor/[id]/page.tsx`

**Location:** `packages/skrebe-web/src/app/(app)/editor/[id]/page.tsx:2947`, `2976`
**Current purpose:** Hosts `<GlossaryEntryForm>` and `<UserWordForm>` for in-editor add/edit. Owns `handleScopedGlossarySave` (the only writer to `DocumentBundle.glossary`) and `handleUserWordSave` (writes legacy `db.userWords`).
**Enhancement needed:** Swap to unified modals; resolve editor `+ Add` data path per audit §6.1.
**Why enhance (not create):** Page already owns the bundle-scope handler; only the modal mount + the user-word write path change.

**Proposed changes:**

- Replace `<GlossaryEntryForm>` mount with `<GlossaryEntryModal context='editor' showScopeToggle initialScope={…}>`; `handleScopedGlossarySave` signature preserved.
- Replace `<UserWordForm>` mount with `<WordEntryModal context='editor' mode='add'>`.
- Decision §6.1 (per audit): migrate `db.userWords` writes to the collection model. Editor defaults destination to a "My words" collection.

---

## EXTRACT — New Shared Primitives (`components/ui/`)

### `ui/ModalHeader.tsx`

**Pulled from:** `AddWordModal:163–195` + `CreateGlossaryPolicyModal:237–289`.
**Shape:** `<ModalHeader eyebrow title icon? onClose titleId />`
**Responsibility:** Eyebrow + title block + close button. Hides leading icon below `md:` breakpoint.

### `ui/ModalFooter.tsx`

**Pulled from:** `AddWordModal:289–312` + `CreateGlossaryPolicyModal:507–530`.
**Shape:** `<ModalFooter kbdHint primaryLabel onCancel onSubmit submitting disabled />`
**Responsibility:** `⌘⏎` hint (hidden on mobile) + Cancel + Submit; submit-disabled styling.

### `ui/ChipInput.tsx`

**Pulled from:** `CreateGlossaryPolicyModal:351–402` (handleChipKeyDown, commitChip, chip render).
**Shape:** `<ChipInput value onChange placeholder draftPlaceholder onCommit />`
**Responsibility:** Enter/comma commit, Backspace pop, blur-commit, click ✕ remove. Generic over string chips.

### `ui/SegmentedPolicy.tsx`

**Pulled from:** `CreateGlossaryPolicyModal:405–452` (POLICY_VAR token map + active-state CSS vars).
**Shape:** `<SegmentedPolicy value onChange policies />`
**Responsibility:** Segmented control with semantic CSS-var tinting (must=success / should=warning / avoid=destructive). Mobile-collapses to `grid-cols-3 w-full`.

### `ui/ScopePillToggle.tsx`

**Pulled from:** `GlossaryEntryForm:124–172`.
**Shape:** `<ScopePillToggle value onChange options />`
**Responsibility:** Two-pill toggle with icons + labels. Generic over option pairs (used today for `global`/`bundle` and by `ImportScopeDialog`).

### `ui/useResponsiveModalShell.ts`

**Shape:** `useResponsiveModalShell({ mobileBreakpoint?: number }): { Shell, isMobile }`
**Responsibility:** Returns `<Modal>` above breakpoint, `<BottomSheet snap={[0.9]}>` below. Exposes `isMobile` so children can branch chrome (hide kbd hint, swap grid columns, etc.).

---

## RETIRE — Delete After Migration

### `components/UserWordForm.tsx` (273 LOC)

**Replaced by:** `<WordEntryModal context='editor' mode='add' | 'edit'>`.
**Last caller:** `editor/[id]/page.tsx:2976`.
**Capabilities preserved in unified modal:** ALUPEC char validation, edit mode (same component title swap), multi-line notes, dialect radio with descriptions (carried into the responsive grid).

### `components/GlossaryEntryForm.tsx` (313 LOC)

**Replaced by:** `<GlossaryEntryModal context='editor' showScopeToggle>`.
**Last caller:** `editor/[id]/page.tsx:2947`.
**Capabilities preserved in unified modal:** `global`/`bundle` scope (via `showScopeToggle`), avoid-policy → optional source validator, multi-line notes textarea, pre-fill from editor selection.

### `Dictionary/mobile/SuggestFixSheet.tsx` (266 LOC)

**Replaced by:** `<WordEntryModal context='mobile-dictionary' mode='suggest-fix' | 'edit'>`.
**Last caller:** `Dictionary/mobile/MobileDictionary.tsx:245`.
**Capabilities preserved in unified modal:** Reason picker (`wrong-gloss` / `ocr-error` / `wrong-pos` / `other`), edit mode, note field. Mobile users now also gain destination picker + eyebrow context (currently desktop-only).

---

## CREATE — New Unified Modals

### `<WordEntryModal>`

**Why new (vs in-place rename):** Two source modals fold into one; the public surface (mode + context + collections + entry) is new even though the chrome is reused.
**Similar components considered:**

- `Dictionary/AddWordModal` — ENHANCED into this; not "new" per se but the export name changes.
  **Proposed design:** See audit §5.3 prop shape. Body adapts: destination picker conditional; word/english/pos/dialect grid; example sentence (add only); reason picker (suggest-fix only); ALUPEC validation; ⌘⏎ submit.

### `<GlossaryEntryModal>`

**Why new:** Two source modals fold into one; the scope toggle + mode props are new.
**Similar components considered:**

- `Dictionary/CreateGlossaryPolicyModal` — ENHANCED into this; chrome unchanged, props expanded.
  **Proposed design:** See audit §5.4 prop shape. Body: source + duplicate-guard banner; chip-input targets; segmented policy; context + notes; optional scope toggle (editor only); info card; ⌘⏎ submit.

---

## Integration Points

| Existing Component                                         | Integration Type                                                    | Notes                                                                                                                                                                                                                |
| ---------------------------------------------------------- | ------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Dictionary/DictionaryWorkbench.tsx`                       | Calls `<AddWordModal>` (1028), `<CreateGlossaryPolicyModal>` (1052) | Swap to `<WordEntryModal context='workbench'>` and `<GlossaryEntryModal context='dictionary'>`. Behavior unchanged.                                                                                                  |
| `Glossary/GlossaryEditor.tsx`                              | Calls `<CreateGlossaryPolicyModal>` (333)                           | Swap to `<GlossaryEntryModal context='glossary'>`.                                                                                                                                                                   |
| `Dictionary/mobile/MobileDictionary.tsx`                   | Calls `<SuggestFixSheet>` (245)                                     | Swap to `<WordEntryModal context='mobile-dictionary' mode='suggest-fix' \| 'edit'>`. Reason picker stays; gains destination + eyebrow.                                                                               |
| `editor/[id]/page.tsx`                                     | Calls `<GlossaryEntryForm>` (2947), `<UserWordForm>` (2976)         | Swap to `<GlossaryEntryModal context='editor' showScopeToggle>` and `<WordEntryModal context='editor'>`. `handleScopedGlossarySave` signature preserved; `handleUserWordSave` migrates to collection write per §6.1. |
| `ImportScopeDialog.tsx`                                    | Re-implements pill toggle                                           | Replace inline markup with `<ScopePillToggle>`.                                                                                                                                                                      |
| `db.userWords` table (Dexie)                               | Editor's `handleUserWordSave` writes here                           | Per audit §6.1 recommendation: one-time migration into a "My words" `Collection` + drop the table after a release.                                                                                                   |
| `DocumentBundle.glossary` (per-doc)                        | `handleScopedGlossarySave` writes here when scope=`bundle`          | Preserved. Wave-2 needs round-trip regression test.                                                                                                                                                                  |
| `lib/dictionary-constants.ts`                              | Source of `POS_OPTIONS`, `DIALECT_OPTIONS`                          | Already shared; consolidation moves the last copies (`UserWordForm:17–46`) onto this.                                                                                                                                |
| `lib/storage/global-glossary.ts` (`GlobalGlossaryService`) | `CreateGlossaryPolicyModal` writes here                             | Still the write target for `scope='global'`; `bundle` scope routes through editor handler instead.                                                                                                                   |
| `useWorkbenchShortcuts`                                    | Already wires ⌘⏎ in workbench                                       | Both unified modals carry the ⌘⏎ contract; no change needed.                                                                                                                                                         |
