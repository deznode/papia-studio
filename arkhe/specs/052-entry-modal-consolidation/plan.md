# Entry Modal Consolidation Implementation Plan

**Spec:** 052-entry-modal-consolidation
**Created:** 2026-06-09
**Architecture:** Reuse Dictionary modals as canonical chrome + extract 6 shared primitives + responsive shell + Dexie migration

---

## Overview

Five existing modal surfaces (~1,737 LOC) collapse to two unified components (`<WordEntryModal>`, `<GlossaryEntryModal>`) on a six-primitive shared layer in `components/ui/`. The Spec-048/049 Dictionary modals (`AddWordModal`, `CreateGlossaryPolicyModal`) win as the canonical chrome — they already ship the Modal shell, eyebrow, ⌘⏎, chip input, segmented policy control, and duplicate guard. Three legacy components are deleted (`UserWordForm`, `GlossaryEntryForm`, `SuggestFixSheet`). Six call sites swap to the unified modals.

A responsive shell hook (`useResponsiveModalShell`) wraps both modals in `<Modal>` above 768px and `<BottomSheet snap={[0.9]}>` below, with mobile-aware Tailwind classes inside (grid collapse, tap targets, kbd-hint hiding, eyebrow icon hiding) so the same form works at 375px and 1280px.

The editor's `+ Add to dictionary` flow migrates from the legacy `db.userWords` table onto the Spec-048 collection model via a one-time, idempotent Dexie version bump that copies rows into a "My words" collection and drops the table. The per-document glossary scope (`bundle`) remains as an editor-only affordance — live behavior in `handleScopedGlossarySave` is preserved.

---

## Technical Architecture

### Component Structure

```
packages/skrebe-web/src/components/
├── ui/                            (shared, dictionary/glossary-agnostic)
│   ├── Modal.tsx                  (REUSE — unchanged)
│   ├── BottomSheet.tsx            (REUSE — unchanged)
│   ├── ModalHeader.tsx            (EXTRACT — new)
│   ├── ModalFooter.tsx            (EXTRACT — new)
│   ├── ChipInput.tsx              (EXTRACT — new)
│   ├── SegmentedPolicy.tsx        (EXTRACT — new)
│   ├── ScopePillToggle.tsx        (EXTRACT — new)
│   └── useResponsiveModalShell.ts (EXTRACT — new)
│
├── Dictionary/
│   ├── WordEntryModal.tsx         (renamed/refactored from AddWordModal.tsx)
│   ├── GlossaryEntryModal.tsx     (renamed/refactored from CreateGlossaryPolicyModal.tsx)
│   ├── DictionaryWorkbench.tsx    (call-site swap)
│   ├── mobile/
│   │   ├── MobileDictionary.tsx   (call-site swap)
│   │   └── SuggestFixSheet.tsx    (DELETED at end of W3)
│   ├── AddWordModal.tsx           (DELETED at end of W3)
│   └── CreateGlossaryPolicyModal.tsx (DELETED at end of W2)
│
├── Glossary/
│   └── GlossaryEditor.tsx         (call-site swap)
│
├── ImportScopeDialog.tsx          (ENHANCE — adopts <ScopePillToggle>)
├── UserWordForm.tsx               (DELETED at end of W3)
└── GlossaryEntryForm.tsx          (DELETED at end of W2)

packages/skrebe-web/src/app/(app)/editor/[id]/
└── page.tsx                       (call-site swap + handleUserWordSave migration)

packages/skrebe-web/src/lib/storage/
├── db.ts                          (Dexie v11 — drops db.userWords)
└── migrations/v11-userwords-into-mywords.ts (new — migration logic)
```

### Data Flow

**Glossary entry — editor path (preserves `bundle` scope):**

```
User clicks "Add glossary entry" in editor
  → <GlossaryEntryModal context='editor' showScopeToggle initialScope={…}>
  → User picks scope (global/bundle), policy, targets, etc.
  → onSubmit(entry, scope)
  → editor/[id]/page.tsx::handleScopedGlossarySave(entry, scope)
    ├─ scope='global'  → GlobalGlossaryService.create(entry)  → db.globalGlossary
    └─ scope='bundle'  → DocumentBundle.glossary += [entry]    → IndexedDB bundle
```

**Glossary entry — workbench/glossary path (no scope toggle, always global):**

```
User clicks "+ Create policy" or eyebrow CTA on dictionary entry
  → <GlossaryEntryModal context='dictionary'|'glossary' mode={…}>
  → onSubmit(entry, 'global')   // scope forced
  → GlobalGlossaryService.create(entry)
  → db.globalGlossary
```

**Word entry — workbench/dictionary path:**

```
User clicks "+ Add word" in workbench
  → <WordEntryModal context='workbench' collections={writableCollections} defaultCollectionId={…}>
  → User picks destination + fills form
  → onSubmit({...data, destinationCollectionId})
  → DictionaryWorkbench::handleAddWord
  → db.collectionEntries.add({ collectionId: destinationCollectionId, ...entry })
```

**Word entry — editor path (post-migration FR-004):**

```
User clicks "+ Add to dictionary" in editor
  → <WordEntryModal context='editor' collections={['my-words']} defaultCollectionId='my-words'>
    (destination picker hidden when collections.length === 1 AND collection.role === 'default')
  → onSubmit({...data, destinationCollectionId: 'my-words'})
  → editor/[id]/page.tsx::handleAddWord
  → db.collectionEntries.add({ collectionId: 'my-words', ...entry })
```

**Word entry — mobile suggest-fix path:**

```
User taps "Suggest fix" or "Edit entry" on a dictionary row in mobile
  → <WordEntryModal context='mobile-dictionary' mode='suggest-fix'|'edit'>
  → useResponsiveModalShell picks <BottomSheet snap={[0.9]}>
  → User fills word + english + reason + note
  → onSubmit({...data, reason, note})
  → MobileDictionary::handleSubmitFix
  → db.collectionEntries write + correction-merge (existing Spec 048 W4/T-18 path)
```

**Dexie v11 migration (one-time, idempotent):**

```
DB open at v11
  → version(11).upgrade(tx) callback
  → Check tx.table('collections').where('metadata.migratedFromUserWords').equals(true) — if exists, skip
  → Find or create "My words" collection (role='default', writable)
  → Read all db.userWords rows
  → For each row:
      ├─ Conflict? (same headword in target)
      │   ├─ Yes → flag legacy row as needs-review, leave existing entry
      │   └─ No  → copy as CollectionEntry into "My words"
  → Mark collection.metadata.migratedFromUserWords = true
  → Drop db.userWords store via stores({ userWords: null })
```

### Key Files

| File                                                   | Purpose                                                                                       |
| ------------------------------------------------------ | --------------------------------------------------------------------------------------------- |
| `components/ui/ModalHeader.tsx`                        | Eyebrow + title + close. Hides icon below `md:`.                                              |
| `components/ui/ModalFooter.tsx`                        | ⌘⏎ hint + Cancel + Submit. Hides hint below `md:`.                                            |
| `components/ui/ChipInput.tsx`                          | Generic chip input (Enter/comma commit, Backspace pop, blur commit, ✕ remove).                |
| `components/ui/SegmentedPolicy.tsx`                    | Policy segmented control with semantic CSS-var tinting. Mobile-collapses to `grid-cols-3`.    |
| `components/ui/ScopePillToggle.tsx`                    | Generic two-option pill toggle (icon + label).                                                |
| `components/ui/useResponsiveModalShell.ts`             | Returns `<Modal>` above breakpoint, `<BottomSheet>` below. Exposes `isMobile`.                |
| `components/Dictionary/WordEntryModal.tsx`             | Unified word entry modal (add / edit / suggest-fix × editor / workbench / mobile-dictionary). |
| `components/Dictionary/GlossaryEntryModal.tsx`         | Unified glossary entry modal (add / edit / from-dictionary × editor / dictionary / glossary). |
| `components/ImportScopeDialog.tsx`                     | Replaces inline pill markup with `<ScopePillToggle>`.                                         |
| `app/(app)/editor/[id]/page.tsx`                       | Two mount swaps + `handleUserWordSave` → `handleAddWord` migration.                           |
| `lib/storage/db.ts`                                    | Dexie v11 schema (drops `userWords`).                                                         |
| `lib/storage/migrations/v11-userwords-into-mywords.ts` | Dexie upgrade callback (copy + flag conflicts + drop table).                                  |

---

## Implementation Phases

Maps directly to audit §5.8. Each wave is independently shippable; quality gates per wave (`pnpm lint`, `pnpm typecheck`, `pnpm test:web`).

### Wave 1: Primitives extraction (no behavior change)

- Extract 6 `components/ui/` primitives (`ModalHeader`, `ModalFooter`, `ChipInput`, `SegmentedPolicy`, `ScopePillToggle`, `useResponsiveModalShell`).
- Vitest unit tests for each primitive (focus management, keyboard handlers, prop wiring).
- All existing modals still compile + ship unchanged.
- **Output:** primitives layer ready; net LOC neutral.

### Wave 2: `<GlossaryEntryModal>` + ImportScopeDialog + delete `GlossaryEntryForm`

- Build `<GlossaryEntryModal>` by refactoring `CreateGlossaryPolicyModal.tsx` onto the primitives. Add `mode`, `context`, `showScopeToggle` props.
- Port avoid-policy → optional source validator from `GlossaryEntryForm:79`.
- Port `bundle` scope support via `<ScopePillToggle>` for `context='editor'`.
- Wrap with `useResponsiveModalShell()`. Apply mobile fixes from FR-006.
- Swap `DictionaryWorkbench:1052`, `GlossaryEditor:333`, `editor/[id]/page.tsx:2947` to use `<GlossaryEntryModal>`.
- Update `ImportScopeDialog` to use `<ScopePillToggle>`.
- Add round-trip regression test for `bundle` scope (FR-003).
- Delete `GlossaryEntryForm.tsx` and `CreateGlossaryPolicyModal.tsx`.

### Wave 3: `<WordEntryModal>` + delete `UserWordForm` + `SuggestFixSheet`

- Build `<WordEntryModal>` by refactoring `AddWordModal.tsx` onto the primitives. Add `mode`, `context`, edit-mode pre-fill, suggest-fix reason picker.
- Port ALUPEC char validator from `UserWordForm:82-88`.
- Wrap with `useResponsiveModalShell()`. Apply mobile fixes from FR-006.
- Swap `DictionaryWorkbench:1028` (workbench), `MobileDictionary:245` (mobile suggest-fix + edit).
- **Editor write-path migration (FR-004):** Write Dexie v11 upgrade callback that copies `db.userWords` → "My words" collection with conflict handling. Swap `editor/[id]/page.tsx:2976` mount + `handleUserWordSave` → `handleAddWord`.
- Migration tests (seed → migrate → assert).
- Delete `UserWordForm.tsx`, `SuggestFixSheet.tsx`, `AddWordModal.tsx`.

### Wave 4: Responsive validation + smoke + docs

- Playwright smoke at 375px, 768px, 1280px on each flow:
  - Editor add-word, editor add-glossary (global + bundle)
  - Workbench add-word, workbench add-glossary
  - Glossary editor new-policy
  - Mobile dictionary add + suggest-fix + edit
- A11y check: tap targets ≥44px, focus rings, axe-core scan.
- Real-device check on at least one small Android for the BottomSheet + keyboard combination.
- Update `docs/skrebe/10-product/design-system.md` with the consolidated modal pattern.
- Mark ADR-0026 as Accepted.
- Spec → Complete.

---

## Dependencies & Risks

### Dependencies

- `@papia/text-core` — types (`PartOfSpeech`, `Dialect`, `GlossaryPolicy`, `DictEntry`, `GlossaryEntry`, `UserWord`).
- `Dexie` — version bump from v10 to v11 for the `db.userWords` drop.
- `GlobalGlossaryService` — reused; no signature changes.
- `useDictionaryEntries` — reused; the active-provider state machine continues to drive workbench writes.

### Risks

| Risk                                                                                                          | Mitigation                                                                                                                                                                                                            |
| ------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `bundle`-scoped glossary entries silently lost during the `<GlossaryEntryForm>` → `<GlossaryEntryModal>` swap | FR-003 mandatory round-trip regression test (write → reload → assert `DocumentBundle.glossary` contains entry, global glossary does not). Lives in W2.                                                                |
| Dexie v11 upgrade callback runs on every app open if sentinel logic is wrong, duplicating entries             | Idempotency test (W3): seed migrated DB, re-trigger upgrade, assert no new rows. Sentinel: `Collection.metadata.migratedFromUserWords: true`.                                                                         |
| `db.userWords` → "My words" conflicts (same headword) silently drop legacy data                               | Conflict-handling spec (FR-004): on conflict, keep existing entry unchanged + flag legacy row as `needs-review`. Migration log shows count of conflicts.                                                              |
| BottomSheet ergonomics for typing-heavy entry forms unproven (Spec 050 only validated for review queues)      | W4 real-device test on small Android with on-screen keyboard open; if fails, fall back to `<Modal>` with `max-h-[90vh] overflow-y-auto` even on mobile (Plan B in W4 task notes).                                     |
| Editor users who had `db.userWords` rows lose access to URL deep-links pointing at those words                | Spec 048 mixed-UID URL parser (T-15) already handles legacy → collection-entry mapping; verify in W3 migration test.                                                                                                  |
| Two existing tests reference `<CreateGlossaryPolicyModal>` and `<AddWordModal>` by name                       | W2/W3 update test imports to new component names; component behavior unchanged. Tests at `Dictionary/__tests__/AddWordModal.test.tsx`, `__tests__/CreateGlossaryPolicyModal.test.tsx` rename their `describe` blocks. |
| Mobile `BottomSheet` close button + footer buttons missed the 44px tap-target audit pre-W4                    | W4 a11y check includes axe-core scan + manual tap-target verification per `Dictionary/mobile` patterns from Spec 050 W5.                                                                                              |

---

## Decision Rationale

**Selected Approach:** Reuse Dictionary modals as canonical chrome + extract 6 shared primitives + responsive shell + atomic Dexie migration.

**Alternatives Considered:**

1. **Status-quo per-route modals** — Keep five surfaces, just fix mobile breakages individually. Rejected: doesn't address the duplication, mobile users continue to live in the parallel `SuggestFixSheet` codepath, the editor never gets the destination picker or eyebrow chrome.

2. **Build a single modal from scratch on the existing primitives** — Greenfield `<WordEntryModal>` instead of refactoring `AddWordModal`. Rejected: doubles the implementation cost for the same end state; the Dictionary modal chrome is already proven and tested.

3. **Migrate `db.userWords` lazily on first edit** instead of atomically — keep the legacy table around, write new entries to collections, lazy-copy old rows on first interaction. Rejected: leaves the legacy table permanently and complicates every write path with a "do I read from `userWords` or `collectionEntries`?" branch.

**Key Factors:**

- User explicitly preferred Dictionary chrome (audit confirmation).
- Spec-048/049 chrome is already battle-tested with tests + Playwright smoke.
- Mobile parity is a real win — currently `AddWordModal`'s destination picker + eyebrow are invisible on mobile.
- One atomic migration (W3) is cleaner than maintaining two write paths forever.

---

## Design Assets

**Source:** Existing design reference (audit-derived; no Stitch / prototype gallery).
**Reference:** `docs/skrebe/30-research/modal-consolidation-audit.md` (especially §3, §5.2, §5.5, §5.6).
**Notes:** All chrome decisions locked in audit §5. Mobile fixes specified in audit §5.6 (8 concrete failure modes + fixes).
**Status:** Ready.

---

## Research References

**Topic:** N/A — research skipped. The audit already grounded the consolidation in the Spec-048/049 patterns and Spec-050 mobile BottomSheet precedent.
**Cache:** N/A.
**Key Findings:** N/A.
**Source:** Skipped.

---

## Related Artifacts

- `arkhe/specs/052-entry-modal-consolidation/spec.md` — Functional requirements (FR-001 to FR-008) + constraints + assumptions.
- `arkhe/specs/052-entry-modal-consolidation/reuse-matrix.md` — REUSE / ENHANCE / EXTRACT / RETIRE / CREATE breakdown with file:line references.
- `arkhe/specs/052-entry-modal-consolidation/data-models.md` — Dexie v11 migration spec (FR-004).
- `docs/adr/0026-entry-modal-consolidation.md` — Architecture decision record.
- `docs/skrebe/30-research/modal-consolidation-audit.md` — Source audit driving the consolidation.
