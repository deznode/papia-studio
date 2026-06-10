# Entry Modal Consolidation Specification

**Spec ID:** 052-entry-modal-consolidation
**Status:** Complete
**Created:** 2026-06-09
**Completed:** 2026-06-09
**Source audit:** `docs/skrebe/30-research/modal-consolidation-audit.md` (decisions locked in §5, open question resolved in §6.1)

---

## Summary

Five modal surfaces (~1,737 LOC) today handle variants of "add a word" or "add a glossary entry" across the editor, the dictionary workbench, the glossary editor, and the mobile dictionary. The Spec-048/049 Dictionary modals (`AddWordModal`, `CreateGlossaryPolicyModal`) carry the canonical chrome (Modal shell, eyebrow, ⌘⏎, chip input, semantic policy chips, duplicate guard) but only ship to the workbench/glossary; the editor still uses pre-Spec-048 bespoke forms (`UserWordForm`, `GlossaryEntryForm`); mobile uses a parallel codepath (`SuggestFixSheet`).

Consolidate to **two unified modals** (`<WordEntryModal>`, `<GlossaryEntryModal>`) built on the existing `Modal`/`BottomSheet` primitives plus six new shared `components/ui/` primitives (`ModalHeader`, `ModalFooter`, `ChipInput`, `SegmentedPolicy`, `ScopePillToggle`, `useResponsiveModalShell`). Net delete ~600–800 LOC. Mobile gains the canonical chrome via a responsive shell that swaps `Modal` for `BottomSheet 90%` below 768px. Editor `+ Add to dictionary` migrates from the legacy `db.userWords` table onto the Spec-048 collection model.

---

## Visual Direction

**Source:** Existing design reference at `docs/skrebe/30-research/modal-consolidation-audit.md` (audit-driven; no Stitch or prototype gallery).

**Direction:** Dictionary modals win as canonical chrome. Specifically:

- 560px desktop width, `ui/Modal` shell, rounded-[10px], subtle elevation shadow.
- Eyebrow uses `tracking-[0.18em] uppercase` at 10–10.5px with the destination/source dictionary entry as the right-hand label.
- Footer carries `⌘⏎` `<kbd>` hint on desktop, hidden on mobile.
- Chip input for glossary targets (Enter/comma commit, Backspace pop, click ✕ remove).
- Segmented policy control with semantic CSS-var tinting (`must=success`, `should=warning`, `avoid=destructive`) — matches `PolicyChip` token contract used in `EntryDetail`.
- Duplicate-guard banner (warning-tinted, `border-l-[3px]`) with deep-link to existing entry.
- "Saves to global glossary"/"Needs review" info card (`border-l-[2px] border-primary`).
- Mobile (≤768px): `BottomSheet snap={[0.9]}`, single-column grids, tap targets ≥44px, eyebrow icon dropped, ⌘⏎ hint hidden.

All chrome already shipping in `Dictionary/AddWordModal.tsx` and `Dictionary/CreateGlossaryPolicyModal.tsx` — see audit §3 for the line-level component map.

---

## Functional Requirements

### FR-001: Unified word-entry modal

**Description:** A single `<WordEntryModal>` component handles add, edit, and suggest-fix flows across the editor, workbench, and mobile dictionary contexts. Built by enhancing `Dictionary/AddWordModal.tsx`.

**Acceptance Criteria:**

- [ ] Component exports `WordEntryModal` with `mode: 'add' | 'edit' | 'suggest-fix'` and `context: 'editor' | 'workbench' | 'mobile-dictionary'` props.
- [ ] Destination collection picker renders only when `collections.length > 0 && context !== 'editor'`.
- [ ] `mode='add'`: title "Add a word", primary CTA "Add word".
- [ ] `mode='edit'`: title "Edit word", primary CTA "Save changes", form pre-fills from the `entry` prop (`DictEntry` or `UserWord`).
- [ ] `mode='suggest-fix'`: surfaces a reason picker (`wrong-gloss` / `ocr-error` / `wrong-pos` / `other`) + note field below the standard fields.
- [ ] ALUPEC character validation on the Word field rejects `[çõñãêîôûàèìòù]` (case-insensitive) before submit, with the same diagnostic message as `UserWordForm:84`.
- [ ] Free-text fields standardized: required-optional `notes` (multi-line textarea), optional `example` (single-line input). The legacy `note` field name does not appear in the public API.
- [ ] `⌘⏎` submits the form from any input. Hardware-keyboard `Enter` inside the chip input still commits a chip rather than submitting.
- [ ] `Escape` dismisses via the underlying `Modal` shell.
- [ ] Replaces all current `<AddWordModal>` and `<UserWordForm>` mount sites; replaces `<SuggestFixSheet>` on mobile with `context='mobile-dictionary'`.

### FR-002: Unified glossary-entry modal

**Description:** A single `<GlossaryEntryModal>` component handles add, edit, and from-dictionary flows across the editor, dictionary workbench, and glossary editor contexts. Built by enhancing `Dictionary/CreateGlossaryPolicyModal.tsx`.

**Acceptance Criteria:**

- [ ] Component exports `GlossaryEntryModal` with `mode: 'add' | 'edit' | 'from-dictionary'` and `context: 'editor' | 'dictionary' | 'glossary'` props.
- [ ] `mode='from-dictionary'`: eyebrow renders `From '{headword}' · {dialect}` (current `CreateGlossaryPolicyModal` behavior preserved).
- [ ] `mode='edit'`: title "Edit glossary entry", primary CTA "Save changes", form pre-fills from `existingGlossary.find(e => e.id === editingId)`.
- [ ] `mode='add'` (workbench/glossary): plain title "Add glossary entry".
- [ ] Chip input handles targets — Enter/comma commits, Backspace at empty draft pops the last chip, click ✕ removes, blur commits.
- [ ] Segmented policy control retains semantic CSS-var tinting (must=success, should=warning, avoid=destructive).
- [ ] Duplicate guard: case-insensitive `source.trim()` lookup against `existingGlossary`. When matched, the warning banner renders with deep-link to `/glossary?selectedId={existing.id}`.
- [ ] Avoid-policy → optional source: when `policy === 'avoid'`, the validator allows empty `source.trim()` (port from `GlossaryEntryForm:79`).
- [ ] `notes` is multi-line textarea (≥2 rows), `context` stays single-line input (matches current data model field separation).
- [ ] `⌘⏎` submits from any field; chip-input Enter commits chip; Escape dismisses.

### FR-003: Editor-only `bundle` glossary scope

**Description:** The per-document glossary scope (live behavior in `handleScopedGlossarySave`) is preserved as an editor-only affordance on `<GlossaryEntryModal>`.

**Acceptance Criteria:**

- [ ] `<GlossaryEntryModal>` accepts `showScopeToggle?: boolean` (default `false`).
- [ ] When `context='editor' && showScopeToggle === true`, the modal renders the extracted `<ScopePillToggle>` above the form fields with `global` / `bundle` options matching the current `GlossaryEntryForm:124–172` markup.
- [ ] When `showScopeToggle` is `false` (workbench, glossary editor), the modal always writes `scope='global'` via `GlobalGlossaryService.create()` — current `CreateGlossaryPolicyModal` behavior unchanged.
- [ ] `onSubmit` callback signature: `(entry: GlossaryEntry, scope: 'global' | 'bundle') => Promise<void>`. Editor's `handleScopedGlossarySave` receives the scope and branches as it does today.
- [ ] Regression test: round-trip a `bundle`-scoped entry through the editor mount → confirm `DocumentBundle.glossary` persists the entry and global glossary does not.
- [ ] `initialScope` derivation in `editor/[id]/page.tsx:2949–2961` is preserved (entry's `_origin.kind === 'global'` → `global`; existing entry → `bundle`; new entry → `global`).

### FR-004: Editor write-path migration (`db.userWords` → collection model)

**Description:** Per audit §6.1 recommendation: the editor's `+ Add to dictionary` flow stops writing to the legacy `db.userWords` table and instead writes a `CollectionEntry` into a "My words" collection (creating it if absent), aligning with the Spec-048 model.

**Acceptance Criteria:**

- [ ] `handleUserWordSave` in `editor/[id]/page.tsx` is replaced with a handler that writes to `db.collectionEntries` keyed on a user-owned "My words" collection.
- [ ] One-time Dexie migration (new version bump) copies every existing `db.userWords` row into a "My words" collection if one is not already present; on conflict (same headword exists in the target collection), the legacy row is preserved as `flags: ['needs-review']` and the existing entry is left untouched.
- [ ] Migration is idempotent: re-running it on already-migrated data is a no-op (uses `Collection.metadata.migratedFromUserWords: true` as a sentinel).
- [ ] After successful migration, `db.userWords` is dropped in the same Dexie version step. Editor's submit handler no longer references the legacy table.
- [ ] Backwards compat: existing dictionary URL params that referenced `userWord:*` UIDs continue to resolve via the mixed-UID migration from Spec 048 W3/T-15.
- [ ] Migration test: seed 3 `db.userWords` rows on the previous schema, open the app, confirm a "My words" collection exists with 3 entries and `db.userWords` is gone.

### FR-005: Shared primitives layer (six new `components/ui/`)

**Description:** Extract six shared primitives that both unified modals use. Each is dictionary/glossary-agnostic and lives in `components/ui/`.

**Acceptance Criteria:**

- [ ] `ui/ModalHeader.tsx` — `<ModalHeader eyebrow title icon? onClose titleId />`. Hides leading `icon` block below `md:` breakpoint.
- [ ] `ui/ModalFooter.tsx` — `<ModalFooter kbdHint primaryLabel onCancel onSubmit submitting disabled />`. Hides `kbd` hint via `hidden md:inline-flex`.
- [ ] `ui/ChipInput.tsx` — generic chip input: Enter/comma commit, Backspace pop, blur commit, click ✕ remove. Accepts `value: string[]`, `onChange: (next: string[]) => void`, `placeholder`, `draftPlaceholder`.
- [ ] `ui/SegmentedPolicy.tsx` — segmented control over `GlossaryPolicy` values; carries the `POLICY_VAR` CSS-var token map from `CreateGlossaryPolicyModal:27–31`. Mobile-collapses to `grid grid-cols-3 w-full` below `md:`.
- [ ] `ui/ScopePillToggle.tsx` — generic two-option pill toggle (icon + label per option). Used by `<GlossaryEntryModal>` for `global`/`bundle` and by `ImportScopeDialog`.
- [ ] `ui/useResponsiveModalShell.ts` — `useResponsiveModalShell({ mobileBreakpoint?: number = 768 }): { Shell: ComponentType, isMobile: boolean }`. Returns `<Modal>` above breakpoint, `<BottomSheet snap={[0.9]} dismissable>` below.
- [ ] Each primitive ships with Vitest unit tests (focus management, keyboard handlers, prop wiring).
- [ ] No primitive imports from `Dictionary/`, `Glossary/`, or any feature directory.

### FR-006: Mobile responsive shell (≤768px)

**Description:** Both unified modals work at 375px, 768px, and 1280px without separate codepaths. Driven by `useResponsiveModalShell()` plus mobile-aware Tailwind classes inside the modal body.

**Acceptance Criteria:**

- [ ] Below 768px the modal renders inside `<BottomSheet snap={[0.9]}>` instead of `<Modal>`; above 768px the current 560px Modal layout is unchanged.
- [ ] `grid grid-cols-2` for Word/English/POS/Dialect (`<WordEntryModal>`) and Context/Notes (`<GlossaryEntryModal>`) collapses to `grid-cols-1 md:grid-cols-2`.
- [ ] Segmented policy control switches to `grid grid-cols-3 w-full` below `md:`.
- [ ] Chip-input typing affordance uses `order-last` below `md:` so the input is always visible below the chip wrap area.
- [ ] Header close button + footer Cancel/Submit buttons are ≥44px tall on mobile (`min-h-11 md:min-h-0`).
- [ ] Eyebrow leading icon (`CreateGlossaryPolicyModal` 30px block) is hidden below `md:`.
- [ ] Footer `⌘⏎ to save` hint is hidden below `md:`.
- [ ] Reason picker (`mode='suggest-fix'`) renders as a vertical radio-row list on mobile (matches current `SuggestFixSheet` ergonomics), single-line `<select>` on desktop.
- [ ] Playwright smoke confirms all flows at 375px, 768px, 1280px with on-screen keyboard open.

### FR-007: Retire legacy modals + adopt shared primitive in ImportScopeDialog

**Description:** Delete the three replaced components and migrate `ImportScopeDialog` to use the shared `<ScopePillToggle>`.

**Acceptance Criteria:**

- [ ] `packages/skrebe-web/src/components/UserWordForm.tsx` is deleted; no source file imports it.
- [ ] `packages/skrebe-web/src/components/GlossaryEntryForm.tsx` is deleted; no source file imports it.
- [ ] `packages/skrebe-web/src/components/Dictionary/mobile/SuggestFixSheet.tsx` is deleted; no source file imports it.
- [ ] `packages/skrebe-web/src/components/ImportScopeDialog.tsx` replaces its inline pill markup (currently mirroring `GlossaryEntryForm:124–172`) with `<ScopePillToggle>` — no behavioral change.
- [ ] All existing `ImportScopeDialog` tests still pass.
- [ ] `grep` for the deleted component names returns no hits in `packages/skrebe-web/src/`.

### FR-008: Call-site swaps preserve current behavior

**Description:** Every existing call site of the legacy modals or the Dictionary modals migrates to the unified modals with no user-facing behavior change beyond the chrome upgrade.

**Acceptance Criteria:**

- [ ] `DictionaryWorkbench.tsx:1028` (`<AddWordModal>`) → `<WordEntryModal context='workbench'>`. Destination picker, eyebrow, ⌘⏎, Needs-review banner remain identical.
- [ ] `DictionaryWorkbench.tsx:1052` (`<CreateGlossaryPolicyModal>`) → `<GlossaryEntryModal context='dictionary' mode='from-dictionary'>`. Eyebrow with headword + dialect remains identical.
- [ ] `Glossary/GlossaryEditor.tsx:333` (`<CreateGlossaryPolicyModal>`) → `<GlossaryEntryModal context='glossary' mode='add'>`. New-policy flow from the toolbar remains identical.
- [ ] `MobileDictionary.tsx:245` (`<SuggestFixSheet>`) → `<WordEntryModal context='mobile-dictionary' mode={mode === 'edit' ? 'edit' : 'suggest-fix'}>`. Mobile add and suggest-fix flows preserved; mobile users additionally gain destination picker + eyebrow.
- [ ] `editor/[id]/page.tsx:2947` (`<GlossaryEntryForm>`) → `<GlossaryEntryModal context='editor' showScopeToggle initialScope={…}>`. `handleScopedGlossarySave` callback unchanged.
- [ ] `editor/[id]/page.tsx:2976` (`<UserWordForm>`) → `<WordEntryModal context='editor' mode={isEdit ? 'edit' : 'add'}>`. Write target migrates per FR-004.

---

## Constraints

### Performance

- **No test regressions:** `pnpm lint`, `pnpm typecheck`, `pnpm test:web` all pass at every wave checkpoint.
- **No bundle-size regression:** consolidation should net-reduce JS shipped to the client (deleting ~852 LOC and centralizing primitives).

### Accessibility

- **WCAG 2.1 AA tap targets on mobile:** all interactive elements ≥44×44px below 768px.
- **Keyboard:** ⌘⏎ submit (desktop), Escape dismiss, focus trap inside modal, focus return to launcher on close — all behaviors carried from `ui/Modal`.
- **ARIA:** `labelledBy={titleId}` for the dialog; `role="alert"` for validation errors; `aria-required` on required inputs (current Dictionary modal patterns preserved).

### Backwards Compatibility

- **`DocumentBundle.glossary` persistence is the live writer:** any code path that drops `bundle` scope silently loses user data. FR-003 requires a round-trip regression test.
- **Existing dictionary URL params:** `?word=…`, `?selectedId=…`, and `?collection=…` parameters all resolve to the same entries before and after the consolidation.
- **CLI export round-trip:** any user collection exported via the per-collection kebab `Export` action remains import-compatible across the schema migration.

### Data Migration (FR-004)

- **Atomic:** Dexie version bump performs the `db.userWords → My words` copy + table drop inside a single upgrade transaction.
- **Idempotent:** sentinel `Collection.metadata.migratedFromUserWords: true` blocks re-migration.
- **Conflict handling:** same-headword conflicts preserve both entries (legacy row gets `flags: ['needs-review']`).
- **One-way:** no downgrade path; users on the new Dexie version cannot return to the legacy `db.userWords` table.

### Security

- N/A — no new network surface, no new auth flow.

### Dependencies

- `@papia/text-core` — `PartOfSpeech`, `Dialect`, `GlossaryPolicy`, `DictEntry`, `GlossaryEntry`, `UserWord` types reused as-is.
- `ui/Modal`, `ui/BottomSheet` — reused as-is.
- `dictionary-constants.ts` — `POS_OPTIONS`, `DIALECT_OPTIONS` reused; the legacy copies in `UserWordForm:17–46` are deleted.
- `GlobalGlossaryService` — reused as the `scope='global'` writer.

---

## Open Assumptions

1. **Inline edits stay primary.** `EntryDetail` and `GlossaryDetail` inline edits are not migrated to the modal — only the cases that need eyebrow/destination context invoke `mode='edit'`. (Per audit §6.4 resolution.)
2. **Reason picker surfaces on desktop too.** `mode='suggest-fix'` is reachable from both desktop and mobile contexts — even though it's currently mobile-only, the audit §6.3 resolution treats this as a small a11y/parity win.
3. **No new feature work.** Consolidation only — no new validation rules, no new fields beyond what the legacy forms already collected.

---

_Architecture will be populated in Phase 2._
