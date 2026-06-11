# ADR-0026: Entry Modal Consolidation

**Date:** 2026-06-09
**Status:** Accepted
**Deciders:** Joaquim Costa

## Context

By spec 049, Skrebe accumulated **five** modal surfaces for add/edit-an-entry flows (~1,737 LOC):

1. `components/UserWordForm.tsx` (273 LOC, editor only, pre-Spec-048)
2. `components/GlossaryEntryForm.tsx` (313 LOC, editor only, pre-Spec-048; carries `bundle` / `global` scope toggle)
3. `components/Dictionary/AddWordModal.tsx` (351 LOC, workbench, Spec 048 T-23; eyebrow, collection picker, ⌘⏎, Needs-review banner)
4. `components/Dictionary/CreateGlossaryPolicyModal.tsx` (534 LOC, workbench + glossary editor, Spec 049 T-17; chip input, segmented policy w/ semantic colors, duplicate guard)
5. `components/Dictionary/mobile/SuggestFixSheet.tsx` (266 LOC, mobile-only, Spec 048 W4; reason picker + correction merge)

Plus `ImportScopeDialog.tsx` re-implements the pill toggle markup from `GlossaryEntryForm`.

Constraints in play:

- The Dictionary modals (3, 4) carry the canonical chrome (Modal shell, eyebrow, ⌘⏎ hint, chip input, semantic policy colors, duplicate guard) but never reached the editor route or mobile users.
- The editor's `GlossaryEntryForm` writes to **`DocumentBundle.glossary`** via `handleScopedGlossarySave` when scope=`bundle` — that's a live, non-fossilized capability and the only writer of per-document policies.
- The editor's `UserWordForm` writes to **`db.userWords`**, a Dexie store from before Spec 048 (ADR-0020) introduced the `Collection` / `CollectionEntry` model. Every other word-write path goes through `db.collectionEntries`.
- Mobile (≤375px) cramps both Dictionary modals: `grid-cols-2` collapses to 165px-wide cells, ⌘⏎ footer hint is meaningless on touch, segmented control loses hierarchy, tap targets dip under WCAG 2.1 AA's 44×44px.
- `SuggestFixSheet` carries a `reason` picker (`wrong-gloss` / `ocr-error` / `wrong-pos` / `other`) only on mobile — a desktop/mobile asymmetry.

The audit at `docs/skrebe/30-research/modal-consolidation-audit.md` mapped these tradeoffs in detail and locked decisions in §5 / §6.

## Decision

Consolidate the five surfaces into **two unified modals** built on a shared primitives layer, with a responsive shell that swaps `Modal` for `BottomSheet 90%` below 768px:

- **`<WordEntryModal>`** replaces `UserWordForm` + `AddWordModal` + `SuggestFixSheet`. Carries `mode: 'add' | 'edit' | 'suggest-fix'` and `context: 'editor' | 'workbench' | 'mobile-dictionary'`. Reason picker surfaces on desktop too (`mode='suggest-fix'`).
- **`<GlossaryEntryModal>`** replaces `GlossaryEntryForm` + `CreateGlossaryPolicyModal`. Carries `mode: 'add' | 'edit' | 'from-dictionary'` and `context: 'editor' | 'dictionary' | 'glossary'`. Editor-only `showScopeToggle` preserves the `bundle` scope behavior live in `handleScopedGlossarySave`.
- **Six new `components/ui/` primitives** extracted from the Dictionary modals: `ModalHeader`, `ModalFooter`, `ChipInput`, `SegmentedPolicy`, `ScopePillToggle`, `useResponsiveModalShell`. None are dictionary/glossary-specific.
- **Editor's `+ Add to dictionary` migrates** off `db.userWords` onto the `Collection` model: one-time, idempotent, atomic Dexie v11 upgrade copies legacy rows into a "My words" collection and drops the store. Conflict handling preserves both rows (legacy flagged `migrated-from-userwords`).
- **`ImportScopeDialog`** adopts the extracted `<ScopePillToggle>`, ending the third copy of the pill markup.

Net result: ~600–800 LOC deleted, one ⌘⏎ contract everywhere, mobile gains the canonical chrome via the responsive shell, `db.userWords` legacy table closed for good.

## Considered Options

### Option 1: Full consolidation (DECISION)

Refactor `AddWordModal` and `CreateGlossaryPolicyModal` in place into the unified components, extract six shared primitives, wire the responsive shell, atomic Dexie migration.

**Pros:**

- Single source of truth for add/edit chrome — every flow gains eyebrow + destination picker + ⌘⏎ + duplicate guard + responsive shell.
- Mobile users finally see the canonical chrome; desktop users gain the reason picker.
- Closes the legacy `db.userWords` table for good — one write path forever.
- The shared primitives layer (`ChipInput`, `SegmentedPolicy`, `ScopePillToggle`) is a multiplier for future modals.
- Net delete ~600–800 LOC after the primitives reuse pays back the wave-1 cost.

**Cons:**

- 4 waves of work; not free.
- `bundle` scope is the only live writer of `DocumentBundle.glossary` — any regression silently loses user data. Requires a round-trip test as a hard gate.
- Dexie v11 upgrade is irreversible; bug in migration = data loss potential. Requires idempotency + conflict tests.
- BottomSheet for typing-heavy entry forms is unproven (Spec 050 only validated it for review queues).

### Option 2: Status-quo with mobile patches

Leave the five surfaces; fix mobile breakages individually on the Dictionary modals; leave editor and mobile users on their parallel codepaths.

**Pros:**

- No risk to `bundle` scope or `db.userWords`.
- Smallest wave count.

**Cons:**

- Mobile users never get the destination picker, eyebrow, or duplicate guard.
- `db.userWords` lingers as a parallel store forever; every future feature has to branch on "userwords or collections?".
- The `ImportScopeDialog` pill-markup copy stays.
- The audit-identified divergence between `note` / `notes` / `example` stays.
- Reason picker remains mobile-only.

### Option 3: Greenfield rebuild

Build `<WordEntryModal>` and `<GlossaryEntryModal>` from scratch on the existing primitives (not by refactoring the Dictionary modals).

**Pros:**

- Cleaner code paths, no carry-over from CreateGlossaryPolicyModal's 534 LOC.

**Cons:**

- Doubles the implementation cost for the same end state.
- The Dictionary modals are already battle-tested with tests + Playwright smoke; rebuilding throws that away.

### Option 4: Lazy `db.userWords` migration

Keep `db.userWords` and `db.collectionEntries` as parallel stores. Write new editor adds into collections; lazy-copy a `userWords` row on first interaction.

**Pros:**

- Avoids the atomic Dexie version bump.

**Cons:**

- Two write paths forever in the editor flow.
- Read paths have to branch on "did we lazy-copy this yet?" — complicates every consumer of dictionary state.
- Half-migrated state lasts indefinitely; bugs lurk in the unmigrated tail.

## Consequences

### Positive

- **Single chrome for every entry flow** — eyebrow + ⌘⏎ + destination picker + duplicate guard work in editor, workbench, glossary editor, mobile dictionary.
- **Mobile parity** — the responsive shell brings the Spec-048/049 ergonomics to 375px; SuggestFixSheet's parallel codepath disappears.
- **`db.userWords` closed** — last legacy Dexie store dropped; the collection model is now the only word-write path.
- **`ImportScopeDialog` aligned** — the third pill-toggle copy disappears.
- **Net delete ~600–800 LOC** after Wave 1 primitives extraction pays back.
- **Reason picker desktop reach** — small a11y/parity win; `correction.reason` triage data now collected from every device.
- **Foundation for future modals** — `<ChipInput>`, `<SegmentedPolicy>`, `<ScopePillToggle>` are reusable for any modal that needs them.

### Negative

- **4-wave implementation cost** — comparable to Spec 048 W5.
- **`bundle` scope regression risk** — any wave that silently drops the editor-only scope toggle loses per-document glossary policies. Mitigated by the FR-003 round-trip test (W2).
- **Dexie v11 upgrade is one-way** — users on the new schema cannot return to v10. Standard for Dexie; same posture as Spec 048's v9 → v10 step.
- **`db.userWords` → "My words" conflict edge cases** — same-headword conflicts preserve both rows but flag the legacy one. Conflict count is logged; if non-zero, the user may see "needs-review" entries they didn't create.
- **BottomSheet + keyboard ergonomics unproven** — Spec 050 only used it for review queues. W4 mandates a real-device check; if it fails, fall back to `<Modal>` with `max-h-[90vh] overflow-y-auto` even on mobile.

### Neutral

- Inline edits in `EntryDetail` / `GlossaryDetail` remain the primary edit path; `mode='edit'` on the modals exists for cases needing eyebrow/destination context.
- The audit's `assumption 3` (no new feature work) limits scope — anything beyond consolidation is a separate spec.
- `notes` vs `context` field naming on the glossary modal stays — those are different data-model fields.

## References

- `docs/skrebe/30-research/modal-consolidation-audit.md` — source audit, decision tables, mobile failure modes, migration plan
- `arkhe/specs/052-entry-modal-consolidation/spec.md` — FR-001 to FR-008
- `arkhe/specs/052-entry-modal-consolidation/plan.md` — implementation phases, data flow, risks
- `arkhe/specs/052-entry-modal-consolidation/data-models.md` — Dexie v11 migration spec
- ADR-0020 (Dictionary collections data model — Spec 048)
- ADR-0021 (Glossary–dictionary integration contracts — Spec 049)
- ADR-0022 (Monolingual proofread mode — Spec 050; precedent for `BottomSheet 50/90` mobile pattern)
