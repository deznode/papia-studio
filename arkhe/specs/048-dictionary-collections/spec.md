# Dictionary Collections Specification

**ID:** 048-dictionary-collections
**Created:** 2026-05-28
**Status:** Complete (2026-05-29 — W6 verification + docs + ADR-0020 Accepted)

---

## Overview

Replace the single hardcoded "Community" user-words bucket with a peer-collections model, refactor the bundled-provider classes into a parameterized `BundledProvider`, drop the `LopesDaSilvaProvider` stub, and add create/rename/delete/import/export affordances for user-owned collections in the existing dictionary workbench. Glossary integration is out of scope (Spec B).

---

## Requirements

### Storage & Migration

#### FR-001: New Dexie tables for collections

**Description:** Add `db.collections` and `db.collectionEntries` to the Dexie schema as a version bump (v9 → v10). Tables follow the shape captured in the reuse matrix (CREATE section).

**Acceptance Criteria:**

- [ ] `db.collections` schema string: `"id, createdAt, updatedAt"` (primary key + 2 secondary indexes).
- [ ] `db.collectionEntries` schema string: `"id, collectionId, word, pos, dialect, createdAt, [collectionId+word]"` (primary key + 5 secondary indexes including a compound).
- [ ] Row shapes typed via `Collection` and `CollectionEntry` interfaces exported from `packages/skrebe-web/src/lib/storage/db.ts`.
- [ ] `CollectionEntry` row carries `flags?: CorrectionFlag[]` so the virtual `needs-review` channel (ADR-0011) keeps working for collection entries.

#### FR-002: Idempotent v9→v10 migration of existing `userWords`

**Description:** A Dexie `upgrade(tx => ...)` callback (the first real data-migration callback in this codebase) seeds a default collection and migrates every existing `db.userWords` row into `db.collectionEntries` under that default collection.

**Acceptance Criteria:**

- [ ] Default collection has a stable, deterministic id (e.g., `"default-user-collection"`) so re-runs are no-ops.
- [ ] Default collection metadata: `name: "My words"`, `createdAt = now`, no license.
- [ ] Every existing `userWords` row produces exactly one `collectionEntries` row preserving: `word`, `english`, `pos`, `dialect`, `example`, `notes`, `flags`, `createdAt`. New `id` via `nanoid()`; new `collectionId` = default.
- [ ] Original `db.userWords` table is **preserved untouched** in v10 (rollback safety). Drop is scheduled for a later version (v11+), not in this spec.
- [ ] Migration is idempotent: running it twice (re-mount, fresh tab) does not duplicate entries — guarded by checking whether `collectionEntries` is already non-empty for the default collection id.

### Providers

#### FR-003: Consolidate `PeaceCorpsProvider` + `LopesDaSilvaProvider` into `BundledProvider`

**Description:** A single parameterized class replaces both `PeaceCorpsProvider` and the `LopesDaSilvaProvider` stub. PC becomes one instance; the stub is dropped entirely.

**Acceptance Criteria:**

- [ ] New class `BundledProvider implements DictionaryProvider` at `packages/text-core/src/dictionary/bundled-provider.ts`, constructed from `{ id, name, shortName, license, attribution?, entries: WordEntry[] }`.
- [ ] `PeaceCorpsProvider` removed; PC is registered as `new BundledProvider({ id: "peace-corps", ..., entries: getEntries() })`.
- [ ] `LopesDaSilvaProvider` file deleted; export removed from `text-core/src/dictionary/index.ts`.
- [ ] All existing `PeaceCorpsProvider` tests rewritten against `BundledProvider` (one parameterized instance per case). Test coverage ≥ existing coverage.
- [ ] No consumer outside the skrebe-web registry construction site references the old class names.

#### FR-004: `UserCollectionProvider` (one instance per collection)

**Description:** Refactor `CommunityProvider` into `UserCollectionProvider`. One instance per `db.collections` row, with `sourceId === collectionId`. The snapshot bridge pattern (`setSnapshot`) is preserved verbatim, including the `meta` ref stability invariant.

**Acceptance Criteria:**

- [ ] New class at `packages/skrebe-web/src/lib/dictionary/user-collection-provider.ts`.
- [ ] Constructor takes `{ collectionId, name, license?, shortName? }`; `sourceId === collectionId` always.
- [ ] `setSnapshot(rows: CollectionEntry[])` mutates internal snapshot and updates `meta.entryCount` in place (preserves `useState` lazy init compatibility per spec-047 W7/T-31).
- [ ] `toEntry` mapping function moved out and parameterized on `sourceId`; the ADR-0011 `confidence: 0` overlay for `needs-review` / `ocr-artifact` flags is preserved.
- [ ] `CommunityProvider` file deleted (replaced wholesale).
- [ ] Existing `community-provider.test.ts` rewritten as `user-collection-provider.test.ts`, using two concurrent instances to verify isolation.

#### FR-005: Dynamic registry hydration from `db.collections`

**Description:** `createSkrebeDictionaryRegistry()` constructs the registry with bundled providers and a `Map<collectionId, UserCollectionProvider>`. A new hook reconciles registry membership against `db.collections.toArray()` via livequery — register on insert, unregister on delete.

**Acceptance Criteria:**

- [ ] Factory return shape: `{ registry, bundledProviders: BundledProvider[], collectionProviders: Map<string, UserCollectionProvider> }`.
- [ ] `useDictionaryEntries` (or a sibling hook) subscribes to `db.collections.toArray()` and reconciles the registry's `UserCollectionProvider[]` instances: new collection → instantiate provider + `registry.register(...)`. Deleted collection → `registry.unregister(...)` (new method) + drop the instance.
- [ ] Reconciliation is no-op when the row set is unchanged (Map identity comparison). No registry thrash on every Dexie tick.
- [ ] `DictionaryRegistry.unregister(id: string): void` added to `packages/text-core/src/dictionary/registry.ts` with test coverage.
- [ ] All `UserCollectionProvider` instances receive snapshots via per-collection `setSnapshot(filteredRows)` calls — the entries livequery groups by `collectionId` once and dispatches.

### Hook & Identity

#### FR-006: Typed `uid` field on `DictEntry` (mixed-UID identity model)

**Description:** `DictEntry` gains a typed `uid: string` field populated by each provider. **Bundled providers synthesize `uid = ${sourceId}:${headword}`** (preserves readable URLs for canonical entries). **User-collection providers use the stored `db.collectionEntries.id` (nanoid())** directly (buys rename stability for user-authored entries). `selectedId` (and `checkedIds`, URL `?selectedId=`) hold these `uid` strings. Correction lookups continue to use `(activeProvider, entry.headword)` — unchanged.

**Acceptance Criteria:**

- [ ] `DictEntry` interface in `packages/text-core/src/dictionary/types.ts` gains `uid: string` (required field, populated by every provider).
- [ ] `BundledProvider.toEntry` sets `uid = ${sourceId}:${entry.word}`.
- [ ] `UserCollectionProvider.toEntry` sets `uid = row.id` (the `db.collectionEntries.id`, which is a `nanoid()`).
- [ ] `selectedId: string | null` and `checkedIds: Set<string>` throughout `useDictionaryEntries`, `DictionaryWorkbench`, `DictionaryListRow`, `EntryDetail`, `MobileDetail` are interpreted as `uid`.
- [ ] URL `?selectedId=` parser accepts THREE shapes: (a) bundled compound `${sourceId}:${headword}` (used directly), (b) opaque collection uid (used directly), (c) bare-headword legacy fallback (resolves in active provider via `lookupByWord`).
- [ ] Legacy `?word=X` URL handler (spec-047 PR #116 fix #2) resolves to `provider.lookup(x)?.uid` then sets `selectedId`. New regression test guards this.
- [ ] User-collection rename smoke test: change `kaza` → `kasa` on a user-collection entry → URL `?selectedId=<uid>` remains valid because uid is the stored `row.id`, not derived from headword.

### UI

#### FR-007: Sidebar "My Collections" group

**Description:** `DictionarySidebar` grows a new group between "Datasets" (bundled) and "Flags". Each row lists a user collection with its entry count pill; a "+ New collection" affordance lives in the group header.

**Acceptance Criteria:**

- [ ] Sidebar props split: `bundledProviders: DictMeta[]` and `collectionProviders: DictMeta[]`.
- [ ] New section renders only when at least one collection exists (otherwise the "+ New collection" CTA appears as a hint).
- [ ] Per-row context menu (kebab) with: Rename, Delete, Export.
- [ ] Section accessible from keyboard nav: existing `useWorkbenchShortcuts` patterns continue to work.
- [ ] Mobile parity: `MobileFiltersSheet` mirrors the new group.

#### FR-008: Collection-first `AddWordModal`

**Description:** Modal gains a destination-collection picker as the first control. The picker defaults to the currently active user collection if one is selected, else the default collection.

**Acceptance Criteria:**

- [ ] First form control: `<select>` or combobox labeled "Add to:" listing only user collections (bundled providers are not picker targets).
- [ ] `onSubmit` payload: `{ word, english, pos, dialect, example, destinationCollectionId }`.
- [ ] `handleAddWordSubmit` writes to `db.collectionEntries` (NOT `db.userWords`) with the picked `collectionId`, then calls `setActiveProvider(destinationCollectionId)` to surface the new entry.
- [ ] `flags: ["needs-review"]` continues to be written (parity with current T-13 behavior).
- [ ] Header eyebrow text shows the picked collection name.

#### FR-009: Collection CRUD UI

**Description:** Toolbar adds a "+ New collection" action; sidebar context menu provides Rename / Delete / Export. Delete confirms via the existing `ConfirmDialog` shell (spec-047 T-01).

**Acceptance Criteria:**

- [ ] "+ New collection" opens a small modal with a single "Name" field; on save, creates `db.collections` row with `nanoid()` id and switches active to the new collection.
- [ ] Rename: inline editable name in sidebar or via a small modal; updates `db.collections.name` + `updatedAt`.
- [ ] Delete: confirms via `ConfirmDialog`. Deletes `db.collections` row + all `db.collectionEntries` where `collectionId === target` in a single Dexie transaction. Default collection cannot be deleted (CTA hidden or disabled).
- [ ] Renaming/deleting unrelated collections does not affect corrections scoped to other sources.

#### FR-010: Import collection (CSV + JSON)

**Description:** Toolbar action "Import" opens a file picker for `.csv` or `.json`. Creates a new collection from file metadata (name derived from filename if absent), validates entries, populates `db.collectionEntries`.

**Acceptance Criteria:**

- [ ] CSV columns: `word` (required, ALUPEC), `english` (required), `pos` (optional, validated against `PartOfSpeech`), `dialect` (optional, validated against `Dialect`), `example` (optional). Header row required; column order tolerated by name.
- [ ] JSON shape: mirrors `parsePapiaDictionary` (CLI consumer) — top-level `{ name?: string, entries: DictEntry[] }`. Validation via type-guard pattern from `glossary-io.ts:isValidGlossaryEntry`.
- [ ] On import, EVERY new row writes `flags: ["needs-review"]` (so the curator can triage imports). This also closes the `UserWordService.importJSON` latent bug per Phase 0 finding.
- [ ] Invalid rows (missing required field, malformed pos/dialect) are reported in an import summary modal: "N imported, M skipped" with the first 5 skip reasons.
- [ ] Empty CSV / JSON parse error / no valid rows → clean error message, no partial write.

#### FR-011: Export collection (CSV + JSON)

**Description:** Per-collection "Export" affordance writes the collection to a downloadable file via `downloadBlob`. JSON export is round-trip-stable with FR-010's import and parseable by the CLI's `parsePapiaDictionary`.

**Acceptance Criteria:**

- [ ] CSV uses RFC-4180 quoting (reuse `glossary-io.ts:csvEscape` pattern). Filename: `${slugify(collection.name)}-collection.csv`.
- [ ] JSON shape: `{ name, entries: DictEntry[] }`. Filename: `${slugify(collection.name)}-collection.json`. Round-trip stable: export then import yields an identical collection content-wise (`id`s regenerated, all other fields preserved).
- [ ] JSON output passes `parsePapiaDictionary` (CLI). Regression test imports the exported JSON via the CLI parser and asserts schema validity.

#### FR-012: Empty-state for new collections

**Description:** A freshly created collection with zero entries shows a friendly empty state with two CTAs: "Add a word" and "Import file".

**Acceptance Criteria:**

- [ ] Empty-state copy mirrors the existing spec-047 patterns (subtle, content-first per Obsidian Light + Linear design philosophy).
- [ ] Both CTAs open the respective modals with the empty collection as the active context.

### Cleanup

#### FR-013: Drop `LopesDaSilvaProvider` stub

**Description:** Stub file deleted, registry no longer registers it, text-core barrel export updated.

**Acceptance Criteria:**

- [ ] `packages/text-core/src/dictionary/lopes-da-silva-provider.ts` deleted.
- [ ] `text-core/src/dictionary/index.ts` export removed.
- [ ] Skrebe registry composition no longer references it.
- [ ] No test references remain.

#### FR-014: Dynamic `MOVE_TARGETS`

**Description:** The hardcoded `MOVE_TARGETS = ["peace-corps", "community"]` in `DictionaryWorkbench.tsx:34` becomes a dynamic list derived from the active collection set.

**Acceptance Criteria:**

- [ ] `MOVE_TARGETS` derived from `collectionProviders` (writable destinations).
- [ ] Per-entry "Move to..." menu reflects current collections (renamed collections show the new name).
- [ ] Default collection is in the list; bundled providers (PC) are NOT (you cannot move an entry INTO a bundled dataset — that requires a PR).

#### FR-015: Fix `UserWordService.importJSON` flags bug (or migrate callers)

**Description:** Phase 0 surfaced that the existing `UserWordService.importJSON` does not write `flags: ["needs-review"]`. Per user decision in Phase 0 checkpoint, fix in this spec.

**Acceptance Criteria:**

- [ ] EITHER (preferred) the new `dictionary-io.ts` is the sole import path for the workbench and `UserWordService.importJSON` is removed entirely (cleanup, since its only consumer was the legacy path),
- [ ] OR if a caller remains, the bug is fixed at the service layer: `importJSON` writes `flags: ["needs-review"]` on every imported row.

---

## Constraints

### Performance

- Per-collection livequery reconciliation must NOT trigger registry thrash on every Dexie tick. Map-identity comparison between current registered provider IDs and the live `db.collections` row IDs gates the register/unregister calls.
- The entries livequery groups by `collectionId` once and dispatches per-provider snapshots; do not re-allocate per render.
- `pnpm test:web` runtime baseline must not regress more than 10% on the dictionary test suite.

### Security

- No new external network calls. All imports are local files via the browser file picker.
- Import file size soft-cap: 5 MB. Larger files prompt a warning before processing (avoid IndexedDB quota issues).

### Compatibility

- ADR-0011 (typed variants) + spec-047 PR #116 + W7 refactor patterns must remain intact. Specifically: `useState` lazy init for registry (T-31), `userWordsQuery` dep justification (T-33), corrections-merge pattern in `handleSave` (PR #116 fix #1).
- ADR-0014 normative-vs-descriptive boundary stays intact. No glossary fields added to collection entries.
- Existing `?selectedId=`, `?word=`, `?source=`, `?q=` URL params keep working. Bare-headword `?selectedId=` resolves against active provider (compatibility shim).
- `db.userWords` table is preserved untouched in v10 for rollback safety. Drop scheduled for a later spec.
- CLI invariance: `papia lint` output identical before/after creating user collections (Scenario 3 from approved plan). Dexie collections stay invisible to the CLI.

### Dependencies

- No new runtime dependencies. Hand-rolled CSV parser following the `glossary-io.ts` pattern (no PapaParse or similar).
- Dexie version bump v9 → v10. First-ever `upgrade()` callback in this repo.

### Out of Scope

- Glossary↔dictionary cross-reference, "Create glossary policy" composer, joint preset bundles, opt-in AI translation context toggle. → Spec B.
- `activeProvider` persistence to `userPreferences`. → Future follow-up.
- Replacing whole bundled datasets in-app. → Maintainer PR pipeline.
- Backend / sharing / multi-user sync.
- Dropping `db.userWords` table. → v11 spec.

---

## Visual Direction

**Route:** High-fidelity design handoff (HTML + JSX prototype)

**Bundle:** `.claude-design/collections/design_handoff_dictionary/`

| File                        | Purpose                                                                                                                                                           |
| --------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `README.md`                 | Authoritative handoff doc — section "Dictionary Collections (spec 048)" covers FR-007–014 with per-artboard visual specs, token usage, and component breakdown    |
| `Dictionary.html`           | Interactive pan/zoom canvas of all 8 collection artboards (`c-active`, `c-kebab`, `c-new`, `c-add`, `c-import`, `c-empty`, `c-move`, `c-delete`)                  |
| `papia/Collections.jsx`     | Working JSX prototype — all 8 states with token bindings (`var(--primary)`, `var(--background-secondary)`, etc.). Use as visual ground truth, NOT as drop-in code |
| `papia/Mobile.jsx`          | Mobile parity for `MobileFiltersSheet` (My Collections group)                                                                                                     |
| `papia/entries.js`          | Fixtures: `COLLECTIONS`, `COLLECTION_ENTRIES`, `IMPORT_SKIPS` for prototype-matching test setups                                                                  |
| `papia/colors_and_type.css` | Token snapshot — DO NOT copy; reference only. Live source is `packages/skrebe-web/src/app/globals.css`                                                            |

**Direction:** Recreate the handoff pixel-perfectly in the existing Next.js + Tailwind codebase, reusing spec-047's `Modal` shell, `NavRow`, `WorkbenchToolbar`, and token system. No new visual language — every surface is a layered enhancement of the spec-047 workbench. Implement as enhancements to existing components, not forks.

**Key visual decisions locked by the handoff:**

- Sidebar "My Collections" group renders **between "Datasets" and "Flags"** with inline 20×20 "+" button in the eyebrow header; Peace Corps row gains a 9px padlock icon to signal read-only.
- Kebab popover (168px wide, `bg-popover`, `shadow-lg`): Rename / Export… / divider / Delete (destructive, disabled with `default` tag when on the default collection).
- `NewCollectionModal`: **420px** wide, single autofocused Name field, `⌘⏎ to create` hint.
- `AddWordModal`: **560px** wide, destination picker is the **first** control (28px left padding for inset dot), helper "Only your collections — bundled datasets are read-only", footer CTA reads "Add to `<collection>`".
- `ImportSummaryModal`: **480px** wide, two stat cards side-by-side (success-tinted "imported", warning-tinted "skipped"), 26px counts, skip-list with `row N` mono tags, "Download skip report" + "Done" footer.
- `DeleteCollectionDialog`: 420px via existing `ConfirmDialog`, 38×38 destructive-tinted alert tile, names the entry count being removed.
- `CollectionEmptyState`: 64×64 rounded folder tile, dot+name header, two CTAs (primary "Add a word" + ghost "Import file"), Needs-review sub-note.
- Dynamic `MoveToMenu`: 210px popover anchored under entry kebab, lists writable collections only, footer note "Bundled datasets aren't move targets".

Reference: `docs/skrebe/10-product/design-system.md` for the underlying token system.

---

## Spec Decisions Recap

**Phase 0 checkpoint:**

- ✅ `UserWordService.importJSON` flags bug fixed in this spec (FR-015).
- ❌ `activeProvider` persistence deferred (out of scope).
- ✅ All "5 REUSE / 4 ENHANCE / 4 REPLACE / 3 CREATE / 2 DEPRECATE" classifications approved.

**Phase 2 Tier 1 architecture deliberation:**

- ✅ Mixed-UID identity model (FR-006): bundled providers synthesize `${sourceId}:${headword}` for readable URLs; user-collection providers use stored `nanoid()` row id for rename stability. Picked over uniform-compound (Option 1) after sharper analysis showed the corrections-key "misalignment" objection was overstated.
- ✅ Two new Dexie tables + first-ever `upgrade()` callback preserving `userWords` for rollback.
- ✅ Dynamic registry hydration via a new `useCollectionRegistry` reconciliation hook.
