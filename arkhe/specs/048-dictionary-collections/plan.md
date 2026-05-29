# Dictionary Collections Implementation Plan

**Spec:** 048-dictionary-collections
**Created:** 2026-05-28
**Architecture:** Layered refactor — bundled vs user-collection providers, dynamic registry hydration, mixed-UID entry identity

---

## Overview

This plan synthesizes the approved design at `~/.claude/plans/playful-frolicking-hopper.md` (Spec A) with the Phase 0 reuse matrix and Phase 1 spec.md. The architecture has three load-bearing structural choices and one identity-model migration that the implementation must execute in dependency order:

1. **Two provider classes** — `BundledProvider` (parameterized JSON+meta, replaces PC and the LdS stub) and `UserCollectionProvider` (one instance per `db.collections` row).
2. **Dynamic registry hydration** — `db.collections` livequery drives register/unregister calls against `DictionaryRegistry`, gated by Map-identity comparison.
3. **Per-collection snapshot dispatch** — single `db.collectionEntries` livequery groups by `collectionId` and dispatches `setSnapshot(filteredRows)` to each `UserCollectionProvider` instance, preserving the snapshot-bridge pattern from spec-047.
4. **Mixed-UID identity (`DictEntry.uid`)** — `DictEntry` gains a typed `uid` field. Bundled providers synthesize `uid = ${sourceId}:${headword}` (readable URLs preserved); user-collection providers use the stored `db.collectionEntries.id` nanoid (rename-stable for curator workflows). Migration ripples through workbench, sidebar, list rows, detail panes, mobile views, URL state, and the `?selectedId=` parser (3 shapes tolerated: bundled compound, opaque collection uid, bare-headword legacy).

The Dexie v9→v10 migration is the first real `upgrade(tx => ...)` callback in this codebase. It is additive (preserves `db.userWords` untouched) and idempotent (default-collection id is stable so re-runs are no-ops).

ADR-0020 is drafted alongside this plan because the database schema change is a Tier 1 escalation trigger per the SDLC gates.

---

## Technical Architecture

### Component Structure

```
text-core (no Dexie awareness)
└── dictionary/
    ├── types.ts              ← unchanged contract
    ├── registry.ts           ← +unregister(id) method
    ├── bundled-provider.ts   ← NEW: parameterized
    └── (lopes-da-silva-provider.ts → DELETED)

skrebe-web (Dexie consumer)
├── lib/storage/db.ts                  ← v10 schema + upgrade()
│                                         + Collection, CollectionEntry types
├── lib/dictionary/
│   ├── registry.ts                    ← dynamic hydration factory
│   ├── user-collection-provider.ts    ← NEW: per-collection instance
│   ├── dictionary-io.ts               ← NEW: CSV/JSON import/export
│   └── (community-provider.ts → DELETED)
├── hooks/
│   ├── useDictionaryEntries.ts        ← per-collection wiring, compound ID
│   └── useCollectionRegistry.ts       ← NEW: livequery → register/unregister
└── components/Dictionary/
    ├── DictionaryWorkbench.tsx        ← collection CRUD handlers
    ├── DictionarySidebar.tsx          ← "My Collections" group + context menu
    ├── AddWordModal.tsx               ← collection picker first
    ├── NewCollectionModal.tsx         ← NEW: name input + save
    ├── ImportCollectionDialog.tsx     ← NEW: file picker + preview
    ├── EntryDetail.tsx                ← compound-id propagation
    ├── DictionaryListRow.tsx          ← compound-id propagation
    ├── mobile/MobileFiltersSheet.tsx  ← group parity
    └── mobile/MobileDetail.tsx        ← compound-id propagation
```

### Data Flow

**Boot:**

1. `createSkrebeDictionaryRegistry()` constructs registry, instantiates `BundledProvider` for PC, returns `{ registry, bundledProviders, collectionProviders: new Map() }`.
2. `useDictionaryEntries` calls the factory once via `useState` lazy init (preserves spec-047 W7/T-31 pattern).

**Collection lifecycle:**

1. `useLiveQuery(() => db.collections.toArray())` emits row set.
2. `useCollectionRegistry` reconciliation: for each new id, `new UserCollectionProvider({collectionId, name})` + `registry.register(p)` + add to Map. For each removed id, `registry.unregister(id)` + drop from Map. Map identity check avoids thrash.
3. New providers receive their initial snapshot via FR-005's grouped-by-collectionId dispatch on the next entries livequery emit.

**Entries snapshot:**

1. `useLiveQuery(() => db.collectionEntries.toArray())` emits row set.
2. `useEffect` groups rows by `collectionId`, dispatches `collectionProviders.get(id)?.setSnapshot(rows)` per group. In-place `meta.entryCount` mutation (per spec-047 W7/T-33 invariant).

**Read:** Workbench reads from `registry.getProvider(activeProvider).listEntries()` exactly as today; corrections livequery scoped per `sourceId` is unchanged.

**Write:**

- Add: modal → `db.collectionEntries.add({collectionId, ...fields, flags: ["needs-review"]})` → snapshot livequery re-emits → provider updates → workbench re-renders.
- Suggest-Fix on bundled: unchanged; writes `WordCorrection`.
- Import: dictionary-io parses file → creates new `db.collections` row → bulk-inserts validated entries with `flags: ["needs-review"]`.
- Export: dictionary-io serializes `db.collectionEntries.where("collectionId").equals(id).toArray()` → `downloadBlob`.

### Key Files

| File                                                                          | Purpose                                                                       |
| ----------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| `packages/text-core/src/dictionary/bundled-provider.ts`                       | NEW. Parameterized bundled-dataset provider. Replaces PC + LdS stub.          |
| `packages/text-core/src/dictionary/registry.ts`                               | EXTEND. Add `unregister(id)` method.                                          |
| `packages/text-core/src/dictionary/index.ts`                                  | EDIT. Export `BundledProvider`; drop `LopesDaSilvaProvider`.                  |
| `packages/text-core/src/dictionary/lopes-da-silva-provider.ts`                | DELETE.                                                                       |
| `packages/text-core/src/dictionary/peace-corps-provider.ts`                   | DELETE (consolidated into `BundledProvider`).                                 |
| `packages/skrebe-web/src/lib/storage/db.ts`                                   | EDIT. v10 stores + first `upgrade()`. `Collection` + `CollectionEntry` types. |
| `packages/skrebe-web/src/lib/dictionary/registry.ts`                          | REWRITE. Dynamic hydration factory + `SkrebeDictionaryRegistry` shape.        |
| `packages/skrebe-web/src/lib/dictionary/user-collection-provider.ts`          | NEW. Refactor of `CommunityProvider`.                                         |
| `packages/skrebe-web/src/lib/dictionary/community-provider.ts`                | DELETE.                                                                       |
| `packages/skrebe-web/src/lib/dictionary/dictionary-io.ts`                     | NEW. CSV+JSON import/export following `glossary-io.ts` template.              |
| `packages/skrebe-web/src/hooks/useDictionaryEntries.ts`                       | EDIT. Per-collection snapshot wiring, compound `selectedId`.                  |
| `packages/skrebe-web/src/hooks/useCollectionRegistry.ts`                      | NEW. Reconciliation hook.                                                     |
| `packages/skrebe-web/src/components/Dictionary/DictionaryWorkbench.tsx`       | EDIT. Collection CRUD handlers, dynamic `MOVE_TARGETS`.                       |
| `packages/skrebe-web/src/components/Dictionary/DictionarySidebar.tsx`         | EDIT. New "My Collections" group + per-row context menu.                      |
| `packages/skrebe-web/src/components/Dictionary/AddWordModal.tsx`              | EDIT. Collection-first picker.                                                |
| `packages/skrebe-web/src/components/Dictionary/NewCollectionModal.tsx`        | NEW.                                                                          |
| `packages/skrebe-web/src/components/Dictionary/ImportCollectionDialog.tsx`    | NEW.                                                                          |
| `packages/skrebe-web/src/components/Dictionary/EntryDetail.tsx`               | EDIT. Compound-id propagation.                                                |
| `packages/skrebe-web/src/components/Dictionary/DictionaryListRow.tsx`         | EDIT. Compound-id propagation.                                                |
| `packages/skrebe-web/src/components/Dictionary/mobile/MobileFiltersSheet.tsx` | EDIT. Group parity.                                                           |
| `packages/skrebe-web/src/components/Dictionary/mobile/MobileDetail.tsx`       | EDIT. Compound-id propagation.                                                |
| `packages/skrebe-web/src/lib/storage/user-words.ts`                           | DELETE or fix flags bug (per FR-015).                                         |
| `docs/adr/0020-dictionary-collections-data-model.md`                          | NEW (draft, this phase).                                                      |
| `arkhe/specs/048-dictionary-collections/data-models.md`                       | NEW (this phase).                                                             |

---

## Implementation Phases (Waves)

### W0 — Mini-decisions + branch setup

- Mini-ADR: confirm compound `selectedId` (sourceId:headword), confirm idempotent migration shape, confirm `nanoid()` for entry+collection ids, confirm default collection id literal (`"default-user-collection"`).
- Create branch off `feat/047-dictionary-workbench-refresh` head: `feat/048-dictionary-collections`.
- Baseline `pnpm test:web` + `pnpm test:core` + `pnpm lint` → all green before any code change.

### W1 — Schema + migration (foundation)

- v10 store declarations for `collections` + `collectionEntries`.
- First-ever `upgrade(tx => …)` callback: idempotent default-collection seed + bulk-migrate from `userWords`.
- Type exports: `Collection`, `CollectionEntry`.
- Unit test: in-memory Dexie instance, verify migration is idempotent across two boots.

### W2 — Providers (text-core changes)

- New `BundledProvider` class + its unit tests.
- Add `DictionaryRegistry.unregister(id)` + test.
- Delete `LopesDaSilvaProvider` (file + barrel export). Tests removed.
- Delete `PeaceCorpsProvider` after replacing PC instance in skrebe registry factory.

### W3 — Hook + registry hydration

- New `UserCollectionProvider` class (refactor of `CommunityProvider`) + tests using two-instance isolation pattern.
- New `useCollectionRegistry` hook + tests for register/unregister reconciliation.
- Rewrite `createSkrebeDictionaryRegistry()` to new return shape; per-collection snapshot dispatch in `useDictionaryEntries`.
- Mixed-UID identity migration: `DictEntry.uid` field added in text-core; `BundledProvider.toEntry` sets `uid = ${sourceId}:${headword}`; `UserCollectionProvider.toEntry` sets `uid = row.id` (nanoid). `useDictionaryEntries` + URL parser tolerance for all three uid shapes (bundled compound, opaque collection uid, bare-headword legacy).
- Delete `CommunityProvider`.

### W4 — UI: sidebar + workbench CRUD

- Sidebar "My Collections" group + per-row context menu (rename/delete/export).
- Workbench: collection CRUD handlers (create/rename/delete via `db.collections` + cascade for delete).
- `NewCollectionModal` component.
- Dynamic `MOVE_TARGETS` from `collectionProviders`.
- Empty-state for new collections (FR-012).
- Mobile parity: `MobileFiltersSheet` mirrors the group.

### W5 — UI: AddWordModal + Import/Export

- `AddWordModal` collection-first refactor.
- `dictionary-io.ts` CSV + JSON parser/serializer following `glossary-io.ts` shape.
- `ImportCollectionDialog` component (preview + summary modal).
- Per-collection "Export" wired through `downloadBlob`.
- Round-trip test: export → import → equality.
- Fix or remove `UserWordService.importJSON` flags bug (FR-015).

### W6 — Verification + docs

- Regression tests for `?word=` and bare-headword `?selectedId=` URL handling.
- CLI invariance regression test (`papia lint` output before/after).
- Cross-browser smoke at `localhost:3001/dictionary`: scenarios 1–5 from the approved plan.
- Manual mobile smoke parity.
- Documentation update: `docs/skrebe/10-product/` if needed, plus `CLAUDE.md` if the dictionary section grows.
- Publish ADR-0020 as Accepted.

---

## Dependencies & Risks

### Dependencies

- Dexie ≥ 3.x (already in use).
- No new npm packages. Hand-rolled CSV parser per `glossary-io.ts` pattern.
- Branch base: tip of `feat/047-dictionary-workbench-refresh` (current branch).

### Risks

| Risk                                                                                                                                                                                                                | Mitigation                                                                                                                                                                                                                                                 |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| First-ever `upgrade()` callback in this repo — no precedent for idempotency or rollback.                                                                                                                            | Stable default-collection id literal + post-migration assertion ("if `collectionEntries.where('collectionId').equals(default).count() > 0` skip"). Test in `fake-indexeddb` with two consecutive boots.                                                    |
| Mixed-shape URLs (readable bundled-uid vs opaque collection-uid) confuse users sharing deep-links.                                                                                                                  | Both shapes resolve through the same parser; UI never shows the raw uid (always renders headword + source pill). Tolerant URL parser accepts bare-headword legacy fallback. Regression test exercises all three shapes. Preserves spec-047 PR #116 fix #2. |
| User-collection rename ergonomics: with stored `nanoid()` uids, renaming `kaza` → `kasa` keeps the same identity, but if a user EXPECTS rename to be "delete + add" they may be surprised the bookmark stays valid. | UX copy makes "Edit" vs "Delete + Add new" affordances distinct. Document the behavior in the "My Collections" help text.                                                                                                                                  |
| Per-collection livequery thrashes registry membership on every Dexie tick.                                                                                                                                          | Map-identity comparison BEFORE issuing register/unregister calls. Memoize the row-set hash. Test asserts zero register calls on no-op livequery emit.                                                                                                      |
| `BundledProvider` consolidation regresses PC behavior (3,240 entries, used in critical paths).                                                                                                                      | Migration shipped behind a green test suite first. All existing PC tests rewritten against `BundledProvider` before deletion.                                                                                                                              |
| `meta` ref stability invariant (`useState` lazy init at `useDictionaryEntries.ts:122-124`) broken by registry rehydration.                                                                                          | Hold instances in a Map keyed by `collectionId`. Never recreate a provider for an existing id — only `setSnapshot`. Reconciliation only registers NEW providers.                                                                                           |
| Migration runs on every page load if guard logic is wrong.                                                                                                                                                          | Idempotency guard inside `upgrade()` (Dexie runs `upgrade` once per version per origin, but defense-in-depth via stable default id + count check).                                                                                                         |
| Default-collection deletion via CRUD UI corrupts default-id assumptions.                                                                                                                                            | UI hard-gates: default collection cannot be deleted (CTA hidden); regression test confirms.                                                                                                                                                                |

---

## Decision Rationale

**Selected Approach:** Layered refactor with mixed-UID identity.

**Alternatives Considered:**

1. **Uniform compound `selectedId = ${sourceId}:${headword}` for all sources.** Initially proposed and documented in ADR-0020 as Option 1. Phase 2 Tier 1 deliberation flipped the recommendation: the "corrections-key misalignment" objection against UUIDs turned out to be overstated (corrections look up by `(activeProvider, entry.headword)` at read time, independent of identity model), and the curator-workflow benefit of rename-stable user-collection uids was real. Rejected in favor of mixed-UID.
2. **Pure opaque UUIDs everywhere** (synthesized hashes for bundled, nanoid for collections). Rejected: bundled entries' UIDs are derived from headword regardless (no other stable input), so opaqueness costs URL debuggability with no offsetting gain.
3. **Keep `db.userWords` as the single collection backing store, model collections as a tag** — collections are just `userWord.collectionId` strings. Avoids new table. Rejected because: (a) bulk operations (delete-all-in-collection) become expensive, (b) import/export round-trip semantics are unclear, (c) the corrections lane and the user-content lane have very different lifecycles and should not share a table.
4. **Single multi-tenant provider** with internal namespacing by `collectionId`, exposing a discriminator on each returned `DictEntry`. Rejected because: the contract layer cleanly says one provider = one source, the workbench already uses `getProvider(id).listEntries()` for per-dataset views (single-source by construction), and the snapshot bridge pattern (per spec-047) assumes per-provider state.

**Key Factors:**

- Mixed-UID centralizes identity in each provider's `toEntry` mapping (rather than scattering string parsing across consumers). Each provider picks the most natural identity strategy: bundled entries have only headword as a stable input → synthesize `${sourceId}:${headword}`; user-collection entries already have a stored `nanoid()` row id → use it directly.
- Bundled URLs stay readable (`?selectedId=peace-corps:kaza`) for the spec-047 deep-link feel; user-collection URLs become opaque (`?selectedId=abc123`) but buy rename-stability for the curator workflow.
- One-provider-per-collection mirrors the established `useEffectiveGlossary` pattern (parallel, not shared abstraction) — `useEffectiveGlossary.ts:39-48` shows the same `_origin`-discriminated approach to multi-source data.
- The Dexie v10 migration is purely additive: `userWords` stays in place for rollback safety, `wordCorrections` is untouched, only `collections` and `collectionEntries` are new. This keeps the blast radius of the first-ever `upgrade()` callback minimal.
- spec-047 W7's `useState` lazy init for the registry is a load-bearing constraint. The reconciliation hook must hold provider instances in a Map keyed by `collectionId` and never re-create instances for existing ids, only `setSnapshot` them.

---

## Research References

**Topic:** N/A — research skipped (well-trodden in-repo patterns: spec-047 + `useEffectiveGlossary`).
**Cache:** N/A
**Key Findings:** N/A

**Source:** Skipped (per Phase 2a-res user decision)

---

## Design Assets

**Source:** High-fidelity design handoff bundle (HTML + JSX prototype).
**Bundle path:** `.claude-design/collections/design_handoff_dictionary/`
**Status:** Ready — visuals locked, token-system-compliant, every FR-007–014 surface mocked.

### Artifacts

| Asset                                             | Role in implementation                                                                                                                                                                   |
| ------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `README.md` § "Dictionary Collections (spec 048)" | Authoritative visual spec — per-artboard breakdown for FR-007–014. Read first.                                                                                                           |
| `Dictionary.html`                                 | Interactive prototype canvas — 8 collection artboards (`c-active`, `c-kebab`, `c-new`, `c-add`, `c-import`, `c-empty`, `c-move`, `c-delete`). Visual ground truth.                       |
| `papia/Collections.jsx`                           | Working JSX prototype (~600 LOC). Use for token bindings, layout numbers, popover positioning. **Not drop-in code** — recreate in Next.js client components using the spec-047 patterns. |
| `papia/Mobile.jsx`                                | Mobile parity reference for `MobileFiltersSheet` (My Collections group between Dataset and Flags).                                                                                       |
| `papia/entries.js`                                | Fixture data (`COLLECTIONS`, `COLLECTION_ENTRIES`, `IMPORT_SKIPS`) — useful for visual regression tests + Storybook-like fixtures.                                                       |
| `papia/colors_and_type.css`                       | Token snapshot. **Do NOT import** — live source is `packages/skrebe-web/src/app/globals.css`. Use for cross-checking only.                                                               |

### Component mapping (handoff → existing codebase)

| Handoff component                     | Existing component to enhance                                                                                     | New component to create                              |
| ------------------------------------- | ----------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------- |
| `CollSidebar` (`c-active`)            | `DictionarySidebar.tsx` — split props into `bundledProviders` / `collectionProviders`, add `My Collections` group | —                                                    |
| `CollKebabMenu` (`c-kebab`)           | —                                                                                                                 | `CollectionKebabMenu.tsx` (Rename / Export / Delete) |
| `NewCollectionModal` (`c-new`)        | Reuses spec-047 `Modal` shell                                                                                     | `NewCollectionModal.tsx`                             |
| `CollAddWordModal` (`c-add`)          | `AddWordModal.tsx` — prepend destination picker                                                                   | —                                                    |
| `ImportSummaryModal` (`c-import`)     | Reuses spec-047 `Modal` shell                                                                                     | `ImportCollectionDialog.tsx`                         |
| `DeleteCollectionDialog` (`c-delete`) | Reuses spec-047 `ConfirmDialog` shell                                                                             | — (config only)                                      |
| `CollEmptyState` (`c-empty`)          | —                                                                                                                 | `CollectionEmptyState.tsx`                           |
| `MoveToMenu` (`c-move`)               | `DictionaryWorkbench.tsx` — replace hardcoded `MOVE_TARGETS`                                                      | `MoveToMenu.tsx` (popover)                           |
| `CollToolbar`                         | `WorkbenchToolbar.tsx` — swap dataset pill source + add `Import` + `New collection` buttons + `Editable` tag      | —                                                    |

### Visual fidelity expectations

- **Pixel-perfect** to the handoff: spacing, font sizes (e.g. eyebrow `10/700/0.18em`, dataset pill `12.5/600`), popover widths (kebab 168px, MoveTo 210px, NewCollection modal 420px, AddWord 560px, ImportSummary 480px).
- **Token-system-strict**: no hardcoded colors / radii / shadows; use existing CSS variables from `globals.css`. Handoff CSS file is reference only.
- **Dark mode + a11y**: full parity — every state must be tested in dark mode (via existing `.dark` class) and pass the screen-reader smoke that spec-047 W5b established. New focus rings follow the `ring-offset-2` adjustment from spec-047 W5c.
- **Mobile parity** for the `My Collections` sidebar group is REQUIRED (T-22 enforces).

### Out of handoff scope (still in spec 048)

- Non-visual: storage migration (FR-001/002), provider refactor (FR-003/004), registry hydration (FR-005), mixed-UID identity (FR-006), `dictionary-io.ts` parser/serializer (FR-010/011), bug fix (FR-015). Handoff doesn't cover these — pure code work.

---

## Tier 1 Escalation Triggers Detected

- **Database schema changes:** New Dexie tables (v9 → v10) + first-ever `upgrade()` callback in this codebase → **ADR-0020 drafted** in this phase.
- **No security-implementation triggers** (no auth/encryption/permissions changes).
- **No breaking-API triggers** (text-core public API stays backward-compatible aside from the deprecated stub deletion, which is documented in the spec as scope).
- **Single-service refactor** (skrebe-web only, no cross-service changes).
